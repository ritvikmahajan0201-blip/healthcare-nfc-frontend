import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Content Security Policy, built from the configured API origin
// Set by `npm run start:lan` to serve the app to other devices on the network
const LAN_HOST = process.env.LAN_HOST || ''
const API_PORT = process.env.VITE_API_PORT || '3001'

function buildCsp(apiUrl: string | undefined, isDev: boolean): string {
  let apiOrigin = ''
  try {
    if (apiUrl && /^https?:\/\//.test(apiUrl)) apiOrigin = new URL(apiUrl).origin
  } catch {
    apiOrigin = ''
  }
  const connect = ["'self'", apiOrigin, isDev ? 'ws://localhost:*' : '', ...(isDev && LAN_HOST ? [`ws://${LAN_HOST}:*`, `http://localhost:${API_PORT}`, `http://${LAN_HOST}:${API_PORT}`] : [])].filter(Boolean).join(' ')
  return [
    "default-src 'self'",
    // Dev needs inline for the React refresh preamble; production bundle is external files only
    isDev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", // Tailwind/inline styles + Google Fonts CSS
    "img-src 'self' data: blob: https://*.googleusercontent.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    `connect-src ${connect}`,
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    isDev ? '' : 'upgrade-insecure-requests',
  ].filter(Boolean).join('; ')
}

function securityHeaders(csp: string) {
  return {
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
  }
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const isDev = command === 'serve' && mode !== 'production'
  const devHeaders = securityHeaders(buildCsp(env.VITE_API_URL || (isDev ? 'http://localhost:3001' : undefined), isDev))
  const previewHeaders = securityHeaders(buildCsp(env.VITE_API_URL, false))

  return {
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), './src'),
    },
  },
  server: {
    port: Number(process.env.APP_PORT) || 3000,
    strictPort: !!LAN_HOST,
    open: true,
    // Only this computer can open the app, unless LAN mode serves it on localhost and the network address
    host: LAN_HOST ? '0.0.0.0' : 'localhost',
    headers: devHeaders,
    // Proxy API requests to backend
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
    },
    // HMR configuration
    hmr: {
      protocol: 'ws',
      ...(LAN_HOST ? {} : { host: 'localhost' }), // LAN mode: reconnect to whichever host the page came from
    },
  },
  // Same headers for `vite preview` (production-like). Real deployments must set these at the host/CDN.
  preview: {
    headers: previewHeaders,
  },
  // Strip console.* and debugger statements from production bundles
  esbuild: command === 'build' ? { drop: ['console', 'debugger'] } : undefined,
  build: {
    // Security-focused build options
    sourcemap: false, // Disable sourcemaps in production
    minify: 'esbuild',
    target: 'es2022',
    rollupOptions: {
      output: {
        // Manual chunking for better caching
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          ui: ['lucide-react', 'framer-motion', 'react-hot-toast'],
          forms: ['react-hook-form', '@hookform/resolvers', 'zod'],
          utils: ['date-fns', 'clsx', 'tailwind-merge'],
        },
        // Security: don't expose file names in chunks
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
    // Chunk size warning limit
    chunkSizeWarningLimit: 1000,
  },
  // Define constants for build-time replacement
  define: {
    'import.meta.env.APP_VERSION': JSON.stringify(process.env.npm_package_version || '1.0.0'),
    'import.meta.env.BUILD_TIME': JSON.stringify(new Date().toISOString()),
  },
  // Optimize dependencies
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', 'zustand'],
    exclude: ['@vite/client', '@vite/env'],
  },
  }
})
