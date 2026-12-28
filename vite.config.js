import { defineConfig } from 'vite';

export default defineConfig({
    // Исходники лежат в source/, а готовую сборку кладём в dist/
    // (и при необходимости — в корень репозитория командой npm run build:root)
    root: 'source',
    base: './',
    build: {
        outDir: '../dist',
        emptyOutDir: true
    }
});
