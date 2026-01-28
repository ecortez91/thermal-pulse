/**
 * Output Formatter
 * 
 * Single Responsibility: Formats sensor data for different outputs.
 * Open/Closed: Easy to add new format types without modifying existing.
 * 
 * @module formatter
 */

const { config } = require('./config');

/**
 * @typedef {'text' | 'json' | 'compact' | 'html'} OutputFormat
 */

/**
 * Gets status emoji based on temperature thresholds
 * @param {number} temp - Temperature in Celsius
 * @param {'cpu' | 'gpu'} type - Component type
 * @returns {string} Status emoji
 */
function getStatusEmoji(temp, type = 'cpu') {
  const thresholds = config.thresholds[type];
  
  if (temp >= thresholds.critical) return '🔴';
  if (temp >= thresholds.warning) return '🟡';
  return '🟢';
}

/**
 * Gets status text based on temperature
 * @param {number} temp - Temperature in Celsius
 * @param {'cpu' | 'gpu'} type - Component type
 * @returns {string}
 */
function getStatusText(temp, type = 'cpu') {
  const thresholds = config.thresholds[type];
  
  if (temp >= thresholds.critical) return 'CRITICAL';
  if (temp >= thresholds.warning) return 'WARNING';
  return 'OK';
}

/**
 * Formats snapshot as plain text
 * @param {import('./sensors').SystemSnapshot} snapshot
 * @returns {string}
 */
function formatText(snapshot) {
  const { summary, timestamp } = snapshot;
  const lines = [];
  
  lines.push('═══════════════════════════════════════');
  lines.push('        SYSTEM TEMPERATURE REPORT       ');
  lines.push('═══════════════════════════════════════');
  lines.push(`  Time: ${timestamp.toLocaleString()}`);
  lines.push('');
  
  // CPU Section
  lines.push('┌─ CPU ─────────────────────────────────');
  if (summary.cpu.package !== null) {
    const emoji = getStatusEmoji(summary.cpu.package, 'cpu');
    lines.push(`│  Package:  ${emoji} ${summary.cpu.package.toFixed(1)}°C`);
  }
  if (summary.cpu.average !== null) {
    lines.push(`│  Average:     ${summary.cpu.average.toFixed(1)}°C`);
  }
  if (summary.cpu.max !== null) {
    lines.push(`│  Session Max: ${summary.cpu.max.toFixed(1)}°C`);
  }
  lines.push('│');
  
  // GPU Section
  lines.push('├─ GPU ─────────────────────────────────');
  if (summary.gpu.core !== null) {
    const emoji = getStatusEmoji(summary.gpu.core, 'gpu');
    lines.push(`│  Core:    ${emoji} ${summary.gpu.core.toFixed(1)}°C`);
  }
  if (summary.gpu.hotspot !== null) {
    lines.push(`│  Hotspot:    ${summary.gpu.hotspot.toFixed(1)}°C`);
  }
  if (summary.gpu.max !== null) {
    lines.push(`│  Session Max: ${summary.gpu.max.toFixed(1)}°C`);
  }
  lines.push('│');
  
  // Other temps
  const otherTemps = snapshot.temperatures.filter(t => 
    t.category !== 'CPU' && 
    t.category !== 'GPU' &&
    !t.name.includes('Distance') &&
    !t.name.includes('Limit') &&
    !t.name.includes('Resolution') &&
    t.value !== null
  );
  
  if (otherTemps.length > 0) {
    lines.push('├─ Other ───────────────────────────────');
    const grouped = {};
    for (const t of otherTemps) {
      if (!grouped[t.category]) grouped[t.category] = [];
      grouped[t.category].push(t);
    }
    
    for (const [category, temps] of Object.entries(grouped)) {
      for (const t of temps.slice(0, 3)) {
        const name = t.name.length > 12 ? t.name.substring(0, 12) + '…' : t.name;
        lines.push(`│  ${name.padEnd(13)} ${t.value.toFixed(1)}°C  (${category})`);
      }
    }
  }
  
  lines.push('└───────────────────────────────────────');
  
  return lines.join('\n');
}

/**
 * Formats snapshot as compact single line
 * @param {import('./sensors').SystemSnapshot} snapshot
 * @returns {string}
 */
function formatCompact(snapshot) {
  const { summary } = snapshot;
  const parts = [];
  
  if (summary.cpu.package !== null) {
    const emoji = getStatusEmoji(summary.cpu.package, 'cpu');
    parts.push(`CPU: ${emoji}${summary.cpu.package.toFixed(0)}°C`);
  }
  
  if (summary.gpu.core !== null) {
    const emoji = getStatusEmoji(summary.gpu.core, 'gpu');
    parts.push(`GPU: ${emoji}${summary.gpu.core.toFixed(0)}°C`);
  }
  
  return parts.join(' | ');
}

/**
 * Formats snapshot as JSON
 * @param {import('./sensors').SystemSnapshot} snapshot
 * @param {boolean} pretty - Pretty print
 * @returns {string}
 */
function formatJson(snapshot, pretty = false) {
  const output = {
    timestamp: snapshot.timestamp.toISOString(),
    summary: snapshot.summary,
    status: {
      cpu: snapshot.summary.cpu.package !== null 
        ? getStatusText(snapshot.summary.cpu.package, 'cpu') 
        : 'UNKNOWN',
      gpu: snapshot.summary.gpu.core !== null 
        ? getStatusText(snapshot.summary.gpu.core, 'gpu') 
        : 'UNKNOWN'
    },
    temperatures: snapshot.temperatures.map(t => ({
      name: t.name,
      value: t.value,
      unit: t.unit,
      category: t.category
    }))
  };
  
  return pretty ? JSON.stringify(output, null, 2) : JSON.stringify(output);
}

/**
 * Formats snapshot as HTML widget
 * @param {import('./sensors').SystemSnapshot} snapshot
 * @returns {string}
 */
function formatHtml(snapshot) {
  const { summary } = snapshot;
  const cpuStatus = summary.cpu.package !== null ? getStatusText(summary.cpu.package, 'cpu') : 'UNKNOWN';
  const gpuStatus = summary.gpu.core !== null ? getStatusText(summary.gpu.core, 'gpu') : 'UNKNOWN';
  
  return `
<div class="temp-widget">
  <div class="temp-row">
    <span class="temp-label">CPU</span>
    <span class="temp-value ${cpuStatus.toLowerCase()}">${summary.cpu.package?.toFixed(1) ?? '--'}°C</span>
  </div>
  <div class="temp-row">
    <span class="temp-label">GPU</span>
    <span class="temp-value ${gpuStatus.toLowerCase()}">${summary.gpu.core?.toFixed(1) ?? '--'}°C</span>
  </div>
</div>`.trim();
}

/**
 * Format snapshot in specified format
 * @param {import('./sensors').SystemSnapshot} snapshot
 * @param {OutputFormat} format
 * @returns {string}
 */
function format(snapshot, format = 'text') {
  switch (format) {
    case 'json':
      return formatJson(snapshot, true);
    case 'compact':
      return formatCompact(snapshot);
    case 'html':
      return formatHtml(snapshot);
    case 'text':
    default:
      return formatText(snapshot);
  }
}

module.exports = {
  format,
  formatText,
  formatCompact,
  formatJson,
  formatHtml,
  getStatusEmoji,
  getStatusText
};
