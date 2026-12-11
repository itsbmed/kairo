import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { kairoBridge } from './server/kairo-bridge.js'

export default defineConfig({
  plugins: [vue(), kairoBridge()],
  // The bridge writes these; they must not trigger reloads.
  server: { watch: { ignored: ['**/data/**', '**/inbox/applied/**'] } },
})
