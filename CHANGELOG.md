# Changelog

All notable changes to `@cgjgh/node-red-dashboard-2-test-kit` are documented in this file.

## [0.2.0](https://github.com/cgjgh/node-red-dashboard-2-test-kit/compare/v0.1.0...v0.2.0) (2026-12-21)


### Features

* initial release of Dashboard 2.0 reusable test-kit ([3651fb6](https://github.com/cgjgh/node-red-dashboard-2-test-kit/commit/3651fb6b9617356e0cc0a84283da868f85a47060))
* **server:** add stateStore.getProperty helper ([8d7d4c9](https://github.com/cgjgh/node-red-dashboard-2-test-kit/commit/8d7d4c989626e1b754f0161afc8cab07d9818133))


### Bug Fixes

* mirror active workbench theme CSS variables onto documentElement ([572dae4](https://github.com/cgjgh/node-red-dashboard-2-test-kit/commit/572dae4d50d5d2a231faa2a308b30edd91cec8cb))

## [0.1.0] - 2026-12-21

### Added
- **Server harness (`./server`):** `createWidgetHarness` mocking `RED`, `ui-group`, `datastore`, `stateStore`, `base.emit`, all `evts` hooks (`onInput`, `onAction`, `onChange`, `beforeSend`, `onSocket`), multi-client sockets preserving `msg._client.user`, `redeploy()`, and `close()`.
- **Package & bundle verifier (`./bundle`):** `inspectD2Package` and `assertValidD2Package` checking `node-red.nodes`, multi-widget `resources/*.umd.js` exports, externalized `Vue`, zero external CDN URLs, and valid `examples/*.json` flows.
- **Vitest Vue helper (`./vue`):** `createD2VitestConfig`, `mountD2Widget` (with `#app-bar-actions` teleport target support), `createMockSocket`, `createMockDataTracker`, and `createLocalCjsPlugin`.
- **Interactive workbench (`d2-workbench`):** Programmatic Vite HMR sandbox with 5 FlowFuse themes (Light, Dark, Dracula, Nord, Sepia), `#app-bar-actions`, Desktop/768px/375px viewports, `overflow: hidden` group clipping toggle, live JSON props editor, message injector, and event log.
- **Dual-backend live runner (`./runner`, `d2-dev`):** Isolated local Node-RED temp `userDir` (scoped Windows `junction` symlinks + `NODE_PATH`) plus optional `--docker` mode using a cached `d2-test-kit-nr-cache` volume.
- **Playwright E2E fixtures (`./playwright`):** `createD2PlaywrightTest`, `openTwoClients`, `assertZeroExternalRequests`, and `testOfflineReconnect`.
- **Self-tests:** 10/10 passing `node:test` specs across `server`, `bundle`, `runner`, and `playwright`.
- **Documentation:** Getting Started guide, full API reference, Workbench & Runners guide, and CI workflow template.
