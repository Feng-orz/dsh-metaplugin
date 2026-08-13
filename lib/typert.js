/* Hand-written TYPERT host-face manifest for dsh-metaplugin. */
import { z } from 'zod'

const str = z.string().readonly()
const bool = z.boolean().readonly()
const strArray = z.array(z.string().readonly()).readonly()
const nullableStr = z.union([z.string(), z.literal(null)]).readonly()

const managedEntrySchema = z.object({
  entryId: str,
  slug: str,
  name: str,
  description: str,
  callName: nullableStr,
  source: str,
  enabled: bool,
  untested: bool,
  permissions: strArray,
  riskNotes: strArray,
  installedAt: nullableStr,
}).readonly()

const draftSchema = z.object({
  draftId: str,
  name: str,
  description: str,
  callName: nullableStr,
  permissions: strArray,
  riskNotes: strArray,
  source: str,
}).readonly()

const localDraftSchema = z.object({
  draftId: str,
  name: str,
  description: str,
  callName: nullableStr,
  permissions: strArray,
  riskNotes: strArray,
  warnings: strArray,
}).readonly()

const distillAnalysisSchema = z.union([
  z.object({
    suitable: z.literal(true),
    draftId: str,
    name: str,
    description: str,
    capability: str,
    inputs: strArray,
    permissions: strArray,
    riskNotes: strArray,
  }).readonly(),
  z.object({ suitable: z.literal(false), reason: str }).readonly(),
]).readonly()

const statusResultSchema = z.object({
  ok: bool,
  managed: z.array(managedEntrySchema).readonly(),
}).readonly()

const installResultSchema = z.object({
  entryId: str,
  slug: str,
}).readonly()

const param = (name, schema) => ({ name, wire: name, source: 'json', codec: { mode: 'strict', typeSymbol: 'dsh-metaplugin/types#Json', schema } })

const invocation = (method, parameters, resultSchema) => ({
  id: `dsh-metaplugin#metaplugin/${method}`,
  service: 'metaplugin',
  namespace: 'metaplugin',
  method,
  invocation: { kind: 'direct' },
  parameters: parameters.map(([name, schema]) => param(name, schema)),
  result: { mode: 'strict', typeSymbol: `dsh-metaplugin/types#${method}Result`, schema: resultSchema },
  sourceLocation: { file: 'lib/index.js', line: 1, column: 1 },
})

export const TYPERT = {
  package: 'dsh-metaplugin',
  face: 'host',
  schemas: [],
  invocations: [
    invocation('status', [], statusResultSchema),
    invocation('distill', [['sessionId', str]], distillAnalysisSchema),
    invocation('generateDistilled', [['draftId', str], ['name', str]], draftSchema),
    invocation('generate', [['requirement', str]], draftSchema),
    invocation('discard', [['draftId', str]], z.object({ discarded: bool }).readonly()),
    invocation('confirm', [['draftId', str], ['name', str]], installResultSchema),
    invocation('addLocal', [['path', str]], localDraftSchema),
    invocation('confirmLocal', [['draftId', str], ['name', str]], installResultSchema),
    invocation('setEnabled', [['entryId', str], ['enabled', bool]], z.object({ entryId: str, enabled: bool }).readonly()),
    invocation('uninstall', [['entryId', str]], z.object({ removed: bool, entryId: str }).readonly()),
    invocation('confirmAvailable', [['entryId', str]], z.object({ entryId: str, untested: bool }).readonly()),
  ],
  model: {
    services: [],
    events: [],
    objects: [],
  },
}
