import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    // Allow Cloudflare Tunnel (*.trycloudflare.com) and custom tunnel hosts for iPhone HTTPS testing
    allowedHosts: true,
  },
});
