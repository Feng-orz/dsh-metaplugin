// Local compat patch for the rc.6 native plugin list bundle.
// Adds two extension slots (header actions + per-card keyed extension) to the
// INSTALLED compiled bundle. Hash-checked, backed up, syntax-checked.
// Apply: node patches/local-compat/apply.mjs   Restore: patches/local-compat/restore.ps1
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync, rmSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'

const harnessRoot = process.argv[2] || process.env.DSH_HARNESS_ROOT
if (!harnessRoot) {
  throw new Error('usage: node patches/local-compat/apply.mjs <Harness launcher directory>')
}
const rootOrFile = resolve(harnessRoot)
const TARGET = rootOrFile.endsWith('client.js')
  ? rootOrFile
  : join(rootOrFile, 'node_modules', '@deepseek-ai', 'dsh-client-ui-settings-plugin-inventory', 'lib', 'client.js')
const EXPECTED_HASH = 'E5E5DB1FDBB096B77B91C6485D7D160EF7F47E47D623387E754C28C2E2B38B0A'
const HERE = dirname(fileURLToPath(import.meta.url))
const BACKUP = join(HERE, 'backup', 'client.js.rc6.orig')
const MARKER = join(HERE, 'backup', 'applied.json')

const hash = createHash('sha256').update(readFileSync(TARGET)).digest('hex').toUpperCase()
if (hash !== EXPECTED_HASH) {
  throw new Error(`target hash mismatch (actual ${hash}); this patch targets the untouched rc.6 bundle only`)
}
if (existsSync(MARKER)) {
  throw new Error('patch already applied; run restore.ps1 first to re-apply')
}

let content = readFileSync(TARGET, 'utf8')

function replaceOnce(name, from, to) {
  const first = content.indexOf(from)
  if (first === -1) throw new Error(`anchor not found: ${name}`)
  if (content.indexOf(from, first + from.length) !== -1) throw new Error(`anchor not unique: ${name}`)
  content = content.slice(0, first) + to + content.slice(first + from.length)
}

// 1) tab component gains renderSlot + onCardsChanged
replaceOnce(
  'component-props',
  'function PluginInventorySettingsTab({ list, t }) {',
  'function PluginInventorySettingsTab({ list, t, renderSlot, onCardsChanged }) {',
)

// 2) re-read the inventory when the card slot ledger changes
replaceOnce(
  'reload-subscription',
  '}, [list, request]);',
  `}, [list, request]);
		(0, react.useEffect)(() => {
			if (typeof onCardsChanged !== "function") return;
			return onCardsChanged(() => {
				setState({ status: "loading" });
				setRequest((value) => value + 1);
			});
		}, [onCardsChanged]);`,
)

// 3) header actions slot inside the catalog heading row
{
  const anchor = '"data-plugin-count": filteredEntries.length,'
  const at = content.indexOf(anchor)
  if (at === -1) throw new Error('anchor not found: header-actions')
  const closeAt = content.indexOf('})]', at + anchor.length)
  if (closeAt === -1) throw new Error('anchor not found: header-actions (close)')
  const actions = `}), typeof renderSlot === "function" ? (0, react_jsx_runtime.jsx)("div", {
							style: { marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 },
							children: renderSlot("settings.plugin.inventory.actions", {})
						}) : null]`
  content = content.slice(0, closeAt) + actions + content.slice(closeAt + 3)
}

// 4) per-card keyed extension slot
replaceOnce(
  'card-extension',
  '}), open ? (0, react_jsx_runtime.jsxs)("div", {',
  `}), typeof renderSlot === "function" ? (0, react_jsx_runtime.jsx)("div", {
											style: { padding: "0 16px 12px", display: "flex", flexDirection: "column", gap: 8 },
											children: renderSlot("settings.plugin.inventory.card", { entry }, { entryKey: entry.entryId })
										}) : null, open ? (0, react_jsx_runtime.jsxs)("div", {`,
)

// 5) inject face carries the card-slot change subscription
replaceOnce(
  'injected-face',
  'const injected = () => ({ list });',
  'const injected = () => ({ list, onCardsChanged: (fn) => ctx.slots.subscribe("settings.plugin.inventory.card", fn) });',
)

// 6) register call declares the two child slots
replaceOnce(
  'slot-declaration',
  'inject: injected',
  `inject: injected,
			children: { "settings.plugin.inventory.actions": {
				kind: "list",
				scope: "root"
			}, "settings.plugin.inventory.card": {
				kind: "keyed",
				scope: "root"
			} }`,
)

// syntax check before touching the target
const checkFile = join(tmpdir(), 'dsh-metaplugin-inventory-patch-check.js')
writeFileSync(checkFile, content, 'utf8')
const check = spawnSync(process.execPath, ['--check', checkFile], { stdio: 'ignore' })
rmSync(checkFile, { force: true })
if (check.status !== 0) throw new Error('patched file failed the syntax check; target untouched')

mkdirSync(dirname(BACKUP), { recursive: true })
copyFileSync(TARGET, BACKUP)
writeFileSync(TARGET, content, 'utf8')
writeFileSync(MARKER, JSON.stringify({ target: TARGET, originalHash: EXPECTED_HASH }, null, 2) + '\n', 'utf8')
console.log('OK: compat patch applied. Refresh the browser to take effect.')
console.log(`Backup: ${BACKUP}`)
console.log('Restore: node patches/local-compat/restore.mjs')
