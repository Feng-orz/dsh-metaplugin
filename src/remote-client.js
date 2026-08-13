import { z } from 'zod'

const param = (name, schema) => ({
  name,
  wire: name,
  source: 'json',
  codec: { mode: 'strict', typeSymbol: 'dsh-metaplugin/types#Json', schema },
})

const descriptor = (method, parameters) => ({
  id: `dsh-metaplugin#metaplugin/${method}`,
  service: 'metaplugin',
  namespace: 'metaplugin',
  method,
  invocation: { kind: 'direct' },
  parameters: parameters.map(([name, schema]) => param(name, schema)),
  result: { mode: 'strict', typeSymbol: `dsh-metaplugin/types#${method}Result`, schema: z.unknown() },
  sourceLocation: { file: 'lib/index.js', line: 1, column: 1 },
})

const TYPERT_REMOTE = {
  package: 'dsh-metaplugin',
  descriptors: [
    descriptor('status', []),
    descriptor('distill', [['sessionId', z.string()]]),
    descriptor('generateDistilled', [['draftId', z.string()], ['name', z.string()]]),
    descriptor('generate', [['requirement', z.string()]]),
    descriptor('discard', [['draftId', z.string()]]),
    descriptor('confirm', [['draftId', z.string()], ['name', z.string()]]),
    descriptor('addLocal', [['path', z.string()]]),
    descriptor('confirmLocal', [['draftId', z.string()], ['name', z.string()]]),
    descriptor('setEnabled', [['entryId', z.string()], ['enabled', z.boolean()]]),
    descriptor('uninstall', [['entryId', z.string()]]),
    descriptor('confirmAvailable', [['entryId', z.string()]]),
  ],
}

window.__ModuleLoader__.load({
  id: 'dsh-metaplugin-remote',
  factory: () => ({
    mount(ctx) {
      return ctx.remote.$mount(TYPERT_REMOTE)
    },
  }),
})
