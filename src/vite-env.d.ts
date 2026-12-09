/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  /** OAuth client ID from Google Cloud Console; enables real Google sign-in */
  readonly VITE_GOOGLE_CLIENT_ID?: string
  /** Apple Services ID; enables real Sign in with Apple (needs an HTTPS domain) */
  readonly VITE_APPLE_CLIENT_ID?: string
  /** Return URL registered with Apple; defaults to this site's origin */
  readonly VITE_APPLE_REDIRECT_URI?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.svg' {
  import React from 'react'
  export const ReactComponent: React.FC<React.SVGProps<SVGSVGElement>>
  const src: string
  export default src
}

declare module '*.png' {
  const src: string
  export default src
}

declare module '*.jpg' {
  const src: string
  export default src
}