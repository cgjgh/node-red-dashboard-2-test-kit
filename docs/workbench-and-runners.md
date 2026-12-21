# Workbench & Live Runners

Guide to the two CLI tools shipped with `@cgjgh/node-red-dashboard-2-test-kit`.

---

## `d2-workbench` (Interactive Component Sandbox)

Preview and iterate on your widget's Vue 3 UI with instant Vite HMR—without starting Node-RED or copying shell files into your repository.

```bash
npx d2-workbench
npx d2-workbench --widget ui-other --port 5180
```

### Flags

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--widget <name>` | First entry in `node-red-dashboard-2.widgets` | Select a widget in multi-widget packages. |
| `--port <n>` | `5179` | Local port on `127.0.0.1`. |
| `--entry <path>` | `ui/index.js` | Relative path to the widget's Vue entry module. |
| `--cwd <dir>` | `process.cwd()` | Target widget repository directory. |

### Built-In Capabilities

- **5 FlowFuse Themes:** Switch between **Light, Dark, Dracula, Nord, and Sepia** with authentic Vuetify 3 RGB-triplet `--v-theme-*` CSS variables and `color-scheme`.
- **Real `#app-bar-actions` Slot:** The top app bar renders `<div id="app-bar-actions">` so `<Teleport to="#app-bar-actions">` header widgets work identically to Dashboard 2.0.
- **Viewport Toggles:** Switch between **Desktop (`100%`)**, **Tablet (`768px`)**, and **Mobile (`375px`)**.
- **`overflow: hidden` Toggle:** Enabled by default on the preview `ui-group` card so dropdown/popover clipping bugs show up immediately.
- **Inspector Panel:**
  - Edit widget `props` as JSON and click **Apply & Remount**.
  - Toggle **Disable / Enable** (`onDynamicProperties({ enabled })`).
  - Inject custom `msg` JSON (`msg.payload`, `msg.enabled`, `msg.ui_update`).
  - Toggle **Disconnect / Reconnect** to test Socket.IO offline behavior.
  - Inspect emitted `widget-action` / `widget-change` events in real time.

### Local CommonJS Helpers

Widgets that share pure CommonJS helpers between Node-RED (`nodes/*.js`) and Vue (`ui/*.vue`)—such as `lib/time-math.js`—work automatically in Vite dev mode and Vitest via `createLocalCjsPlugin()`.

---

## `d2-dev` (Isolated Live Node-RED Runner)

Run your widget inside a real Node-RED + `@flowfuse/node-red-dashboard` instance without touching your personal `~/.node-red` directory.

```bash
# Local isolated temp userDir (fast ~3–5s boot)
npx d2-dev

# Custom flow & port
npx d2-dev --flow examples/custom.json --port 1885 --dashboard-path /dashboard/my-page

# Docker backend (container parity, cached Dashboard 2.0 volume)
npx d2-dev --docker
npx d2-dev --docker --image nodered/node-red:4.0
```

### Flags

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--docker` | *(local)* | Run inside an ephemeral `nodered/node-red` container instead of a local child process. |
| `--image <tag>` | `nodered/node-red:latest` | Docker image tag (with `--docker`). |
| `--flow <path>` | `examples/demo-flow.json` | Flow JSON to load on startup. |
| `--port <n>` | `0` (ephemeral) | Localhost port bound strictly to `127.0.0.1`. |
| `--dashboard-path <path>` | `'/dashboard'` | Dashboard URL path checked during readiness polling. |
| `--cwd <dir>` | `process.cwd()` | Target widget repository directory. |

### How the Two Backends Differ

| Aspect | Local Backend (default) | Docker Backend (`--docker`) |
| :--- | :--- | :--- |
| **Prerequisites** | `node-red` & `@flowfuse/node-red-dashboard` installed in consumer or globally | Docker CLI + running Docker daemon |
| **Boot time** | ~3–5s | ~5–15s (after first volume warm-up) |
| **Widget linking** | Temp `userDir` + Windows-safe `junction` symlink (handles `@scope/*`) | Read-only bind mount `/widget:ro` symlinked into `/data/node_modules` |
| **Dependency caching** | Reuses installed packages via `NODE_PATH` | Persistent named volume `d2-test-kit-nr-cache` |
| **Cleanup** | Terminates process tree (`taskkill /T /F` on Windows) + removes temp dir (`EBUSY` retry) | `docker rm -f <container>` + removes temp flow dir |

---

## Troubleshooting

### `D2_MISSING_PEER` error
Heavy packages (`vitest`, `@vue/test-utils`, `happy-dom`, `@playwright/test`, `node-red`, `@flowfuse/node-red-dashboard`, `vite`) are optional peers so small repos stay lean. Run the exact `npm install -D <pkg>` printed in the error message.

### `createD2VitestConfig` or Vite plugin mismatch
Keep `vitest` aligned with your installed `vite` major version:
- `vite@^5.x` → `vitest@^2.1.8`
- `vite@^6.x` → `vitest@^3.x`

### Scoped `@org/*` widgets on Windows
`prepareLocalUserDir` automatically creates `userDir/node_modules/@org/` and uses `fs.symlinkSync(..., 'junction')`, so Windows Developer Mode / Administrator privileges are **not** required.

### Docker daemon unavailable
If `npx d2-dev --docker` reports that the Docker daemon is not running, start Docker Desktop or drop `--docker` to use the local backend.

### Windows `EBUSY` during cleanup
Local cleanup retries `fs.rmSync` up to 5 times with a short backoff when Windows briefly holds a handle on a recently terminated Node-RED process.
