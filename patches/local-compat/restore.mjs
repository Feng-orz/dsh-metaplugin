import { copyFileSync, existsSync, readFileSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const backup = join(here, 'backup', 'client.js.rc6.orig')
const marker = join(here, 'backup', 'applied.json')
if (!existsSync(backup) || !existsSync(marker)) throw new Error('no applied compat patch backup was found')
const { target, originalHash } = JSON.parse(readFileSync(marker, 'utf8'))
const backupHash = createHash('sha256').update(readFileSync(backup)).digest('hex').toUpperCase()
if (backupHash !== originalHash) throw new Error('backup hash mismatch; refusing to overwrite Harness')
copyFileSync(backup, target)
rmSync(marker, { force: true })
console.log(`OK: restored ${target}`)
