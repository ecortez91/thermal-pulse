/**
 * System Monitor Dashboard Widget
 * 
 * Client-side JavaScript for the dashboard temperature widget.
 * Fetches data directly from LibreHardwareMonitor web server.
 * 
 * Usage: Include this script and call SystemMonitor.init(config)
 */

(function(global) {
  'use strict';

  const SystemMonitor = {
    config: {
      host: 'localhost',
      port: 8085,
      username: '',
      password: '',
      pollInterval: 5000,
      containerId: 'system-monitor',
      thresholds: {
        cpu: { warning: 75, critical: 90 },
        gpu: { warning: 80, critical: 95 }
      }
    },
    
    _intervalId: null,
    _container: null,

    /**
     * Initialize the widget
     * @param {Object} options - Configuration options
     */
    init(options = {}) {
      Object.assign(this.config, options);
      
      this._container = document.getElementById(this.config.containerId);
      if (!this._container) {
        console.error(`SystemMonitor: Container #${this.config.containerId} not found`);
        return;
      }
      
      this._render({ loading: true });
      this.refresh();
      
      if (this.config.pollInterval > 0) {
        this._intervalId = setInterval(() => this.refresh(), this.config.pollInterval);
      }
    },

    /**
     * Stop polling
     */
    stop() {
      if (this._intervalId) {
        clearInterval(this._intervalId);
        this._intervalId = null;
      }
    },

    /**
     * Fetch latest data and update display
     */
    async refresh() {
      try {
        const data = await this._fetchData();
        const sensors = this._extractSensors(data);
        this._render({ sensors });
      } catch (error) {
        this._render({ error: error.message });
      }
    },

    /**
     * Fetch raw data from LHM
     */
    async _fetchData() {
      const { host, port, username, password } = this.config;
      const url = `http://${host}:${port}/data.json`;
      
      const headers = {};
      if (username && password) {
        headers['Authorization'] = 'Basic ' + btoa(`${username}:${password}`);
      }
      
      const response = await fetch(url, { headers });
      
      if (response.status === 401) {
        throw new Error('Authentication failed');
      }
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      return response.json();
    },

    /**
     * Extract sensor readings from LHM tree
     */
    _extractSensors(node, path = []) {
      const sensors = { cpu: null, gpu: null, temps: [] };
      
      const walk = (n, p) => {
        const currentPath = n.Text ? [...p, n.Text] : p;
        
        if (n.Value && n.Value !== 'Value') {
          const match = n.Value.match(/^([\d.]+)/);
          if (match) {
            const value = parseFloat(match[1]);
            const pathStr = currentPath.join(' > ');
            
            // Identify key sensors
            if (pathStr.includes('Intel') || pathStr.includes('AMD')) {
              if (n.Text === 'CPU Package' || n.Text === 'Core Max') {
                sensors.cpu = value;
              }
            }
            if (pathStr.includes('NVIDIA') || pathStr.includes('Radeon')) {
              if (n.Text === 'GPU Core') {
                sensors.gpu = value;
              }
            }
            
            // Collect all temps
            if (n.Value.includes('°C') && !n.Text.includes('Distance') && !n.Text.includes('Limit')) {
              sensors.temps.push({ name: n.Text, value, path: pathStr });
            }
          }
        }
        
        if (n.Children) {
          n.Children.forEach(child => walk(child, currentPath));
        }
      };
      
      walk(node, path);
      return sensors;
    },

    /**
     * Get status class based on temperature
     */
    _getStatus(temp, type = 'cpu') {
      const thresholds = this.config.thresholds[type];
      if (temp >= thresholds.critical) return 'critical';
      if (temp >= thresholds.warning) return 'warning';
      return 'ok';
    },

    /**
     * Render the widget
     */
    _render({ loading, error, sensors }) {
      if (!this._container) return;
      
      if (loading) {
        this._container.innerHTML = `
          <div class="sysmon-widget sysmon-loading">
            <div class="sysmon-title">🌡️ System Monitor</div>
            <div class="sysmon-status">Loading...</div>
          </div>
        `;
        return;
      }
      
      if (error) {
        this._container.innerHTML = `
          <div class="sysmon-widget sysmon-error">
            <div class="sysmon-title">🌡️ System Monitor</div>
            <div class="sysmon-status">Error: ${error}</div>
            <div class="sysmon-hint">Is LibreHardwareMonitor running?</div>
          </div>
        `;
        return;
      }
      
      const cpuStatus = sensors.cpu !== null ? this._getStatus(sensors.cpu, 'cpu') : 'unknown';
      const gpuStatus = sensors.gpu !== null ? this._getStatus(sensors.gpu, 'gpu') : 'unknown';
      
      this._container.innerHTML = `
        <div class="sysmon-widget">
          <div class="sysmon-title">🌡️ System Monitor</div>
          <div class="sysmon-grid">
            <div class="sysmon-card sysmon-${cpuStatus}">
              <div class="sysmon-label">CPU</div>
              <div class="sysmon-value">${sensors.cpu !== null ? sensors.cpu.toFixed(1) : '--'}°C</div>
            </div>
            <div class="sysmon-card sysmon-${gpuStatus}">
              <div class="sysmon-label">GPU</div>
              <div class="sysmon-value">${sensors.gpu !== null ? sensors.gpu.toFixed(1) : '--'}°C</div>
            </div>
          </div>
          <div class="sysmon-footer">Updated: ${new Date().toLocaleTimeString()}</div>
        </div>
      `;
    }
  };

  // Export
  global.SystemMonitor = SystemMonitor;

})(typeof window !== 'undefined' ? window : this);
