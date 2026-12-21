<template>
    <div class="wb-root" :style="themeCssVars">
        <header class="wb-app-bar">
            <div class="wb-brand">
                <span class="wb-badge">D2 Workbench</span>
                <strong class="wb-title">{{ widgetMeta.widgetName }}</strong>
                <span class="wb-pkg">{{ widgetMeta.packageName }}</span>
            </div>

            <div class="wb-bar-controls">
                <div class="wb-control-group" role="group" aria-label="Theme selector">
                    <button
                        v-for="name in themeNames"
                        :key="name"
                        type="button"
                        class="wb-pill"
                        :class="{ 'wb-pill--active': activeTheme === name }"
                        @click="activeTheme = name"
                    >
                        {{ name }}
                    </button>
                </div>

                <div class="wb-control-group" role="group" aria-label="Viewport selector">
                    <button
                        v-for="vp in viewports"
                        :key="vp.id"
                        type="button"
                        class="wb-pill"
                        :class="{ 'wb-pill--active': activeViewport === vp.id }"
                        @click="activeViewport = vp.id"
                    >
                        {{ vp.label }}
                    </button>
                </div>
            </div>

            <!-- Real Dashboard 2.0 teleport target -->
            <div id="app-bar-actions" class="wb-app-bar-actions" />
        </header>

        <div class="wb-body">
            <main class="wb-stage">
                <div class="wb-canvas" :style="viewportStyle">
                    <div
                        class="wb-ui-group"
                        :class="{ 'wb-ui-group--clip': clipOverflow }"
                    >
                        <div class="wb-group-header">
                            <span>ui-group preview</span>
                            <label class="wb-check">
                                <input v-model="clipOverflow" type="checkbox">
                                overflow: hidden
                            </label>
                        </div>
                        <div class="wb-group-body">
                            <component
                                :is="widgetComponent"
                                :id="widgetId"
                                :key="mountKey"
                                :props="activeProps"
                                :state="activeState"
                            />
                        </div>
                    </div>
                </div>
            </main>

            <aside class="wb-inspector">
                <section class="wb-section">
                    <h3>Widget Props (JSON)</h3>
                    <textarea v-model="propsDraft" class="wb-textarea" rows="7" />
                    <div v-if="propsError" class="wb-error">{{ propsError }}</div>
                    <div class="wb-btn-row">
                        <button type="button" class="wb-btn wb-btn--primary" @click="applyProps">
                            Apply &amp; Remount
                        </button>
                        <button type="button" class="wb-btn" @click="toggleEnabled">
                            {{ isEnabled ? 'Disable' : 'Enable' }}
                        </button>
                    </div>
                </section>

                <section class="wb-section">
                    <h3>Inject Message</h3>
                    <textarea v-model="msgDraft" class="wb-textarea" rows="4" />
                    <div v-if="msgError" class="wb-error">{{ msgError }}</div>
                    <div class="wb-btn-row">
                        <button type="button" class="wb-btn wb-btn--primary" @click="injectMessage">
                            Send msg
                        </button>
                        <button type="button" class="wb-btn" @click="toggleSocket">
                            {{ socketConnected ? 'Disconnect' : 'Reconnect' }}
                        </button>
                    </div>
                </section>

                <section class="wb-section wb-section--grow">
                    <div class="wb-section-head">
                        <h3>Emitted Events ({{ events.length }})</h3>
                        <button type="button" class="wb-btn wb-btn--sm" @click="events = []">Clear</button>
                    </div>
                    <div class="wb-log">
                        <div v-if="events.length === 0" class="wb-log-empty">
                            Interact with the widget to inspect socket events.
                        </div>
                        <pre v-for="(evt, idx) in events" :key="idx" class="wb-log-item">{{ evt }}</pre>
                    </div>
                </section>
            </aside>
        </div>
    </div>
</template>

<script>
const THEMES = {
    Light: {
        '--v-theme-surface': '255, 255, 255',
        '--v-theme-background': '244, 245, 247',
        '--v-theme-on-surface': '33, 33, 33',
        '--v-theme-primary': '79, 70, 229',
        '--v-theme-on-primary': '255, 255, 255',
        '--v-theme-error': '211, 47, 47',
        '--v-theme-warning': '217, 119, 6',
        '--v-theme-success': '22, 163, 74',
        '--v-border-color': '0, 0, 0',
        '--v-border-opacity': '0.16',
        'color-scheme': 'light'
    },
    Dark: {
        '--v-theme-surface': '30, 34, 42',
        '--v-theme-background': '18, 20, 26',
        '--v-theme-on-surface': '232, 234, 240',
        '--v-theme-primary': '129, 140, 248',
        '--v-theme-on-primary': '17, 24, 39',
        '--v-theme-error': '248, 113, 113',
        '--v-theme-warning': '251, 191, 36',
        '--v-theme-success': '74, 222, 128',
        '--v-border-color': '255, 255, 255',
        '--v-border-opacity': '0.18',
        'color-scheme': 'dark'
    },
    Dracula: {
        '--v-theme-surface': '40, 42, 54',
        '--v-theme-background': '28, 30, 38',
        '--v-theme-on-surface': '248, 248, 242',
        '--v-theme-primary': '189, 147, 249',
        '--v-theme-on-primary': '40, 42, 54',
        '--v-theme-error': '255, 85, 85',
        '--v-theme-warning': '255, 184, 108',
        '--v-theme-success': '80, 250, 123',
        '--v-border-color': '98, 114, 164',
        '--v-border-opacity': '0.42',
        'color-scheme': 'dark'
    },
    Nord: {
        '--v-theme-surface': '59, 66, 82',
        '--v-theme-background': '46, 52, 64',
        '--v-theme-on-surface': '236, 239, 244',
        '--v-theme-primary': '136, 192, 208',
        '--v-theme-on-primary': '46, 52, 64',
        '--v-theme-error': '191, 97, 106',
        '--v-theme-warning': '235, 203, 139',
        '--v-theme-success': '163, 190, 140',
        '--v-border-color': '216, 222, 233',
        '--v-border-opacity': '0.22',
        'color-scheme': 'dark'
    },
    Sepia: {
        '--v-theme-surface': '248, 241, 227',
        '--v-theme-background': '238, 228, 207',
        '--v-theme-on-surface': '67, 52, 34',
        '--v-theme-primary': '160, 82, 45',
        '--v-theme-on-primary': '255, 250, 240',
        '--v-theme-error': '178, 34, 34',
        '--v-theme-warning': '184, 134, 11',
        '--v-theme-success': '85, 107, 47',
        '--v-border-color': '92, 70, 46',
        '--v-border-opacity': '0.24',
        'color-scheme': 'light'
    }
}

export default {
    name: 'WorkbenchApp',
    props: {
        widgetMeta: { type: Object, required: true }
    },
    provide () {
        return {
            $socket: this.socketApi,
            $dataTracker: this.registerTracker
        }
    },
    data () {
        const socketListeners = new Map()
        const self = this
        const initialProps = { ...(this.widgetMeta.defaultProps || {}) }

        return {
            widgetId: 'wb-widget-1',
            mountKey: 0,
            activeTheme: 'Light',
            activeViewport: 'desktop',
            clipOverflow: true,
            isEnabled: true,
            socketConnected: true,
            activeProps: initialProps,
            activeState: { enabled: true },
            propsDraft: JSON.stringify(initialProps, null, 2),
            propsError: '',
            msgDraft: JSON.stringify({ payload: '24h' }, null, 2),
            msgError: '',
            events: [],
            trackerHooks: { onInput: null, onLoad: null, onDynamicProperties: null, onSync: null },
            socketListeners,
            viewports: [
                { id: 'desktop', label: 'Desktop', width: '100%' },
                { id: 'tablet', label: '768px', width: '768px' },
                { id: 'mobile', label: '375px', width: '375px' }
            ],
            socketApi: {
                get connected () {
                    return self.socketConnected
                },
                emit (event, id, msg) {
                    const line = JSON.stringify({ event, id, msg, at: new Date().toISOString() }, null, 2)
                    self.events.unshift(line)
                    if (self.events.length > 50) self.events.pop()
                },
                on (event, fn) {
                    if (!socketListeners.has(event)) socketListeners.set(event, new Set())
                    socketListeners.get(event).add(fn)
                },
                off (event, fn) {
                    const set = socketListeners.get(event)
                    if (set) set.delete(fn)
                }
            }
        }
    },
    computed: {
        widgetComponent () {
            return this.widgetMeta.component
        },
        themeNames () {
            return Object.keys(THEMES)
        },
        themeCssVars () {
            return THEMES[this.activeTheme] || THEMES.Light
        },
        viewportStyle () {
            const vp = this.viewports.find((v) => v.id === this.activeViewport)
            return { maxWidth: vp ? vp.width : '100%' }
        }
    },
    watch: {
        themeCssVars: {
            immediate: true,
            handler (vars) {
                if (typeof document === 'undefined' || !document.documentElement) return
                const rootStyle = document.documentElement.style
                for (const [k, v] of Object.entries(vars || {})) {
                    rootStyle.setProperty(k, v)
                }
            }
        }
    },
    beforeUnmount () {
        if (typeof document === 'undefined' || !document.documentElement) return
        const rootStyle = document.documentElement.style
        const keys = new Set(Object.values(THEMES).flatMap((t) => Object.keys(t)))
        for (const k of keys) {
            rootStyle.removeProperty(k)
        }
    },
    methods: {
        registerTracker (_id, onInput, onLoad, onDynamicProperties, onSync) {
            this.trackerHooks = { onInput, onLoad, onDynamicProperties, onSync }
        },
        applyProps () {
            try {
                const parsed = JSON.parse(this.propsDraft)
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                    this.propsError = 'Props must be a JSON object.'
                    return
                }
                this.propsError = ''
                this.activeProps = parsed
                this.mountKey += 1
            } catch (err) {
                this.propsError = err.message
            }
        },
        toggleEnabled () {
            this.isEnabled = !this.isEnabled
            this.activeState = { ...this.activeState, enabled: this.isEnabled }
            if (typeof this.trackerHooks.onDynamicProperties === 'function') {
                this.trackerHooks.onDynamicProperties({ enabled: this.isEnabled })
            }
        },
        injectMessage () {
            try {
                const msg = JSON.parse(this.msgDraft)
                this.msgError = ''
                if (typeof this.trackerHooks.onDynamicProperties === 'function' && (msg.ui_update !== undefined || msg.enabled !== undefined)) {
                    this.trackerHooks.onDynamicProperties(msg)
                }
                if (typeof this.trackerHooks.onInput === 'function') {
                    this.trackerHooks.onInput(msg)
                }
            } catch (err) {
                this.msgError = err.message
            }
        },
        toggleSocket () {
            this.socketConnected = !this.socketConnected
            const evtName = this.socketConnected ? 'connect' : 'disconnect'
            const set = this.socketListeners.get(evtName)
            if (set) {
                for (const fn of set) fn()
            }
        }
    }
}
</script>

<style scoped>
.wb-root {
    display: flex;
    flex-direction: column;
    height: 100vh;
    background: rgb(var(--v-theme-background));
    color: rgb(var(--v-theme-on-surface));
}
.wb-app-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 14px;
    background: rgb(var(--v-theme-surface));
    border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    flex-wrap: wrap;
}
.wb-brand {
    display: flex;
    align-items: center;
    gap: 8px;
}
.wb-badge {
    font-size: 0.7rem;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 4px;
    background: rgb(var(--v-theme-primary));
    color: rgb(var(--v-theme-on-primary));
}
.wb-pkg {
    font-size: 0.75rem;
    opacity: 0.65;
}
.wb-bar-controls {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}
.wb-control-group {
    display: inline-flex;
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    border-radius: 6px;
    overflow: hidden;
}
.wb-pill {
    border: 0;
    background: transparent;
    color: rgb(var(--v-theme-on-surface));
    padding: 4px 9px;
    font-size: 0.75rem;
    cursor: pointer;
}
.wb-pill--active {
    background: rgba(var(--v-theme-primary), 0.18);
    color: rgb(var(--v-theme-primary));
    font-weight: 600;
}
.wb-app-bar-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 28px;
}
.wb-body {
    display: flex;
    flex: 1 1 auto;
    min-height: 0;
}
.wb-stage {
    flex: 1 1 auto;
    padding: 24px;
    overflow: auto;
    display: flex;
    justify-content: center;
    align-items: flex-start;
}
.wb-canvas {
    width: 100%;
    transition: max-width 0.2s ease;
}
.wb-ui-group {
    background: rgb(var(--v-theme-surface));
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    border-radius: 8px;
    padding: 12px;
}
.wb-ui-group--clip {
    overflow: hidden;
}
.wb-group-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.72rem;
    opacity: 0.7;
    margin-bottom: 10px;
}
.wb-check {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
}
.wb-inspector {
    width: 320px;
    flex: 0 0 320px;
    border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    background: rgb(var(--v-theme-surface));
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    overflow-y: auto;
}
.wb-section h3 {
    margin: 0 0 6px;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.72;
}
.wb-section--grow {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.wb-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
}
.wb-section-head h3 {
    margin: 0;
}
.wb-textarea {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    border-radius: 6px;
    background: rgb(var(--v-theme-background));
    color: rgb(var(--v-theme-on-surface));
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.74rem;
    padding: 6px 8px;
    resize: vertical;
}
.wb-btn-row {
    display: flex;
    gap: 6px;
    margin-top: 6px;
}
.wb-btn {
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    background: transparent;
    color: rgb(var(--v-theme-on-surface));
    border-radius: 5px;
    padding: 5px 10px;
    font-size: 0.76rem;
    cursor: pointer;
}
.wb-btn--primary {
    background: rgb(var(--v-theme-primary));
    color: rgb(var(--v-theme-on-primary));
    border-color: transparent;
}
.wb-btn--sm {
    padding: 2px 7px;
    font-size: 0.7rem;
}
.wb-error {
    color: rgb(var(--v-theme-error));
    font-size: 0.72rem;
    margin-top: 4px;
}
.wb-log {
    flex: 1 1 auto;
    overflow-y: auto;
    background: rgb(var(--v-theme-background));
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    border-radius: 6px;
    padding: 6px;
}
.wb-log-empty {
    font-size: 0.75rem;
    opacity: 0.6;
    padding: 8px;
}
.wb-log-item {
    margin: 0 0 6px;
    padding: 6px;
    border-radius: 4px;
    background: rgb(var(--v-theme-surface));
    font-size: 0.68rem;
    white-space: pre-wrap;
    word-break: break-word;
}
@media (max-width: 900px) {
    .wb-body {
        flex-direction: column;
    }
    .wb-inspector {
        width: auto;
        flex: 0 0 auto;
        border-left: 0;
        border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    }
}
</style>
