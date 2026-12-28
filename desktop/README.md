# AEGIS Desktop Executable

The engine uses `src/engine-platform.js` so the exact same simulation, shaders, and settings run as either a browser game or a standalone desktop executable with:

- Forced discrete GPU acceleration (`--force_high_performance_gpu`, `--ignore-gpu-blocklist`, `--enable-gpu-rasterization`, `--enable-gpu-compositing`, `--enable-native-gpu-memory-buffers`, `--enable-zero-copy`)
- 4 GB V8 heap allowance (`--max-old-space-size=4096`) and disabled background timer throttling so full PC CPU & GPU resources stay dedicated to the game
- Single-instance lock and local offline asset server serving `dist/` and `models/` over `127.0.0.1`
- Native disk-backed settings persistence (`userData/aegis.settings.32.json`)
- Unlocked 4K (`3840×2160`) / supersampled rendering, 4K–8K shadow maps, 8× MSAA, 16× anisotropy, and material-gated hybrid Screen-Space Ray Tracing (SSR + RTGI)
- `F11` borderless fullscreen toggle

## Run directly as a desktop app (no installer)

```bash
npm run build
npm install -D electron
npm run desktop
```

## Build a standalone executable (`.exe`, `.dmg`, or `.AppImage`)

```bash
# Build for your current operating system into ./release/
npm run desktop:build

# Build Windows installer + standalone portable .exe into ./release/
npm run desktop:exe:win
```

Output binaries are written to `./release/` (for example `AEGIS-0.36.0-x64.exe`).
