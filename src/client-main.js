window.__ModuleLoader__.load({
  id: 'dsh-metaplugin',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
    let react = require('react')
    let react_jsx_runtime = require('react/jsx-runtime')
    let remoteContribution = require('dsh-metaplugin-remote')
    const jsx = react_jsx_runtime.jsx
    const jsxs = react_jsx_runtime.jsxs

    //#region styles
    const css = `
.dsh-metaplugin-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.32)}
.dsh-metaplugin-native-dialog{border:0;padding:0;margin:0;max-width:none;max-height:none;width:100vw;height:100vh;background:transparent;color:inherit}
.dsh-metaplugin-native-dialog::backdrop{background:transparent}
.dsh-metaplugin-dialog{width:520px;max-width:calc(100vw - 40px);max-height:82vh;overflow:auto;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:12px;box-shadow:var(--dsw-shadow-lv2);padding:20px;display:flex;flex-direction:column;gap:14px;font-size:13px;line-height:1.6}
.dsh-metaplugin-dialog h3{margin:0;font-size:15px;font-weight:600}
.dsh-metaplugin-muted{color:var(--dsw-alias-label-tertiary);font-size:12px}
.dsh-metaplugin-row{display:flex;flex-direction:column;gap:6px}
.dsh-metaplugin-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}
.dsh-metaplugin-input{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);border-radius:8px;padding:8px 12px;font:inherit;font-size:13px;width:100%;box-sizing:border-box}
.dsh-metaplugin-textarea{min-height:96px;resize:vertical}
.dsh-metaplugin-button{appearance:none;font:inherit;cursor:pointer;border:1px solid #0000;border-radius:8px;padding:5px 14px;font-size:13px;line-height:1.5}
.dsh-metaplugin-button-primary{background:var(--dsw-alias-state-business-primary,#2563eb);color:#fff}
.dsh-metaplugin-button-secondary{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);background:transparent}
.dsh-metaplugin-button-danger{color:var(--dsw-alias-state-error-primary,#dc2626)}
.dsh-metaplugin-button:disabled{opacity:.5;cursor:default}
.dsh-metaplugin-options{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.dsh-metaplugin-option{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:10px;padding:14px;cursor:pointer;text-align:left;font:inherit;color:inherit}
.dsh-metaplugin-option:hover{border-color:var(--dsw-alias-label-dimmed)}
.dsh-metaplugin-option strong{display:block;margin-bottom:4px;font-size:13px}
.dsh-metaplugin-badges{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.dsh-metaplugin-badge{white-space:nowrap;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);border-radius:999px;padding:1px 8px;font-size:11px;line-height:17px}
.dsh-metaplugin-badge-untested{background:color-mix(in srgb,var(--dsw-alias-state-warn,#d97706) 18%,transparent);color:var(--dsw-alias-state-warn,#b45309)}
.dsh-metaplugin-card{display:flex;flex-direction:column;gap:8px;text-align:left}
.dsh-metaplugin-card-name{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dsh-metaplugin-card-desc{font-size:12px;color:var(--dsw-alias-label-tertiary)}
.dsh-metaplugin-card-actions{display:flex;gap:8px;flex-wrap:wrap}
.dsh-metaplugin-mini-button{appearance:none;font:inherit;font-size:12px;cursor:pointer;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);background:transparent;border-radius:6px;padding:2px 10px;line-height:18px}
.dsh-metaplugin-mini-button:hover:not(:disabled){color:var(--dsw-alias-label-primary)}
.dsh-metaplugin-mini-button-danger:hover:not(:disabled){color:var(--dsw-alias-state-error-primary,#dc2626);border-color:var(--dsw-alias-state-error-primary,#dc2626)}
.dsh-metaplugin-distill-button{appearance:none;font:inherit;font-size:12px;cursor:pointer;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);background:transparent;border-radius:6px;padding:2px 10px;line-height:18px}
.dsh-metaplugin-distill-button:hover:not(:disabled){color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-dimmed)}
.dsh-metaplugin-add-button{appearance:none;font:inherit;font-size:12px;cursor:pointer;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);background:transparent;border-radius:6px;padding:3px 10px;line-height:18px}
.dsh-metaplugin-add-button:hover:not(:disabled){color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-dimmed)}
.dsh-metaplugin-error{color:var(--dsw-alias-state-error-primary,#dc2626);font-size:12px}
`
    const tagId = 'dsh-metaplugin/client.css'
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css=' + JSON.stringify(tagId) + ']') === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-metaplugin'
      tag.dataset.pluginCss = tagId
      tag.textContent = css
      document.head.appendChild(tag)
    }
    //#endregion

    //#region store
    const listeners = new Set()
    let appState = { view: null, status: null, statusError: null }
    function patchState(patch) {
      appState = { ...appState, ...patch }
      for (const fn of [...listeners]) fn()
    }
    function subscribeState(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    }
    function useAppState() {
      return react.useSyncExternalStore(subscribeState, () => appState)
    }
    //#endregion

    const NS = 'metaplugin'
    const inject = ['slots', 'locale', 'remote']

    const zh = {
      distillButton: '提炼',
      distillTitle: '检测当前对话是否适合提炼为插件',
      addPlugin: '＋ 添加插件',
      dialogTitle: '添加插件',
      generateOption: '一键生成插件',
      generateOptionDesc: '用一段新需求直接生成插件',
      localOption: '添加本地插件',
      localOptionDesc: '选择一个本地插件目录并添加',
      requirementLabel: '描述你想要的插件',
      requirementPlaceholder: '例如：创建一个检查项目中无用图片，并在删除前询问我的插件。',
      localPathLabel: '本地插件目录',
      localPathPlaceholder: '例如 D:\\plugins\\my-plugin',
      browse: '选择目录…',
      cancel: '取消',
      back: '返回',
      generate: '开始生成',
      add: '检查并继续',
      generating: '正在生成与检查插件，请稍候…',
      analyzing: '正在检测当前对话…',
      analyzingHint: '只分析可复用能力，不会直接生成插件。',
      generationHint: '正在生成，并检查能否被 Harness 正常加载。',
      analysisTitle: '提炼建议',
      analysisPurpose: '可以提炼为',
      analysisCapability: '可复用能力',
      analysisInputs: '使用时需要',
      analysisPermissions: '可能使用',
      continueGenerate: '继续生成',
      inspecting: '正在检查本地插件…',
      draftTitle: '创建插件',
      draftNameLabel: '名称',
      draftPurposeLabel: '实际用途',
      draftCallLabel: '调用名称',
      draftPermissionsLabel: '主要权限',
      draftRisksLabel: '风险提示',
      draftWarningsLabel: '说明',
      install: '创建并启用',
      installLocal: '添加并启用',
      installedTitle: '已加入插件列表',
      installedText: '插件已保存、启用，并出现在原生插件列表的“插件列表”页中，重启 Harness 后仍然存在。',
      done: '完成',
      unsuitableTitle: '当前版本暂不支持',
      failedTitle: '未能生成插件',
      ok: '知道了',
      untested: '未测试',
      loading: '加载中…',
      confirmUsable: '确认可用',
      disable: '停用',
      enable: '启用',
      delete: '删除',
      confirmDelete: '再点一次确认删除',
      sourceOfficial: '官方内置',
      sourceGenerated: 'AI 生成',
      sourceDistilled: '对话提炼',
      sourceLocal: '本地添加',
      notManaged: '用户插件',
      refreshError: '插件状态读取失败',
    }
    const en = {
      distillButton: 'Distill',
      distillTitle: 'Check whether this conversation can become a plugin',
      addPlugin: '+ Add plugin',
      dialogTitle: 'Add plugin',
      generateOption: 'Generate with AI',
      generateOptionDesc: 'Design and generate a plugin from a new requirement',
      localOption: 'Add local plugin',
      localOptionDesc: 'Pick a local plugin directory and add it',
      requirementLabel: 'Describe the plugin you want',
      requirementPlaceholder: 'e.g. Create a plugin that finds unused images and asks before deleting.',
      localPathLabel: 'Local plugin directory',
      localPathPlaceholder: 'e.g. D:\\plugins\\my-plugin',
      browse: 'Browse…',
      cancel: 'Cancel',
      back: 'Back',
      generate: 'Generate',
      add: 'Check and continue',
      generating: 'Generating and checking the plugin…',
      analyzing: 'Checking this conversation…',
      analyzingHint: 'Only reusable behavior is analyzed. No plugin is generated yet.',
      generationHint: 'Generating and checking that Harness can load the plugin.',
      analysisTitle: 'Distillation suggestion',
      analysisPurpose: 'Can become',
      analysisCapability: 'Reusable capability',
      analysisInputs: 'Needs at runtime',
      analysisPermissions: 'May use',
      continueGenerate: 'Continue to generate',
      inspecting: 'Checking the local plugin…',
      draftTitle: 'Create plugin',
      draftNameLabel: 'Name',
      draftPurposeLabel: 'Purpose',
      draftCallLabel: 'Call name',
      draftPermissionsLabel: 'Permissions',
      draftRisksLabel: 'Risks',
      draftWarningsLabel: 'Notes',
      install: 'Create and enable',
      installLocal: 'Add and enable',
      installedTitle: 'Added to the plugin list',
      installedText: 'The plugin is saved, enabled, and listed in the native plugin list. It survives a Harness restart.',
      done: 'Done',
      unsuitableTitle: 'Not supported in this version',
      failedTitle: 'Could not generate a plugin',
      ok: 'OK',
      untested: 'Untested',
      loading: 'Loading…',
      confirmUsable: 'Confirm usable',
      disable: 'Disable',
      enable: 'Enable',
      delete: 'Delete',
      confirmDelete: 'Click again to delete',
      sourceOfficial: 'Official',
      sourceGenerated: 'AI generated',
      sourceDistilled: 'Distilled',
      sourceLocal: 'Local',
      notManaged: 'User plugin',
      refreshError: 'Could not read plugin state',
    }

    const SOURCE_LABEL_KEYS = {
      'ai-generated': 'sourceGenerated',
      'ai-distilled': 'sourceDistilled',
      local: 'sourceLocal',
    }

    // Remote face: { ok, value } or { ok: false, error: { message } }.
    async function callRemote(remote, method, args) {
      const calls = {
        status: () => remote.status(),
        distill: () => remote.distill(args.sessionId),
        generateDistilled: () => remote.generateDistilled(args.draftId, args.name),
        generate: () => remote.generate(args.requirement),
        discard: () => remote.discard(args.draftId),
        confirm: () => remote.confirm(args.draftId, args.name),
        addLocal: () => remote.addLocal(args.path),
        confirmLocal: () => remote.confirmLocal(args.draftId, args.name),
        setEnabled: () => remote.setEnabled(args.entryId, args.enabled),
        uninstall: () => remote.uninstall(args.entryId),
        confirmAvailable: () => remote.confirmAvailable(args.entryId),
      }
      if (calls[method] === undefined) throw new Error(`unknown Metaplugin remote method: ${method}`)
      const result = await calls[method]()
      if (!result.ok) {
        throw new Error(result.error?.message ?? `remote ${method} failed`)
      }
      return result.value
    }

    async function apply(ctx) {
      const slots = ctx.get('slots')
      if (slots === undefined) return
      const disposeRemote = await remoteContribution.mount(ctx)
      const remote = ctx.get('remote.metaplugin')
      if (remote === undefined) {
        await disposeRemote()
        throw new Error('Metaplugin remote contribution did not mount')
      }

      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-metaplugin: dictionaries')
      const t = ctx.locale.bind(NS)

      const reportError = (error) => {
        const message = error instanceof Error ? error.message : String(error)
        patchState({ statusError: message })
      }

      // ---- managed plugin state ----
      const cardDisposers = new Map()
      let statusLoaded = false

      async function refreshStatus() {
        try {
          const value = await callRemote(remote, 'status')
          patchState({ status: value, statusError: null })
          syncCards(value)
        } catch (error) {
          reportError(error)
          if (!statusLoaded) syncCards({ managed: [] })
        } finally {
          statusLoaded = true
        }
      }

      /** 轮询直到 Loader 实际状态满足断言（UI 不只看 manifest 宣布成功）。 */
      async function waitForLoader(predicate, timeoutMs = 15000) {
        const deadline = Date.now() + timeoutMs
        for (;;) {
          const value = await callRemote(remote, 'status')
          patchState({ status: value, statusError: null })
          syncCards(value)
          const target = predicate(value.managed ?? [])
          if (target !== undefined) return target
          if (Date.now() >= deadline) throw new Error('Loader 状态未在预期时间内更新')
          await new Promise((resolve) => setTimeout(resolve, 400))
        }
      }

      function syncCards(statusValue) {
        if (slots.spec('settings.plugin.inventory.card') === undefined) return
        const managed = statusValue?.managed ?? []
        const wanted = new Map(managed.map((entry) => [entry.entryId, entry]))
        for (const [entryId, dispose] of [...cardDisposers]) {
          if (!wanted.has(entryId)) {
            dispose()
            cardDisposers.delete(entryId)
          }
        }
        for (const [entryId, entry] of wanted) {
          if (cardDisposers.has(entryId)) continue
          const dispose = slots.register(
            {
              name: 'settings.plugin.inventory.card',
              key: entryId,
              locale: NS,
            },
            (props) => CardExtension(props, entry, ctx),
          )
          cardDisposers.set(entryId, dispose)
        }
      }

      ctx.effect(() => {
        slots.inject('settings.plugin.inventory.card', () => {
          refreshStatus().catch(reportError)
          return () => {
            for (const dispose of cardDisposers.values()) dispose()
            cardDisposers.clear()
          }
        })
      }, 'dsh-metaplugin: card slot')

      // ---- dialog flow ----
      function openView(view) {
        patchState({ view })
      }
      function closeView() {
        patchState({ view: null })
      }

      async function runDistill(sessionId) {
        openView({ kind: 'busy', mode: 'distill', label: t('analyzing'), detail: t('analyzingHint') })
        try {
          const analysis = await callRemote(remote, 'distill', { sessionId })
          if (analysis.suitable !== true) {
            openView({ kind: 'result', title: t('unsuitableTitle'), message: analysis.reason })
            return
          }
          openView({ kind: 'analysis', analysis })
        } catch (error) {
          openView({ kind: 'failed', message: error instanceof Error ? error.message : String(error) })
        }
      }

      async function runGenerateDistilled(analysis, name) {
        openView({ kind: 'busy', mode: 'distill-generate', label: t('generating'), detail: t('generationHint') })
        try {
          const draft = await callRemote(remote, 'generateDistilled', { draftId: analysis.draftId, name })
          openView({ kind: 'draft', draft })
        } catch (error) {
          openView({ kind: 'failed', message: error instanceof Error ? error.message : String(error) })
        }
      }

      async function runGenerate(requirement) {
        openView({ kind: 'busy', label: t('generating') })
        try {
          const draft = await callRemote(remote, 'generate', { requirement })
          openView({ kind: 'draft', draft })
        } catch (error) {
          openView({ kind: 'failed', message: error instanceof Error ? error.message : String(error) })
        }
      }

      async function runAddLocal(path) {
        openView({ kind: 'busy', label: t('inspecting') })
        try {
          const draft = await callRemote(remote, 'addLocal', { path })
          openView({ kind: 'draft', draft })
        } catch (error) {
          openView({ kind: 'failed', message: error instanceof Error ? error.message : String(error) })
        }
      }

      async function runConfirm(draft, name) {
        openView({ kind: 'busy', label: t('generating') })
        try {
          const method = draft.warnings !== undefined ? 'confirmLocal' : 'confirm'
          const result = await callRemote(remote, method, { draftId: draft.draftId, name })
          // 等待 Loader 实际挂载后再宣布成功
          await waitForLoader((managed) => managed.find((entry) => entry.entryId === result.entryId && entry.loader?.present === true))
          await refreshStatus()
          openView({ kind: 'installed' })
        } catch (error) {
          openView({ kind: 'failed', message: error instanceof Error ? error.message : String(error) })
        }
      }

      async function runCardAction(action, args, verify) {
        try {
          await callRemote(remote, action, args)
          if (verify !== undefined) {
            await waitForLoader(verify)
          } else {
            await refreshStatus()
          }
        } catch (error) {
          reportError(error)
        }
      }

      // ---- components ----
      function DistillButton(props) {
        const { view } = useAppState()
        const busy = view !== null && view.kind === 'busy' && view.mode === 'distill'
        return jsx('button', {
          type: 'button',
          className: 'dsh-metaplugin-distill-button',
          title: t('distillTitle'),
          disabled: busy || props.sessionId === undefined,
          onClick: () => runDistill(props.sessionId),
          children: t('distillButton'),
        })
      }

      function AddButton() {
        const { view } = useAppState()
        const open = view !== null
        return jsx('button', {
          type: 'button',
          className: 'dsh-metaplugin-add-button',
          disabled: open,
          onClick: () => openView({ kind: 'menu' }),
          children: t('addPlugin'),
        })
      }

      function Overlay() {
        const { view } = useAppState()
        const dialogRef = react.useRef(null)
        const open = view !== null
        react.useEffect(() => {
          const dialog = dialogRef.current
          if (!open || dialog === null) return
          if (!dialog.open) dialog.showModal()
          return () => { if (dialog.open) dialog.close() }
        }, [open])
        if (!open) return null
        let inner = null
        if (view.kind === 'menu') inner = jsx(MenuDialog, {})
        else if (view.kind === 'generate') inner = jsx(GenerateDialog, {})
        else if (view.kind === 'local') inner = jsx(LocalDialog, {})
        else if (view.kind === 'busy') inner = jsx(BusyDialog, { label: view.label, detail: view.detail })
        else if (view.kind === 'analysis') inner = jsx(AnalysisDialog, { analysis: view.analysis })
        else if (view.kind === 'draft') inner = jsx(DraftDialog, { draft: view.draft })
        else if (view.kind === 'installed') inner = jsx(ResultDialog, { title: t('installedTitle'), message: t('installedText') })
        else if (view.kind === 'result') inner = jsx(ResultDialog, { title: view.title, message: view.message })
        else if (view.kind === 'failed') inner = jsx(ResultDialog, { title: t('failedTitle'), message: view.message })
        return jsx('dialog', {
          ref: dialogRef,
          className: 'dsh-metaplugin-native-dialog',
          onCancel: (event) => { event.preventDefault(); closeView() },
          children: jsx('div', { className: 'dsh-metaplugin-overlay', children: inner }),
        })
      }

      function MenuDialog() {
        return jsxs('div', {
          className: 'dsh-metaplugin-dialog',
          children: [
            jsx('h3', { children: t('dialogTitle') }),
            jsxs('div', {
              className: 'dsh-metaplugin-options',
              children: [
                jsxs('button', {
                  type: 'button',
                  className: 'dsh-metaplugin-option',
                  onClick: () => openView({ kind: 'generate' }),
                  children: [
                    jsx('strong', { children: t('generateOption') }),
                    jsx('span', { className: 'dsh-metaplugin-muted', children: t('generateOptionDesc') }),
                  ],
                }),
                jsxs('button', {
                  type: 'button',
                  className: 'dsh-metaplugin-option',
                  onClick: () => openView({ kind: 'local' }),
                  children: [
                    jsx('strong', { children: t('localOption') }),
                    jsx('span', { className: 'dsh-metaplugin-muted', children: t('localOptionDesc') }),
                  ],
                }),
              ],
            }),
            jsxs('div', {
              className: 'dsh-metaplugin-actions',
              children: [jsx('button', {
                type: 'button',
                className: 'dsh-metaplugin-button dsh-metaplugin-button-secondary',
                onClick: closeView,
                children: t('cancel'),
              })],
            }),
          ],
        })
      }

      function GenerateDialog() {
        const [text, setText] = react.useState('')
        const busy = useAppState().view?.kind === 'busy'
        return jsxs('div', {
          className: 'dsh-metaplugin-dialog',
          children: [
            jsx('h3', { children: t('generateOption') }),
            jsxs('label', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('requirementLabel') }),
                jsx('textarea', {
                  className: 'dsh-metaplugin-input dsh-metaplugin-textarea',
                  placeholder: t('requirementPlaceholder'),
                  value: text,
                  disabled: busy,
                  onChange: (event) => setText(event.currentTarget.value),
                }),
              ],
            }),
            jsxs('div', {
              className: 'dsh-metaplugin-actions',
              children: [
                jsx('button', {
                  type: 'button',
                  className: 'dsh-metaplugin-button dsh-metaplugin-button-secondary',
                  disabled: busy,
                  onClick: () => openView({ kind: 'menu' }),
                  children: t('back'),
                }),
                jsx('button', {
                  type: 'button',
                  className: 'dsh-metaplugin-button dsh-metaplugin-button-primary',
                  disabled: busy || text.trim() === '',
                  onClick: () => runGenerate(text.trim()),
                  children: t('generate'),
                }),
              ],
            }),
          ],
        })
      }

      function LocalDialog() {
        const [path, setPath] = react.useState('')
        const busy = useAppState().view?.kind === 'busy'
        const browse = async () => {
          try {
            const connection = ctx.get('connection')
            const api = connection?.api
            if (api?.host?.pickDirectory === undefined) throw new Error('目录选择不可用')
            const response = await api.host.pickDirectory({}, undefined)
            if (response?.value?.path) setPath(response.value.path)
          } catch {
            // 手动输入仍然可用
          }
        }
        return jsxs('div', {
          className: 'dsh-metaplugin-dialog',
          children: [
            jsx('h3', { children: t('localOption') }),
            jsxs('label', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('localPathLabel') }),
                jsxs('div', {
                  style: { display: 'flex', gap: 8 },
                  children: [
                    jsx('input', {
                      className: 'dsh-metaplugin-input',
                      placeholder: t('localPathPlaceholder'),
                      value: path,
                      disabled: busy,
                      onChange: (event) => setPath(event.currentTarget.value),
                    }),
                    jsx('button', {
                      type: 'button',
                      className: 'dsh-metaplugin-button dsh-metaplugin-button-secondary',
                      disabled: busy,
                      onClick: () => void browse(),
                      children: t('browse'),
                    }),
                  ],
                }),
              ],
            }),
            jsxs('div', {
              className: 'dsh-metaplugin-actions',
              children: [
                jsx('button', {
                  type: 'button',
                  className: 'dsh-metaplugin-button dsh-metaplugin-button-secondary',
                  disabled: busy,
                  onClick: () => openView({ kind: 'menu' }),
                  children: t('back'),
                }),
                jsx('button', {
                  type: 'button',
                  className: 'dsh-metaplugin-button dsh-metaplugin-button-primary',
                  disabled: busy || path.trim() === '',
                  onClick: () => runAddLocal(path.trim()),
                  children: t('add'),
                }),
              ],
            }),
          ],
        })
      }

      function BusyDialog({ label, detail }) {
        return jsxs('div', {
          className: 'dsh-metaplugin-dialog',
          children: [
            jsx('h3', { children: label }),
            jsx('p', { className: 'dsh-metaplugin-muted', children: detail ?? label }),
          ],
        })
      }

      function AnalysisDialog({ analysis }) {
        const [name, setName] = react.useState(analysis.name)
        const cancel = () => {
          void callRemote(remote, 'discard', { draftId: analysis.draftId }).catch(() => {})
          closeView()
        }
        return jsxs('div', {
          className: 'dsh-metaplugin-dialog',
          children: [
            jsx('h3', { children: t('analysisTitle') }),
            jsxs('label', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('analysisPurpose') }),
                jsx('input', {
                  className: 'dsh-metaplugin-input',
                  value: name,
                  onChange: (event) => setName(event.currentTarget.value),
                }),
              ],
            }),
            jsxs('div', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('analysisCapability') }),
                jsx('p', { style: { margin: 0 }, children: analysis.capability }),
              ],
            }),
            analysis.inputs?.length > 0 ? jsxs('div', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('analysisInputs') }),
                jsx('div', { className: 'dsh-metaplugin-badges', children: analysis.inputs.map((item) => jsx('span', { className: 'dsh-metaplugin-badge', children: item }, item)) }),
              ],
            }) : null,
            analysis.permissions?.length > 0 ? jsxs('div', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('analysisPermissions') }),
                jsx('p', { className: 'dsh-metaplugin-muted', style: { margin: 0 }, children: analysis.permissions.join('、') }),
              ],
            }) : null,
            jsxs('div', {
              className: 'dsh-metaplugin-actions',
              children: [
                jsx('button', { type: 'button', className: 'dsh-metaplugin-button dsh-metaplugin-button-secondary', onClick: cancel, children: t('cancel') }),
                jsx('button', {
                  type: 'button',
                  className: 'dsh-metaplugin-button dsh-metaplugin-button-primary',
                  disabled: name.trim() === '',
                  onClick: () => runGenerateDistilled(analysis, name.trim()),
                  children: t('continueGenerate'),
                }),
              ],
            }),
          ],
        })
      }

      function DraftDialog({ draft }) {
        const [name, setName] = react.useState(draft.name)
        const isLocal = Array.isArray(draft.warnings)
        return jsxs('div', {
          className: 'dsh-metaplugin-dialog',
          children: [
            jsx('h3', { children: t('draftTitle') }),
            jsxs('label', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('draftNameLabel') }),
                jsx('input', {
                  className: 'dsh-metaplugin-input',
                  value: name,
                  onChange: (event) => setName(event.currentTarget.value),
                }),
              ],
            }),
            jsxs('div', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('draftPurposeLabel') }),
                jsx('p', { style: { margin: 0 }, children: draft.description }),
              ],
            }),
            draft.callName ? jsxs('div', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('draftCallLabel') }),
                jsx('code', { style: { margin: 0 }, children: draft.callName }),
              ],
            }) : null,
            draft.permissions?.length > 0 ? jsxs('div', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('draftPermissionsLabel') }),
                jsx('p', { style: { margin: 0 }, children: draft.permissions.join('、') }),
              ],
            }) : null,
            draft.riskNotes?.length > 0 ? jsxs('div', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('draftRisksLabel') }),
                jsx('p', { style: { margin: 0 }, children: draft.riskNotes.join('；') }),
              ],
            }) : null,
            isLocal ? jsxs('div', {
              className: 'dsh-metaplugin-row',
              children: [
                jsx('span', { children: t('draftWarningsLabel') }),
                jsx('p', { style: { margin: 0 }, children: draft.warnings.join('；') }),
              ],
            }) : null,
            jsxs('div', {
              className: 'dsh-metaplugin-actions',
              children: [
                jsx('button', {
                  type: 'button',
                  className: 'dsh-metaplugin-button dsh-metaplugin-button-secondary',
                  onClick: () => closeView(),
                  children: t('cancel'),
                }),
                jsx('button', {
                  type: 'button',
                  className: 'dsh-metaplugin-button dsh-metaplugin-button-primary',
                  disabled: name.trim() === '',
                  onClick: () => runConfirm(draft, name.trim()),
                  children: isLocal ? t('installLocal') : t('install'),
                }),
              ],
            }),
          ],
        })
      }

      function ResultDialog({ title, message }) {
        return jsxs('div', {
          className: 'dsh-metaplugin-dialog',
          children: [
            jsx('h3', { children: title }),
            jsx('p', { style: { margin: 0 }, children: message }),
            jsxs('div', {
              className: 'dsh-metaplugin-actions',
              children: [jsx('button', {
                type: 'button',
                className: 'dsh-metaplugin-button dsh-metaplugin-button-primary',
                onClick: closeView,
                children: t('done'),
              })],
            }),
          ],
        })
      }

      function CardExtension(props, entry, ctxRef) {
        const { status } = useAppState()
        const meta = (status?.managed ?? []).find((item) => item.entryId === entry.entryId)
        const [confirmingDelete, setConfirmingDelete] = react.useState(false)
        if (meta === undefined) {
          // 未识别为 Metaplugin 管理的插件时不渲染任何内容
          if (props.entry && typeof props.entry.entryId === 'string') return null
          return null
        }
        const sourceKey = SOURCE_LABEL_KEYS[meta.source]
        // 启用/停用与存在状态以 Loader 实际状态为准
        const loaderEnabled = meta.loader !== null && meta.loader !== undefined ? meta.loader.enabled : meta.enabled
        const loaderPresent = meta.loader === null || meta.loader === undefined || meta.loader.present === true
        const buttons = []
        if (meta.untested) {
          buttons.push(jsx('button', {
            type: 'button',
            className: 'dsh-metaplugin-mini-button',
            onClick: () => runCardAction('confirmAvailable', { entryId: meta.entryId }, (managed) => managed.find((entry) => entry.entryId === meta.entryId && entry.untested === false)),
            children: t('confirmUsable'),
          }))
        }
        buttons.push(jsx('button', {
          type: 'button',
          className: 'dsh-metaplugin-mini-button',
          onClick: () => runCardAction('setEnabled', { entryId: meta.entryId, enabled: loaderEnabled === false }, (managed) => managed.find((entry) => entry.entryId === meta.entryId && entry.loader?.enabled === (loaderEnabled === false))),
          children: loaderEnabled ? t('disable') : t('enable'),
        }))
        const deleting = confirmingDelete
        buttons.push(jsx('button', {
          type: 'button',
          className: 'dsh-metaplugin-mini-button dsh-metaplugin-mini-button-danger',
          onClick: () => {
            if (!deleting) {
              setConfirmingDelete(true)
              setTimeout(() => setConfirmingDelete(false), 4000)
              return
            }
            setConfirmingDelete(false)
            void runCardAction('uninstall', { entryId: meta.entryId }, (managed) => managed.find((entry) => entry.entryId === meta.entryId) === undefined)
          },
          children: deleting ? t('confirmDelete') : t('delete'),
        }))
        return jsxs('div', {
          className: 'dsh-metaplugin-card',
          children: [
            jsx('span', { className: 'dsh-metaplugin-card-name', children: meta.name }),
            jsx('span', { className: 'dsh-metaplugin-card-desc', children: meta.description }),
            jsxs('span', {
              className: 'dsh-metaplugin-badges',
              children: [
                jsx('span', {
                  className: 'dsh-metaplugin-badge',
                  children: sourceKey ? t(sourceKey) : t('notManaged'),
                }),
                loaderPresent ? null : jsx('span', {
                  className: 'dsh-metaplugin-badge',
                  children: t('loading'),
                }),
                loaderEnabled ? null : jsx('span', {
                  className: 'dsh-metaplugin-badge',
                  children: t('disable'),
                }),
                meta.untested ? jsx('span', {
                  className: 'dsh-metaplugin-badge dsh-metaplugin-badge-untested',
                  children: t('untested'),
                }) : null,
              ],
            }),
            jsx('div', { className: 'dsh-metaplugin-card-actions', children: buttons }),
          ],
        })
      }

      // ---- slot registrations ----
      slots.inject('conversation.session.header.actions', () => slots.register({
        name: 'conversation.session.header.actions',
        id: 'metaplugin-distill',
        order: 100,
        label: () => t('distillTitle'),
        locale: NS,
      }, DistillButton))

      slots.inject('shell.overlay', () => slots.register({
        name: 'shell.overlay',
        id: 'metaplugin-overlay',
        order: 100,
        label: () => 'Metaplugin',
      }, Overlay))

      slots.inject('settings.plugin.inventory.actions', () => slots.register({
        name: 'settings.plugin.inventory.actions',
        id: 'metaplugin-add',
        order: 10,
        label: () => t('addPlugin'),
        locale: NS,
      }, AddButton))

      ctx.effect(() => {
        refreshStatus().catch(reportError)
      }, 'dsh-metaplugin: initial status')
      return disposeRemote
    }

    exports.NS = NS
    exports.apply = apply
    exports.inject = inject
    return module.exports
  }
})
