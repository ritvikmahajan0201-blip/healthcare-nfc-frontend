// Starts the mock API (port 3001) and the web app (port 3000) together: `npm start`.
// Demo defaults: sign-ups are approved instantly and a demo admin account exists.
// Any of these can be overridden by setting the variable before running.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import os from 'node:os'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
// Reads .env (if present) so the Google client ID is set in one place for app and API
const dotenv = {}
const envFile = path.join(root, '.env')
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m) dotenv[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

const env = {
  DEMO_AUTO_APPROVE: 'true',
  ADMIN_EMAIL: 'admin@demo.local',
  ADMIN_PASSWORD: 'DemoAdmin#2026',
  GOOGLE_CLIENT_ID: dotenv.VITE_GOOGLE_CLIENT_ID || '',
  ...process.env,
}

// LAN mode (`npm run start:lan`): serve on this computer's network address so phones on the same Wi-Fi can open it
if (process.argv.includes('--lan') && !env.LAN_HOST) {
  // First Wi-Fi / Ethernet IPv4 address of this computer
  const nets = Object.values(os.networkInterfaces()).flat()
  env.LAN_HOST = nets.find((n) => n && n.family === 'IPv4' && !n.internal)?.address || ''
  if (!env.LAN_HOST) console.warn('No network address found; serving on localhost only')
}
const lanHost = env.LAN_HOST
if (lanHost) {
  const appPort = env.APP_PORT || '3003'
  const apiPort = env.PORT || '3001'
  env.APP_PORT = appPort
  // Empty overrides the .env value: the app then calls the API on the host it was opened from
  env.VITE_API_URL = ''
  env.VITE_API_PORT = apiPort
  env.CORS_ORIGINS = [env.CORS_ORIGINS || 'http://localhost:3000', `http://localhost:${appPort}`, `http://${lanHost}:${appPort}`].join(',')
  console.log(`LAN mode: open http://localhost:${appPort} here, or http://${lanHost}:${appPort} on any device on this network`)
}

const procs = [
  spawn(process.execPath, ['server.js'], { cwd: path.join(root, 'mock-api'), env, stdio: 'inherit' }),
  spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')], { cwd: root, env, stdio: 'inherit' }),
]
const stop = (code = 0) => { for (const p of procs) p.kill(); process.exit(code) }
for (const p of procs) p.on('exit', (code) => stop(code ?? 0))
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
