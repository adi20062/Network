import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

// Compute Apache URL prefix relative to htdocs (supports /Netprotocol and nested /Netprotocol/Netprotocol).
function resolveApachePrefix() {
  const normalized = projectRoot.replace(/\\/g, '/');
  const marker = '/htdocs/';
  const idx = normalized.toLowerCase().lastIndexOf(marker);
  if (idx !== -1) {
    const rel = normalized.slice(idx + marker.length).replace(/^\/+|\/+$/g, '');
    return rel ? `/${rel}` : '';
  }
  return fs.existsSync(path.join(projectRoot, 'api', 'index.php')) ? '/Netprotocol' : '';
}

const apachePrefix = resolveApachePrefix();

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    // Pre-bundle both core UI deps and lazy 3D/simulator deps at startup to eliminate 504 Outdated Optimize Dep.
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-router-dom',
      'lucide-react',
      'three',
      'three/examples/jsm/controls/OrbitControls.js',
    ],
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    cors: {
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    },
    fs: {
      deny: ['.env', '.env.*', '*.pem', '*.key', '*.sql'],
    },
    proxy: {
      '/api': {
        target: 'http://localhost',
        changeOrigin: true,
        rewrite: (reqPath) => `${apachePrefix}${reqPath}`,
      },
    },
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('three')) return 'vendor-three';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react-router-dom') || id.includes('react-dom') || id.includes(`${path.sep}react${path.sep}`) || id.includes('/react/')) {
              return 'vendor-react';
            }
          }
          return undefined;
        },
      },
    },
  },
});
