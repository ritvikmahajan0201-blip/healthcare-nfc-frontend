import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Content Security Policy, built from the configured API origin
function buildCsp(apiUrl: string | undefined, isDev: boolean): string {
  let apiOrigin = ''
  try {
    if (apiUrl && /^https?:\/\//.test(apiUrl)) apiOrigin = new URL(apiUrl).origin
  } catch {
    apiOrigin = ''
  }
  // Google Identity Services and Sign in with Apple (scripts, sign-in popups, Google's button iframe)
  const GOOGLE = 'https://accounts.google.com'
  const APPLE = 'https://appleid.cdn-apple.com https://appleid.apple.com'
  const connect = ["'self'", apiOrigin, GOOGLE, 'https://appleid.apple.com', isDev ? 'ws://localhost:*' : ''].filter(Boolean).join(' ')
  return [
    "default-src 'self'",
    // Dev needs inline for the React refresh preamble; production bundle is external files only
    isDev ? `script-src 'self' 'unsafe-inline' ${GOOGLE} ${APPLE}` : `script-src 'self' ${GOOGLE} ${APPLE}`,
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com ${GOOGLE}`, // Tailwind/inline styles, Google Fonts, Google button
    "img-src 'self' data: blob: https://*.googleusercontent.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    `connect-src ${connect}`,
    `frame-src ${GOOGLE} https://appleid.apple.com`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://appleid.apple.com",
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
    // Google/Apple sign-in popups must be able to report back to this page
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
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
    port: 3000,
    open: true,
    host: 'localhost', // Do not expose the dev server on the network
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
      host: 'localhost',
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
