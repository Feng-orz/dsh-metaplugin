/**
 * Secret and private-content scanning for generated artifacts. Two layers:
 * generic secret patterns on the artifact itself, and exact containment
 * checks against candidates collected from the source transcript.
 */

const SECRET_PATTERNS = [
  { name: 'OpenAI 风格密钥', pattern: /sk-[A-Za-z0-9_-]{16,}/g },
  { name: 'Google API 密钥', pattern: /AIza[0-9A-Za-z_-]{30,}/g },
  { name: 'GitHub Token', pattern: /gh[pousr]_[0-9A-Za-z]{30,}/g },
  { name: 'Slack Token', pattern: /xox[baprs]-[0-9A-Za-z-]{10,}/g },
  { name: 'AWS 访问密钥', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: '私钥块', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { name: 'Bearer 令牌', pattern: /Bearer\s+[A-Za-z0-9._~+/=-]{20,}/gi },
  { name: 'API Key 字面量', pattern: /api[_-]?key['"\s:=]+['"][A-Za-z0-9_./+-]{12,}['"]/gi },
]

/** Generic secret hits in any text. */
export function findSecrets(text) {
  if (typeof text !== 'string') return []
  const found = []
  for (const { name, pattern } of SECRET_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      found.push({ name, value: match[0] })
    }
  }
  return found
}

/**
 * Candidate private fragments from a source transcript: generic secret hits
 * plus longer quoted strings (paths, ids, tokens) that must not be copied
 * into the artifact.
 */
export function collectTranscriptCandidates(transcript) {
  const candidates = findSecrets(transcript)
  const seen = new Set(candidates.map((hit) => hit.value))
  if (typeof transcript === 'string') {
    for (const match of transcript.matchAll(/['"]([A-Za-z0-9_./+-]{24,})['"]/g)) {
      if (!seen.has(match[1])) {
        seen.add(match[1])
        candidates.push({ name: '会话中的长字符串', value: match[1] })
      }
    }
  }
  return candidates
}

/** Violations found in the assembled artifact. */
export function artifactSecretViolations(artifact, candidates) {
  const violations = []
  for (const hit of findSecrets(artifact)) {
    violations.push(`产物包含疑似${hit.name}`)
  }
  for (const candidate of candidates ?? []) {
    if (artifact.includes(candidate.value)) {
      violations.push(`产物包含了来源会话中出现过的疑似${candidate.name}`)
    }
  }
  return violations
}
