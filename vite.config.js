import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
    plugins: [react()],
    server: {
        host: '0.0.0.0',
        port: 3000,
        strictPort: true,
        allowedHosts: [
            '3000-i1vi8qqohtgfxo8f90aoy-e96278e9.us3.manus.computer',
            '3000-i14elhnnu76bc8eqv4apl-0ea1be8d.us5.manus.computer',
        ],
        proxy: { '/api': 'http://127.0.0.1:4000' },
    },
});
