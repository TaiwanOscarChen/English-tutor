import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'motion/react',
        'lucide-react',
        'canvas-confetti',
        'recharts',
      ],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/scheduler/')
              ) {
                return 'vendor-react';
              }
              if (
                id.includes('/motion/') ||
                id.includes('/motion-dom/') ||
                id.includes('/motion-utils/') ||
                id.includes('/framer-motion/')
              ) {
                return 'vendor-motion';
              }
              if (id.includes('/lucide-react/')) {
                return 'vendor-icons';
              }
              if (id.includes('/canvas-confetti/')) {
                return 'vendor-fx';
              }
              if (
                id.includes('/recharts/') ||
                id.includes('/recharts-scale/') ||
                id.includes('/victory-vendor/') ||
                id.includes('/d3-') ||
                id.includes('/decimal.js-light/') ||
                id.includes('/lodash/')
              ) {
                return 'vendor-charts';
              }
            }
            if (id.includes('/src/data/')) {
              return 'curriculum-data';
            }
            if (id.includes('/src/utils/speech.ts')) {
              return 'speech-engine';
            }
            if (id.includes('/src/utils/wordDictionary.ts')) {
              return 'word-dictionary';
            }
            if (id.includes('/src/components/AiErrorCodeGeneratorModal.tsx')) {
              return 'ai-alarm-code-modal';
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
