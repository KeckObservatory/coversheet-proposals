import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { resolve } from 'path'

const main = resolve(__dirname, './index.html')

// During `npm run dev`, /api/* and /userinfo/ are forwarded so the browser sees same-origin
// requests. Override the targets with VITE_API_PROXY_TARGET / VITE_USERINFO_PROXY_TARGET.
// The app servers use an internal CA; run node with NODE_EXTRA_CA_CERTS=<keck ca.pem>
// rather than disabling certificate checks.
const apiTarget = process.env.VITE_API_PROXY_TARGET ?? 'https://vm-suappserver.keck.hawaii.edu'
const userinfoTarget = process.env.VITE_USERINFO_PROXY_TARGET ?? 'https://www3build.keck.hawaii.edu'
// The login cookie belongs to the keck.hawaii.edu hosts, so the browser won't send it to
// localhost. For local testing, paste your own Cookie header value into KECK_COOKIE.
const devCookie = process.env.KECK_COOKIE

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    proxy: {
      '/userinfo': {
        target: userinfoTarget,
        changeOrigin: true,
        headers: devCookie ? { cookie: devCookie } : undefined,
      },
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        headers: devCookie ? { cookie: devCookie } : undefined,
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 1000,
    minify: 'esbuild',
    outDir: resolve(__dirname, 'dist'),
    rollupOptions: {
      input: {
        main: main,
      },
    },
  },
})
