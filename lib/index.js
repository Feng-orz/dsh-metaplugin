import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'

import { distill as distillPipeline, generate as generatePipeline } from './generate/pipeline.js'
import { inspectLocalPlugin } from './local.js'
import { NativePluginManager } from './native-manager.js'

let draftCounter = 0
const REMOTE_METHODS = [
  'status', 'distill', 'generate', 'discard', 'confirm', 'addLocal',
  'confirmLocal', 'setEnabled', 'uninstall', 'confirmAvailable',
]

export function registerRemoteMethods(instance) {
  const prototype = Object.getPrototypeOf(instance)
  for (const method of REMOTE_METHODS) {
    Remote(method)(prototype[method], {
      kind: 'method',
      name: method,
      private: false,
      static: false,
      addInitializer(initializer) { initializer.call(instance) },
    })
  }
}

export function activeProfileName(argv = process.argv.slice(2)) {
  const explicit = argv.indexOf('--profile')
  if (explicit >= 0 && typeof argv[explicit + 1] === 'string' && argv[explicit + 1] !== '') {
    return argv[explicit + 1]
  }
  if (argv[0] === 'web') return 'web'
  return 'web'
}

export function activeProfileDir(argv = process.argv.slice(2), env = process.env) {
  const dshHome = resolve(env.DSH_HOME || join(homedir(), '.dsh'))
  return join(dshHome, 'profiles', activeProfileName(argv))
}

export class MetapluginRemote extends TypertRemoteService {
  static inject = ['typert', 'loader']

  constructor(ctx) {
    super(ctx, 'metaplugin')
    this.drafts = new Map()
    registerRemoteMethods(this)
    this.manager = new NativePluginManager({
      profileDir: activeProfileDir(),
      harnessBin: process.argv[1],
      loader: ctx.get('loader'),
    })
  }

  async status() {
    return this.manager.status()
  }

  async distill(sessionId) {
    if (typeof sessionId !== 'string' || sessionId === '') throw new Error('缺少会话 ID')
    return this.rememberDraft(await distillPipeline(this.ctx, sessionId, undefined), 'ai-distilled')
  }

  async generate(requirement) {
    if (typeof requirement !== 'string' || requirement.trim() === '') throw new Error('请先输入需求描述')
    return this.rememberDraft(await generatePipeline(this.ctx, requirement.trim(), undefined), 'ai-generated')
  }

  rememberDraft(draft, source) {
    draftCounter += 1
    const draftId = `draft-${draftCounter}`
    const record = { ...draft, source }
    this.drafts.set(draftId, record)
    const { code, ...publicDraft } = record
    return { draftId, ...publicDraft }
  }

  takeDraft(draftId) {
    const draft = this.drafts.get(draftId)
    if (draft === undefined) throw new Error('草稿已失效，请重新生成')
    return draft
  }

  async discard(draftId) {
    this.drafts.delete(draftId)
    return { discarded: true }
  }

  async confirm(draftId, name) {
    const draft = this.takeDraft(draftId)
    const result = await this.manager.installGenerated(draft, name)
    this.drafts.delete(draftId)
    return result
  }

  async addLocal(path) {
    if (typeof path !== 'string' || path.trim() === '') throw new Error('请选择插件目录')
    const inspection = await inspectLocalPlugin(this.ctx, path, process.argv[1])
    draftCounter += 1
    const draftId = `draft-${draftCounter}`
    const record = { kind: 'local', ...inspection }
    this.drafts.set(draftId, record)
    const { originPath, packageName, ...publicDraft } = record
    return { draftId, ...publicDraft }
  }

  async confirmLocal(draftId, name) {
    const draft = this.takeDraft(draftId)
    if (draft.kind !== 'local') throw new Error('该草稿不是本地插件')
    const result = await this.manager.installLocal(draft, name)
    this.drafts.delete(draftId)
    return result
  }

  async setEnabled(entryId, enabled) {
    return this.manager.setEnabled(entryId, enabled)
  }

  async uninstall(entryId) {
    return this.manager.remove(entryId)
  }

  async confirmAvailable(entryId) {
    return this.manager.confirmAvailable(entryId)
  }
}

export default MetapluginRemote
