/**
 * System Monitor Configuration
 * 
 * Loads configuration from environment variables.
 * No hardcoded credentials - all sensitive data via env vars.
 * 
 * @module config
 */

const path = require('path');
const fs = require('fs');

// Load .env file if exists
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  envContent.split('\n').forEach(line => {
    const [key, ...valueParts] = line.split('=');
    if (key && valueParts.length > 0) {
      const value = valueParts.join('=').trim();
      if (!process.env[key.trim()]) {
        process.env[key.trim()] = value;
      }
    }
  });
}

/**
 * Configuration schema with defaults
 * @readonly
 */
const config = Object.freeze({
  // LibreHardwareMonitor Web Server
  lhm: {
    host: process.env.LHM_HOST || 'localhost',
    port: parseInt(process.env.LHM_PORT, 10) || 8085,
    username: process.env.LHM_USERNAME || '',
    password: process.env.LHM_PASSWORD || '',
    get baseUrl() {
      return `http://${this.host}:${this.port}`;
    },
    get hasAuth() {
      return !!(this.username && this.password);
    }
  },
  
  // Temperature thresholds (Celsius)
  thresholds: {
    cpu: {
      warning: parseInt(process.env.CPU_TEMP_WARNING, 10) || 75,
      critical: parseInt(process.env.CPU_TEMP_CRITICAL, 10) || 90
    },
    gpu: {
      warning: parseInt(process.env.GPU_TEMP_WARNING, 10) || 80,
      critical: parseInt(process.env.GPU_TEMP_CRITICAL, 10) || 95
    }
  },
  
  // Polling interval (ms)
  pollInterval: parseInt(process.env.POLL_INTERVAL_MS, 10) || 5000
});

/**
 * Validates that required configuration is present
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateConfig() {
  const errors = [];
  
  if (!config.lhm.host) {
    errors.push('LHM_HOST is required');
  }
  
  if (!config.lhm.port || isNaN(config.lhm.port)) {
    errors.push('LHM_PORT must be a valid number');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

module.exports = { config, validateConfig };
