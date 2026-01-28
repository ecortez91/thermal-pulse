/**
 * System Monitor
 * 
 * A clean, configurable system temperature monitoring tool.
 * Interfaces with LibreHardwareMonitor's web server API.
 * 
 * @module system-monitor
 * @example
 * const monitor = require('./src');
 * 
 * // Get full snapshot
 * const snapshot = await monitor.getSnapshot();
 * console.log(snapshot.summary.cpu.package); // CPU temp
 * 
 * // Get formatted output
 * const output = monitor.format(snapshot, 'compact');
 * console.log(output); // "CPU: 🟢65°C | GPU: 🟢45°C"
 */

const { config, validateConfig } = require('./config');
const { getSnapshot, getTemperatures, getSummary, fetchRawData } = require('./sensors');
const { format, formatText, formatCompact, formatJson, formatHtml, getStatusEmoji, getStatusText } = require('./formatter');

module.exports = {
  // Config
  config,
  validateConfig,
  
  // Sensors
  getSnapshot,
  getTemperatures,
  getSummary,
  fetchRawData,
  
  // Formatters
  format,
  formatText,
  formatCompact,
  formatJson,
  formatHtml,
  getStatusEmoji,
  getStatusText
};
