import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('gpt-tokenizer/encoding/o200k_base') || id.includes('o200k_base')) {
            return 'bpe-o200k'
          }
          if (id.includes('gpt-tokenizer/encoding/cl100k_base') || id.includes('cl100k_base')) {
            return 'bpe-cl100k'
          }
          if (id.includes('recharts') || id.includes('d3-')) {
            return 'vendor-charts'
          }
          if (id.includes('motion') || id.includes('framer-motion')) {
            return 'vendor-motion'
          }
          if (id.includes('@dnd-kit') || id.includes('@radix-ui') || id.includes('cmdk')) {
            return 'vendor-ui'
          }
        },
      },
    },
  },
})
