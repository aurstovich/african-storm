/* Воркер для параллельного проведения матчей в headless-симуляторе */
import { parentPort } from 'node:worker_threads';
import { провестиМатч } from './simulator.mjs';

parentPort.on('message', (сообщение) => {
    const { id, параметры } = сообщение;
    try {
        const результат = провестиМатч(параметры);
        parentPort.postMessage({ id, результат });
    } catch (ошибка) {
        parentPort.postMessage({ id, ошибка: String((ошибка && ошибка.stack) || ошибка) });
    }
});
