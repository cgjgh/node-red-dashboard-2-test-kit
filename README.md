# @cgjgh/node-red-dashboard-2-test-kit

Reusable development and testing toolkit for **FlowFuse Dashboard 2.0** (`@flowfuse/node-red-dashboard`) third-party widget repositories.

Zero required runtime dependencies—install only the optional peers needed for the testing tiers you use.

## Install

```bash
# Local sibling dev link
npm install -D file:../node-red-dashboard-2-test-kit

# Or from GitHub
npm install -D github:cgjgh/node-red-dashboard-2-test-kit#main
```

Optional peer tiers:
- **Fast Vue component tests (`./vue`):** `npm install -D vitest @vue/test-utils happy-dom`
- **Live local Node-RED (`d2-dev` / `./runner`):** `npm install -D node-red @flowfuse/node-red-dashboard`
- **E2E tests (`./playwright`):** `npm install -D @playwright/test`

## Subpath Exports

### 1. Server Node Harness (`./server`)
Runner-agnostic mock of `RED`, `ui-group`, `base.stores.data`, `base.stores.state`, `base.emit`, and all `evts` hooks (`onInput`, `onAction`, `onChange`, `beforeSend`, `onSocket`).

```js
const { createWidgetHarness } = require('@cgjgh/node-red-dashboard-2-test-kit/server')
const registerNode = require('../nodes/ui-my-widget.js')

const h = createWidgetHarness(registerNode, 'ui-my-widget', { stateScope: 'client' })
const alice = h.connectClient({ id: 'sock-A', user: { username: 'alice' } })
alice.action({ intent: 'user', preset: '1h' })
h.input({ ui_update: { label: 'Plant 1' } })
const h2 = h.redeploy() // preserves datastore
h2.close()
```

### 2. Package & UMD Bundle Verifier (`./bundle`)
```js
const { assertValidD2Package } = require('@cgjgh/node-red-dashboard-2-test-kit/bundle')
assertValidD2Package(path.resolve(__dirname, '..'))
```

Verifies `node-red.nodes`, `node-red-dashboard-2.widgets`, built `resources/*.umd.js` exports, externalized `vue`, zero external CDN URLs, and valid `examples/*.json` flow arrays.

### 3. Vitest Vue SFC Helper (`./vue`)
`vitest.config.mjs`:
```js
import { createD2VitestConfig } from '@cgjgh/node-red-dashboard-2-test-kit/vue'
export default await createD2VitestConfig({ cwd: process.cwd() })
```

Component test:
```js
import { mountD2Widget } from '@cgjgh/node-red-dashboard-2-test-kit/vue'
import MyWidget from '../ui/components/MyWidget.vue'

const h = mountD2Widget(MyWidget, { id: 'w-1', props: { label: 'Demo' }, headerTarget: true })
h.pushUiUpdate({ label: 'Updated' })
h.setEnabled(false)
h.socket.triggerDisconnect()
h.unmount()
```

### 4. Dual-Backend Live Runner (`./runner` & `d2-dev`)
```bash
npx d2-dev                     # Isolated local Node-RED temp userDir
npx d2-dev --docker            # Ephemeral nodered/node-red container with cached volume
```

### 5. Playwright E2E Fixtures (`./playwright`)
```js
const { createD2PlaywrightTest, openTwoClients, assertZeroExternalRequests, testOfflineReconnect } =
    require('@cgjgh/node-red-dashboard-2-test-kit/playwright')
```

## Live Component Workbench (`d2-workbench`)

```bash
npx d2-workbench               # Auto-loads ui/index.js with Vite HMR
npx d2-workbench --widget ui-other
```

Provides all 5 FlowFuse Dashboard 2.0 theme presets (**Light, Dark, Dracula, Nord, Sepia**), a real `#app-bar-actions` teleport target, viewport toggles (Desktop / 768px / 375px), `overflow: hidden` group clipping toggle, live JSON props editor, message injector, and socket event log.

## License

Apache-2.0
