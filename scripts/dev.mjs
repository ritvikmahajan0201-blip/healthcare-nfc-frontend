// Starts the mock API (port 3001) and the web app (port 3000) together: `npm start`.
// Demo defaults: sign-ups are approved instantly and a demo admin account exists.
// Any of these can be overridden by setting the variable before running.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const env = {
  DEMO_AUTO_APPROVE: 'true',
  ADMIN_EMAIL: 'admin@demo.local',
  ADMIN_PASSWORD: 'DemoAdmin#2026',
  ...process.env,
}

const procs = [
  spawn(process.execPath, ['server.js'], { cwd: path.join(root, 'mock-api'), env, stdio: 'inherit' }),
  spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')], { cwd: root, env, stdio: 'inherit' }),
]
const stop = (code = 0) => { for (const p of procs) p.kill(); process.exit(code) }
for (const p of procs) p.on('exit', (code) => stop(code ?? 0))
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
