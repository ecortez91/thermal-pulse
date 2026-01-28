#!/usr/bin/env node

/**
 * System Monitor CLI
 * 
 * Command-line interface for checking system temperatures.
 * 
 * Usage:
 *   node cli.js                  # Default text output
 *   node cli.js --format json    # JSON output
 *   node cli.js --format compact # Single line
 *   node cli.js --watch          # Continuous monitoring
 *   node cli.js --help           # Show help
 * 
 * @module cli
 */

const { getSnapshot, getSummary } = require('./sensors');
const { format } = require('./formatter');
const { config, validateConfig } = require('./config');

/**
 * Parses command line arguments
 * @param {string[]} args
 * @returns {Object}
 */
function parseArgs(args) {
  const options = {
    format: 'text',
    watch: false,
    interval: config.pollInterval,
    help: false,
    summary: false
  };
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--format' || arg === '-f') {
      options.format = args[++i] || 'text';
    } else if (arg === '--watch' || arg === '-w') {
      options.watch = true;
    } else if (arg === '--interval' || arg === '-i') {
      options.interval = parseInt(args[++i], 10) || config.pollInterval;
    } else if (arg === '--summary' || arg === '-s') {
      options.summary = true;
    }
  }
  
  return options;
}

/**
 * Prints help message
 */
function printHelp() {
  console.log(`
System Monitor CLI - Check your system temperatures

USAGE:
  node cli.js [OPTIONS]

OPTIONS:
  -f, --format <type>    Output format: text, json, compact, html (default: text)
  -w, --watch            Continuous monitoring mode
  -i, --interval <ms>    Polling interval in ms for watch mode (default: ${config.pollInterval})
  -s, --summary          Show only summary (CPU/GPU)
  -h, --help             Show this help message

ENVIRONMENT VARIABLES:
  LHM_HOST               LibreHardwareMonitor host (default: localhost)
  LHM_PORT               LibreHardwareMonitor port (default: 8085)
  LHM_USERNAME           Auth username (optional)
  LHM_PASSWORD           Auth password (optional)
  CPU_TEMP_WARNING       CPU warning threshold °C (default: 75)
  CPU_TEMP_CRITICAL      CPU critical threshold °C (default: 90)
  GPU_TEMP_WARNING       GPU warning threshold °C (default: 80)
  GPU_TEMP_CRITICAL      GPU critical threshold °C (default: 95)

EXAMPLES:
  node cli.js                        # Show temps
  node cli.js -f compact             # One-liner for status bars
  node cli.js -w -i 2000             # Watch mode, 2 second refresh
  LHM_PORT=9000 node cli.js          # Custom port

SETUP:
  1. Install LibreHardwareMonitor
  2. Run as Administrator
  3. Enable Options > Remote Web Server
  4. (Optional) Set up authentication
  5. Copy .env.example to .env and configure
`);
}

/**
 * Single reading
 */
async function runOnce(options) {
  try {
    const snapshot = await getSnapshot();
    
    if (options.summary) {
      const summary = snapshot.summary;
      if (options.format === 'json') {
        console.log(JSON.stringify(summary, null, 2));
      } else {
        console.log(`CPU: ${summary.cpu.package?.toFixed(1) ?? '--'}°C | GPU: ${summary.gpu.core?.toFixed(1) ?? '--'}°C`);
      }
    } else {
      console.log(format(snapshot, options.format));
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

/**
 * Watch mode - continuous monitoring
 */
async function runWatch(options) {
  const clearScreen = () => process.stdout.write('\x1B[2J\x1B[0f');
  
  const tick = async () => {
    try {
      const snapshot = await getSnapshot();
      clearScreen();
      console.log(format(snapshot, options.format));
      console.log(`\nRefreshing every ${options.interval / 1000}s... (Ctrl+C to exit)`);
    } catch (error) {
      console.error(`Error: ${error.message}`);
    }
  };
  
  // Initial tick
  await tick();
  
  // Set up interval
  setInterval(tick, options.interval);
}

/**
 * Main entry point
 */
async function main() {
  const args = process.argv.slice(2);
  const options = parseArgs(args);
  
  if (options.help) {
    printHelp();
    return;
  }
  
  // Validate config
  const validation = validateConfig();
  if (!validation.valid) {
    console.error('Configuration errors:');
    validation.errors.forEach(e => console.error(`  - ${e}`));
    process.exit(1);
  }
  
  if (options.watch) {
    await runWatch(options);
  } else {
    await runOnce(options);
  }
}

// Run if executed directly
if (require.main === module) {
  main().catch(err => {
    console.error(`Fatal: ${err.message}`);
    process.exit(1);
  });
}

module.exports = { main, parseArgs };
