import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/.well-known': {
        target: process.env.VITE_BACKEND_PROXY_TARGET || 'http://localhost:5000',
        changeOrigin: false,
      },
      '/a2a': {
        target: process.env.VITE_BACKEND_PROXY_TARGET || 'http://localhost:5000',
        changeOrigin: false,
      },
      '/ws/voice': {
        target: process.env.VITE_BACKEND_PROXY_TARGET || 'http://localhost:5000',
        ws: true,
        changeOrigin: false,
      },
    },
  },
  build: {
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
              priority: 40,
            },
            {
              name: 'vendor-three',
              test: /[\\/]node_modules[\\/](three|react-force-graph-3d|three-spritetext|three-render-objects|3d-force-graph|three-forcegraph|kapsule|react-kapsule|d3-[^\\/]+)[\\/]/,
              priority: 35,
            },
            {
              name: 'vendor-motion',
              test: /[\\/]node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-scroll',
              test: /[\\/]node_modules[\\/](gsap|lenis)[\\/]/,
              priority: 25,
            },
            {
              name: 'vendor-icons',
              test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});
