/* Простой пул воркеров для параллельного запуска матчей */
import { Worker } from 'node:worker_threads';
import os from 'node:os';

export class ПулВоркеров {
    constructor(число = Math.max(1, Math.min(10, os.cpus().length - 2))) {
        this.число = число;
        this.воркеры = [];
        this.свободные = [];
        this.занятые = new Map(); // worker -> { id, resolve, reject }
        this.очередь = [];
        this.ожидающие = [];
        this.закрыт = false;

        for (let i = 0; i < число; i++) {
            const воркер = new Worker(new URL('./worker.mjs', import.meta.url));
            воркер.on('message', (сообщение) => this.обработатьОтвет(воркер, сообщение));
            воркер.on('error', (ошибка) => this.обработатьПадение(воркер, ошибка));
            this.воркеры.push(воркер);
            this.свободные.push(воркер);
        }
    }

    обработатьОтвет(воркер, сообщение) {
        const задача = this.занятые.get(воркер);
        if (!задача) return;
        this.занятые.delete(воркер);
        if (сообщение.ошибка) задача.reject(new Error(сообщение.ошибка));
        else задача.resolve(сообщение.результат);
        this.свободные.push(воркер);
        this.выдатьСледующую();
    }

    обработатьПадение(воркер, ошибка) {
        const задача = this.занятые.get(воркер);
        if (задача) {
            this.занятые.delete(воркер);
            задача.reject(ошибка);
        }
        this.свободные = this.свободные.filter(w => w !== воркер);
        this.выдатьСледующую();
    }

    выдатьСледующую() {
        while (this.свободные.length && this.очередь.length) {
            const воркер = this.свободные.pop();
            const задача = this.очередь.shift();
            this.занятые.set(воркер, задача);
            воркер.postMessage({ id: задача.id, параметры: задача.параметры });
        }
        if (!this.очередь.length && !this.занятые.size && this.ожидающие.length) {
            const ожидающие = this.ожидающие.splice(0);
            for (const ж of ожидающие) ж();
        }
    }

    // Выполнить список задач: [{ id, параметры }], вернуть массив результатов в исходном порядке
    выполнить(задачи) {
        if (this.закрыт) return Promise.reject(new Error('Пул закрыт'));
        return new Promise((resolve, reject) => {
            const результаты = new Array(задачи.length);
            let осталось = задачи.length;
            if (осталось === 0) { resolve([]); return; }
            let завершено = false;

            const проверить = () => {
                if (завершено) return;
                if (осталось === 0) {
                    завершено = true;
                    resolve(результаты);
                }
            };

            задачи.forEach((задача, индекс) => {
                this.очередь.push({
                    id: задача.id,
                    параметры: задача.параметры,
                    resolve: (результат) => {
                        результаты[индекс] = результат;
                        осталось--;
                        проверить();
                    },
                    reject: (ошибка) => {
                        if (завершено) return;
                        завершено = true;
                        reject(ошибка);
                    }
                });
            });
            this.выдатьСледующую();
            this.ожидающие.push(проверить);
        });
    }

    async закрыть() {
        if (this.закрыт) return;
        this.закрыт = true;
        await Promise.all(this.воркеры.map(w => w.terminate()));
    }
}
