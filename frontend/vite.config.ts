import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // 自分の PC からだけアクセスできるようにする(NF-21)
    host: '127.0.0.1',
    port: 5173,
    // /api への通信はバックエンドに中継する(ブラウザからは同じ接続元に見えるので CORS の設定が不要)
    proxy: {
      '/api': 'http://127.0.0.1:8080',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
  },
})
