/**
 * Sensor Data Fetcher
 * 
 * Responsible for fetching and parsing sensor data from LibreHardwareMonitor.
 * Single Responsibility: Only handles data retrieval and parsing.
 * 
 * @module sensors
 */

const http = require('http');
const { config } = require('./config');

/**
 * @typedef {Object} SensorReading
 * @property {string} name - Sensor name
 * @property {number} value - Current value
 * @property {number} min - Minimum recorded value
 * @property {number} max - Maximum recorded value
 * @property {string} unit - Unit of measurement
 * @property {string} category - Sensor category (CPU, GPU, etc.)
 * @property {string} type - Sensor type (Temperature, Fan, Load, etc.)
 */

/**
 * @typedef {Object} SystemSnapshot
 * @property {Date} timestamp - When the snapshot was taken
 * @property {SensorReading[]} temperatures - All temperature readings
 * @property {SensorReading[]} fans - All fan readings
 * @property {SensorReading[]} loads - All load readings
 * @property {Object} summary - Quick summary of key metrics
 */

/**
 * Fetches raw JSON data from LibreHardwareMonitor web server
 * @returns {Promise<Object>} Raw sensor tree
 * @throws {Error} If connection fails or auth is invalid
 */
async function fetchRawData() {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: config.lhm.host,
      port: config.lhm.port,
      path: '/data.json',
      method: 'GET',
      headers: {}
    };

    if (config.lhm.hasAuth) {
      const auth = Buffer.from(`${config.lhm.username}:${config.lhm.password}`).toString('base64');
      options.headers['Authorization'] = `Basic ${auth}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      
      if (res.statusCode === 401) {
        reject(new Error('Authentication failed. Check LHM_USERNAME and LHM_PASSWORD.'));
        return;
      }
      
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
        return;
      }

      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Invalid JSON response: ${e.message}`));
        }
      });
    });

    req.on('error', (e) => {
      reject(new Error(`Connection failed: ${e.message}. Is LibreHardwareMonitor running?`));
    });

    req.setTimeout(5000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    req.end();
  });
}

/**
 * Parses a value string into a number
 * @param {string} valueStr - Value string like "76.0 °C"
 * @returns {{ value: number, unit: string }}
 */
function parseValue(valueStr) {
  if (!valueStr || valueStr === 'Value') return { value: null, unit: '' };
  
  const match = valueStr.match(/^([\d.]+)\s*(.*)$/);
  if (!match) return { value: null, unit: '' };
  
  return {
    value: parseFloat(match[1]),
    unit: match[2].trim()
  };
}

/**
 * Recursively extracts sensors from the LHM tree structure
 * @param {Object} node - Current node in the tree
 * @param {string[]} path - Current path in the tree
 * @returns {SensorReading[]}
 */
function extractSensors(node, path = []) {
  const sensors = [];
  const currentPath = node.Text ? [...path, node.Text] : path;
  
  // If this node has a value (is a sensor)
  if (node.Value && node.Value !== 'Value') {
    const { value, unit } = parseValue(node.Value);
    const { value: minVal } = parseValue(node.Min);
    const { value: maxVal } = parseValue(node.Max);
    
    // Determine category from path
    let category = 'Unknown';
    let type = 'Unknown';
    
    for (const segment of currentPath) {
      if (segment.includes('Intel') || segment.includes('AMD') || segment.includes('CPU')) {
        category = 'CPU';
      } else if (segment.includes('NVIDIA') || segment.includes('Radeon') || segment.includes('GPU')) {
        category = 'GPU';
      } else if (segment.includes('DIMM') || segment.includes('Memory')) {
        category = 'Memory';
      } else if (segment.includes('SSD') || segment.includes('NVMe') || segment.includes('WD_BLACK')) {
        category = 'Storage';
      } else if (segment.includes('Nuvoton') || segment.includes('System')) {
        category = 'Motherboard';
      }
      
      if (segment === 'Temperatures') type = 'Temperature';
      else if (segment === 'Fans') type = 'Fan';
      else if (segment === 'Load') type = 'Load';
      else if (segment === 'Powers') type = 'Power';
      else if (segment === 'Clocks') type = 'Clock';
      else if (segment === 'Voltages') type = 'Voltage';
    }
    
    sensors.push({
      name: node.Text,
      value,
      min: minVal,
      max: maxVal,
      unit,
      category,
      type,
      path: currentPath.join(' > ')
    });
  }
  
  // Recurse into children
  if (node.Children && Array.isArray(node.Children)) {
    for (const child of node.Children) {
      sensors.push(...extractSensors(child, currentPath));
    }
  }
  
  return sensors;
}

/**
 * Fetches and parses all sensor data into a structured snapshot
 * @returns {Promise<SystemSnapshot>}
 */
async function getSnapshot() {
  const rawData = await fetchRawData();
  const allSensors = extractSensors(rawData);
  
  const temperatures = allSensors.filter(s => s.type === 'Temperature');
  const fans = allSensors.filter(s => s.type === 'Fan');
  const loads = allSensors.filter(s => s.type === 'Load');
  
  // Build summary
  const cpuTemps = temperatures.filter(t => t.category === 'CPU' && !t.name.includes('Distance'));
  const gpuTemps = temperatures.filter(t => t.category === 'GPU');
  
  const cpuPackage = cpuTemps.find(t => t.name.includes('Package') || t.name.includes('Core Max'));
  const cpuAverage = cpuTemps.find(t => t.name.includes('Average'));
  const gpuCore = gpuTemps.find(t => t.name === 'GPU Core');
  const gpuHotspot = gpuTemps.find(t => t.name.includes('Hot Spot'));
  
  return {
    timestamp: new Date(),
    temperatures,
    fans,
    loads,
    allSensors,
    summary: {
      cpu: {
        package: cpuPackage?.value ?? null,
        average: cpuAverage?.value ?? null,
        max: cpuPackage?.max ?? null
      },
      gpu: {
        core: gpuCore?.value ?? null,
        hotspot: gpuHotspot?.value ?? null,
        max: gpuCore?.max ?? null
      }
    }
  };
}

/**
 * Gets only temperature readings (lightweight)
 * @returns {Promise<SensorReading[]>}
 */
async function getTemperatures() {
  const snapshot = await getSnapshot();
  return snapshot.temperatures;
}

/**
 * Gets a quick summary of key temperatures
 * @returns {Promise<Object>}
 */
async function getSummary() {
  const snapshot = await getSnapshot();
  return {
    timestamp: snapshot.timestamp,
    ...snapshot.summary
  };
}

module.exports = {
  fetchRawData,
  getSnapshot,
  getTemperatures,
  getSummary,
  extractSensors
};
