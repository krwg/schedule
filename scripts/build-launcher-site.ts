import { cpSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const env = { ...process.env, VITE_LAUNCHER_SITE: '1' }

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit', shell: true })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run('npm', ['run', 'validate:schedule'])
run('npm', ['run', 'prepare:site'])
run('npx', ['vite', 'build'])

const dist = join(root, 'dist-launcher-site')
for (const dest of [join(root, 'launcher', 'site-bundle'), join(root, 'launcher', 'src-tauri', 'site-bundle')]) {
  rmSync(dest, { recursive: true, force: true })
  mkdirSync(dest, { recursive: true })
  cpSync(dist, dest, { recursive: true })
}

console.log('Wrote launcher site bundle')
