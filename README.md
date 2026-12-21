# @cgjgh/node-red-dashboard-2-test-kit

Reusable development and testing toolkit for **FlowFuse Dashboard 2.0** (`@flowfuse/node-red-dashboard`) third-party widget repositories.

Zero required runtime dependencies—install only the optional peers needed for the testing tiers you use.

```mermaid
flowchart TB
    subgraph Fast["Fast Tier (Vitest / node:test, <2s)"]
        S["./server (mock RED + D2)"]
        B["./bundle (UMD + zero-CDN)"]
        V["./vue (mountD2Widget + happy-dom)"]
    end

    subgraph Dev["Interactive UI Dev (npx d2-workbench)"]
        WB["Vite HMR + 5 Themes + #app-bar-actions"]
    end

    subgraph E2E["Live E2E Tier (Playwright + d2-dev)"]
        PW["./playwright (multi-client + offline)"]
        RN["./runner (local temp userDir or --docker)"]
        PW --> RN
    end
```

## Quick Install

```bash
# From GitHub (HTTPS avoids SSH errors in CI)
npm install -D git+https://github.com/cgjgh/node-red-dashboard-2-test-kit.git#main

# Or local sibling folder
npm install -D file:../node-red-dashboard-2-test-kit
```

Optional peer tiers:
- **Fast Vue component tests (`./vue`):** `npm install -D vitest@^2.1.8 @vue/test-utils happy-dom` *(use `vitest@^3` for Vite 6)*
- **Live local Node-RED (`d2-dev` / `./runner`):** `npm install -D node-red @flowfuse/node-red-dashboard`
- **E2E tests (`./playwright`):** `npm install -D @playwright/test`

## Subpath Exports

| Export | Dependencies | Purpose |
| :--- | :--- | :--- |
| `./server` | None | `createWidgetHarness` — runner-agnostic Node-RED + Dashboard 2.0 mock harness |
| `./bundle` | None | `assertValidD2Package` / `inspectD2Package` — manifest, UMD, zero-CDN, and examples checks |
| `./vue` | Vitest / Vue Test Utils / happy-dom *(optional)* | `createD2VitestConfig`, `mountD2Widget`, `createMockSocket`, `createMockDataTracker` |
| `./runner` | Node-RED / Dashboard 2.0 *(local)* or Docker | `startLiveDashboard` (`local` or `docker`), `prepareLocalUserDir`, `buildDockerRunArgs` |
| `./playwright` | `@playwright/test` *(optional)* | `createD2PlaywrightTest`, `openTwoClients`, `assertZeroExternalRequests`, `testOfflineReconnect` |

## CLI Tools

```bash
npx d2-workbench                 # Vite HMR 5-theme UI sandbox
npx d2-workbench --widget other  # Multi-widget package selection
npx d2-dev                       # Isolated local Node-RED temp userDir
npx d2-dev --docker              # Ephemeral nodered/node-red container with cached volume
```

## Documentation

- [Getting Started](docs/getting-started.md) — 5-minute adoption checklist, templates, and GitHub Actions CI workflow
- [API Reference](docs/api-reference.md) — complete signatures and options for all 5 subpath exports
- [Workbench & Live Runners](docs/workbench-and-runners.md) — CLI flags, themes, Docker vs. local backends, and troubleshooting
- [Changelog](CHANGELOG.md) — release history

## Self-Tests

```bash
npm test
```

## License

Apache-2.0
