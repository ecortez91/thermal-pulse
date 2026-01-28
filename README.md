# System Monitor

A clean, modular system temperature monitoring tool for Windows. Interfaces with [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor)'s web server API to fetch CPU, GPU, and other sensor data.

## Features

- 🌡️ Real-time temperature monitoring (CPU, GPU, Storage, Memory)
- 📊 Multiple output formats (text, JSON, compact, HTML)
- 🖥️ CLI tool for terminal use
- 🎨 Dashboard widget for web integration
- ⚙️ Configurable thresholds with status indicators
- 🔒 No hardcoded credentials - all config via environment variables
- 📦 Clean architecture following SOLID principles

## Prerequisites

1. **LibreHardwareMonitor** installed and running
2. **Run as Administrator** (required to read CPU sensors)
3. **Remote Web Server enabled** (Options → Remote Web Server)

## Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd tools/system-monitor

# Copy environment config
cp .env.example .env

# Edit .env with your settings
nano .env
```

## Configuration

All configuration is done via environment variables or a `.env` file:

| Variable | Default | Description |
|----------|---------|-------------|
| `LHM_HOST` | `localhost` | LibreHardwareMonitor host |
| `LHM_PORT` | `8085` | LibreHardwareMonitor port |
| `LHM_USERNAME` | _(empty)_ | Auth username (optional) |
| `LHM_PASSWORD` | _(empty)_ | Auth password (optional) |
| `CPU_TEMP_WARNING` | `75` | CPU warning threshold (°C) |
| `CPU_TEMP_CRITICAL` | `90` | CPU critical threshold (°C) |
| `GPU_TEMP_WARNING` | `80` | GPU warning threshold (°C) |
| `GPU_TEMP_CRITICAL` | `95` | GPU critical threshold (°C) |
| `POLL_INTERVAL_MS` | `5000` | Polling interval (ms) |

## CLI Usage

```bash
# Show temperatures (default text format)
node src/cli.js

# JSON output
node src/cli.js --format json

# Compact single-line (great for status bars)
node src/cli.js --format compact

# Watch mode with 2-second refresh
node src/cli.js --watch --interval 2000

# Quick summary only
node src/cli.js --summary

# Help
node src/cli.js --help
```

### Example Output

```
═══════════════════════════════════════
        SYSTEM TEMPERATURE REPORT       
═══════════════════════════════════════
  Time: 1/28/2026, 4:30:00 PM

┌─ CPU ─────────────────────────────────
│  Package:  🟢 68.0°C
│  Average:     62.5°C
│  Session Max: 76.0°C
│
├─ GPU ─────────────────────────────────
│  Core:    🟢 45.0°C
│  Hotspot:    52.0°C
│  Session Max: 55.0°C
│
├─ Other ───────────────────────────────
│  System        50.0°C  (Motherboard)
│  DIMM #1       48.8°C  (Memory)
│  Temperature   54.0°C  (Storage)
└───────────────────────────────────────
```

## Programmatic Usage

```javascript
const monitor = require('./src');

// Get full sensor snapshot
const snapshot = await monitor.getSnapshot();
console.log(snapshot.summary.cpu.package); // CPU package temp
console.log(snapshot.summary.gpu.core);    // GPU core temp

// Get just temperatures
const temps = await monitor.getTemperatures();

// Get formatted output
const text = monitor.format(snapshot, 'text');
const json = monitor.format(snapshot, 'json');
const compact = monitor.format(snapshot, 'compact');

// Check status
const emoji = monitor.getStatusEmoji(75, 'cpu'); // 🟡
const status = monitor.getStatusText(75, 'cpu'); // 'WARNING'
```

## Dashboard Widget

The widget can be embedded in any HTML page:

```html
<link rel="stylesheet" href="tools/system-monitor/widget/dashboard.css" />
<script src="tools/system-monitor/widget/dashboard.js"></script>

<div id="system-monitor"></div>

<script>
SystemMonitor.init({
  host: 'localhost',
  port: 8085,
  username: '', // optional
  password: '', // optional
  pollInterval: 5000,
  containerId: 'system-monitor'
});
</script>
```

### URL Parameters

The dashboard also supports configuration via URL parameters:

```
dashboard.html?lhm_host=localhost&lhm_port=8085&lhm_user=xxx&lhm_pass=xxx&poll=3000
```

## Architecture

```
system-monitor/
├── src/
│   ├── index.js      # Main exports
│   ├── config.js     # Configuration management (env vars)
│   ├── sensors.js    # Data fetching & parsing (Single Responsibility)
│   ├── formatter.js  # Output formatting (Open/Closed)
│   └── cli.js        # CLI interface
├── widget/
│   ├── dashboard.js  # Browser widget
│   └── dashboard.css # Widget styles
├── .env.example      # Config template
└── README.md
```

### Design Principles

- **Single Responsibility**: Each module handles one concern
- **Open/Closed**: Easy to add new formatters without modifying existing code
- **Dependency Inversion**: Config injected via environment, not hardcoded
- **Interface Segregation**: Separate exports for different use cases

## LibreHardwareMonitor Setup

1. Download from [GitHub Releases](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases)
2. Run as Administrator
3. Go to **Options → Remote Web Server**
4. (Optional) Set username/password for authentication
5. Note the port (default: 8085)

## Troubleshooting

### "Connection failed" error
- Ensure LibreHardwareMonitor is running
- Check that the web server is enabled
- Verify the port number

### "Authentication failed" error
- Check `LHM_USERNAME` and `LHM_PASSWORD` in `.env`
- Ensure credentials match LHM settings

### CPU temps showing as null
- LibreHardwareMonitor must run as Administrator to read CPU sensors

### No sensors showing
- Wait a few seconds after starting LHM
- Try refreshing the LHM window

## License

MIT
