import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Fichiers chargés en relatif : fonctionne sous n'importe quel sous-chemin (proxy Coder)
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': 'http://localhost:3001'
    }
  },
  preview: {
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': 'http://localhost:3001'
    }
  }
});