# Getting Started

Adopt `@cgjgh/node-red-dashboard-2-test-kit` in any `@cgjgh/node-red-dashboard-2-*` widget repository (`ui-map`, `ui-media`, `ui-svg`, `ui-scheduler`, `ui-state-timeline`, `ui-slide-confirm`, `ui-time-range`, etc.) in under 5 minutes.

## 1. Install Dev Dependencies

```bash
# Fast tier (recommended for all repos): server, bundle, Vitest, Vue SFC testing, workbench
npm install -D git+https://github.com/cgjgh/node-red-dashboard-2-test-kit.git#main vitest@^2.1.8 @vue/test-utils happy-dom

# Optional E2E tier: live Node-RED + Playwright
npm install -D @playwright/test node-red @flowfuse/node-red-dashboard
npx playwright install chromium
```

> **Vite / Vitest version alignment:** Use `vitest@^2.1.8` if your widget uses `vite@^5.x`. Use `vitest@^3.x` if your widget uses `vite@^6.x`.

If you are iterating on `test-kit` locally in a sibling folder, substitute:

```bash
npm install -D file:../node-red-dashboard-2-test-kit
```

## 2. Update `package.json` Scripts

```json
{
  "scripts": {
    "build": "vite build",
    "dev": "vite build --watch",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "workbench": "d2-workbench",
    "dev:nodered": "d2-dev"
  }
}
```

## 3. Add Config & Test Templates

### `vitest.config.mjs`

```js
import { createD2VitestConfig } from '@cgjgh/node-red-dashboard-2-test-kit/vue'

export default createD2VitestConfig({ cwd: process.cwd() })
```

### `test/server.spec.js`

```js
import { describe, it } from 'vitest'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createWidgetHarness } from '@cgjgh/node-red-dashboard-2-test-kit/server'
import { assertValidD2Package } from '@cgjgh/node-red-dashboard-2-test-kit/bundle'
import registerNode from '../nodes/ui-my-widget.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

describe('ui-my-widget server & package contract', () => {
    it('handles multi-client actions and persists across redeploy()', () => {
        const h = createWidgetHarness(registerNode, 'ui-my-widget', { id: 'w-1' })
        const alice = h.connectClient({ id: 'sock-A', user: { username: 'alice' } })

        alice.action({ value: 'hello' })
        assert.equal(h.sent.length, 1)
        assert.equal(h.sent[0]._client.user.username, 'alice')

        const h2 = h.redeploy()
        h2.close()
    })

    it('passes offline UMD bundle and manifest checks', () => {
        assertValidD2Package(path.resolve(__dirname, '..'))
    })
})
```

### `test/ui-components.spec.js`

```js
import { describe, it, afterEach } from 'vitest'
import assert from 'node:assert/strict'
import { mountD2Widget } from '@cgjgh/node-red-dashboard-2-test-kit/vue'
import MyWidget from '../ui/components/MyWidget.vue'

let handle = null
afterEach(() => {
    if (handle) {
        handle.unmount()
        handle = null
    }
})

describe('MyWidget.vue', () => {
    it('mounts with mocked $socket, $dataTracker, and #app-bar-actions', async () => {
        handle = mountD2Widget(MyWidget, {
            id: 'w-1',
            headerTarget: true,
            props: { label: 'Demo' }
        })
        await handle.wrapper.vm.$nextTick()

        handle.pushUiUpdate({ label: 'Updated' })
        handle.setEnabled(false)
        handle.socket.triggerDisconnect()
        assert.ok(handle.wrapper.exists())
    })
})
```

### `playwright.config.mjs`

```js
export default {
    testDir: './e2e',
    timeout: 45000,
    workers: 1,
    use: {
        headless: true,
        trace: 'retain-on-failure'
    }
}
```

### `e2e/widget.e2e.spec.js`

```js
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
    createD2PlaywrightTest,
    openTwoClients,
    assertZeroExternalRequests,
    testOfflineReconnect
} from '@cgjgh/node-red-dashboard-2-test-kit/playwright'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const test = createD2PlaywrightTest({
    cwd: path.resolve(__dirname, '..'),
    flowFile: 'examples/demo-flow.json',
    dashboardPath: '/dashboard'
})

test('renders with zero external CDN requests', async ({ browser, dashboard }) => {
    const clients = await openTwoClients(browser, dashboard.dashboardUrl)
    try {
        const netA = assertZeroExternalRequests(clients.pageA)
        await testOfflineReconnect(clients.ctxA, { offlineMs: 400 })
        netA.verify()
        netA.stop()
    } finally {
        await clients.close()
    }
})
```

## 4. GitHub Actions CI Workflow (`.github/workflows/ci.yml`)

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  unit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      # Required only while @cgjgh/node-red-dashboard-2-test-kit is private:
      - name: Configure GitHub token for private test-kit
        if: env.TEST_KIT_TOKEN != ''
        env:
          TEST_KIT_TOKEN: ${{ secrets.TEST_KIT_TOKEN }}
        run: git config --global url."https://x-access-token:${TEST_KIT_TOKEN}@github.com/".insteadOf "https://github.com/"

      - run: npm ci
      - run: npm run build
      - run: npm test

  e2e:
    runs-on: ubuntu-latest
    needs: unit
    if: github.event_name == 'push'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - name: Configure GitHub token for private test-kit
        if: env.TEST_KIT_TOKEN != ''
        env:
          TEST_KIT_TOKEN: ${{ secrets.TEST_KIT_TOKEN }}
        run: git config --global url."https://x-access-token:${TEST_KIT_TOKEN}@github.com/".insteadOf "https://github.com/"
      - run: npm ci
      - run: npm install --no-save @playwright/test node-red @flowfuse/node-red-dashboard
      - run: npx playwright install --with-deps chromium
      - run: npm run test:e2e
```
