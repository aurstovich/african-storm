// Копирует готовую сборку из dist/ в корень репозитория:
// index.html и assets/ в корне — это то, что отдаёт GitHub Pages.
import { cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

await rm(path.join(root, 'assets'), { recursive: true, force: true });
await cp(path.join(dist, 'assets'), path.join(root, 'assets'), { recursive: true });
await cp(path.join(dist, 'index.html'), path.join(root, 'index.html'));
console.log('Готово: index.html и assets/ в корне обновлены из dist/.');
