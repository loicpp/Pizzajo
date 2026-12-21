import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

function webConfig(mode: string) {
  if (mode === 'development' || mode === 'test') {
    return { projectId: 'demo-pizzajo', apiKey: 'demo-key', appId: 'demo-app' };
  }
  if (mode !== 'production' && mode !== 'preprod') throw new Error('Mode Firebase inconnu');
  const env = loadEnv(mode, process.cwd(), 'FIREBASE_CONFIG_');
  const key = mode === 'production' ? 'FIREBASE_CONFIG_PROD' : 'FIREBASE_CONFIG_PREPROD';
  const config = JSON.parse(env[key] || '{}');
  const { projectId, apiKey, appId, authDomain } = config;
  if (![projectId, apiKey, appId, authDomain].every(v => typeof v === 'string' && v.trim())) {
    throw new Error(`${key} : configuration Web Firebase manquante ou incomplète`);
  }
  if (env.FIREBASE_CONFIG_PROD && env.FIREBASE_CONFIG_PREPROD &&
      JSON.parse(env.FIREBASE_CONFIG_PROD).projectId === JSON.parse(env.FIREBASE_CONFIG_PREPROD).projectId) {
    throw new Error('Les projets Firebase doivent être distincts');
  }
  return { projectId, apiKey, appId, authDomain };
}

export default defineConfig(({ mode }) => ({
  server: mode === 'development' ? {
    proxy: {
      '^/(identitytoolkit|securetoken)\\.googleapis\\.com/': 'http://127.0.0.1:9099',
      '^/google\\.firestore\\.v1\\.Firestore/': 'http://127.0.0.1:8080',
      '/v1/projects/demo-pizzajo/databases/': 'http://127.0.0.1:8080',
    },
  } : undefined,
  define: { 'import.meta.env.VITE_FIREBASE_WEB': JSON.stringify(webConfig(mode)) },
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin/index.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase/auth') || id.includes('@firebase/auth')) {
            return 'firebase-auth';
          }
          if (id.includes('node_modules/firebase/firestore') || id.includes('@firebase/firestore')) {
            return 'firebase-firestore';
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'react-vendor';
          }
        },
      },
    },
  },
}));
