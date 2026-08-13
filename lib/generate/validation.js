/**
 * Generated plugins are untrusted drafts. The automatic gate proves that a
 * draft can load, register its tool, unload, and restore cleanly in an
 * isolated Harness. It deliberately does not invoke the tool: meaningful
 * task inputs and external state are only available when the user tries it.
 */
export function buildGeneratedPluginValidation({ code, toolName, harnessBin }) {
  return {
    pluginCode: code,
    toolName,
    harnessBin,
    timeoutMs: 90000,
    keepOnFailure: false,
  }
}
