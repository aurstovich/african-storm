/* ================================================================
   ПОИСК ПУТИ — сетка 25 px, A* с бинарной кучей и сглаживанием маршрута
   ================================================================ */

import { НАСТРОЙКИ } from './config.js';
import { здания } from './world.js';

export function точкаВЗдании(x, y, радиусОтряда) {
    for (const з of здания) {
        if (x > з.x - радиусОтряда && x < з.x + з.ширина + радиусОтряда &&
            y > з.y - радиусОтряда && y < з.y + з.высота + радиусОтряда) return з;
    }
    return null;
}

export function прямойПутьСвободен(x1, y1, x2, y2) {
    const шаг = 10, dx = x2 - x1, dy = y2 - y1;
    const расстояние = Math.hypot(dx, dy), шагов = Math.ceil(расстояние / шаг);
    for (let i = 1; i <= шагов; i++) {
        const t = i / шагов;
        if (точкаВЗдании(x1 + dx * t, y1 + dy * t, 5)) return false;
    }
    return true;
}

// ===== ПОИСК ПУТИ A* ПО СЕТКЕ 25 px =====
const КЛЕТКА_ПУТИ = 25;
const КОЛ_ПУТИ = Math.ceil(НАСТРОЙКИ.РАЗМЕР_МИРА / КЛЕТКА_ПУТИ);
const РЯД_ПУТИ = КОЛ_ПУТИ;
const ВСЕГО_КЛЕТОК = КОЛ_ПУТИ * РЯД_ПУТИ;
const индексКлетки = (x, y) => y * КОЛ_ПУТИ + x;
const центрКлетки = (i) => ({ x: ((i % КОЛ_ПУТИ) + 0.5) * КЛЕТКА_ПУТИ, y: (Math.floor(i / КОЛ_ПУТИ) + 0.5) * КЛЕТКА_ПУТИ });

function создатьОчередьПути() {
    const s = [];
    return {
        пусто: () => s.length === 0,
        положить(t, e) {
            s.push({ инд: t, приоритет: e });
            let i = s.length - 1;
            while (i > 0) {
                const n = (i - 1) >> 1;
                if (s[n].приоритет <= s[i].приоритет) break;
                [s[n], s[i]] = [s[i], s[n]];
                i = n;
            }
        },
        взять() {
            const t = s[0], e = s.pop();
            if (s.length > 0) {
                s[0] = e;
                let i = 0;
                for (;;) {
                    const n = 2 * i + 1, r = n + 1;
                    let a = i;
                    if (n < s.length && s[n].приоритет < s[a].приоритет) a = n;
                    if (r < s.length && s[r].приоритет < s[a].приоритет) a = r;
                    if (a === i) break;
                    [s[i], s[a]] = [s[a], s[i]];
                    i = a;
                }
            }
            return t;
        }
    };
}

function эвристикаПути(a, b) {
    const ax = a % КОЛ_ПУТИ, ay = (a / КОЛ_ПУТИ) | 0;
    const bx = b % КОЛ_ПУТИ, by = (b / КОЛ_ПУТИ) | 0;
    const dx = Math.abs(ax - bx), dy = Math.abs(ay - by);
    return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
}

function ближайшаяСвободнаяКлетка(заблокирована, wx, wy) {
    const cx = Math.max(0, Math.min(КОЛ_ПУТИ - 1, Math.floor(wx / КЛЕТКА_ПУТИ)));
    const cy = Math.max(0, Math.min(РЯД_ПУТИ - 1, Math.floor(wy / КЛЕТКА_ПУТИ)));
    if (!заблокирована[индексКлетки(cx, cy)]) return индексКлетки(cx, cy);
    for (let r = 1; r <= 8; r++) {
        for (let dx = -r; dx <= r; dx++) {
            for (let dy = -r; dy <= r; dy++) {
                if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || nx >= КОЛ_ПУТИ || ny < 0 || ny >= РЯД_ПУТИ) continue;
                const ni = индексКлетки(nx, ny);
                if (!заблокирована[ni]) return ni;
            }
        }
    }
    return -1;
}

export function найтиПуть(sx, sy, tx, ty, запас) {
    const заблокирована = new Uint8Array(ВСЕГО_КЛЕТОК);
    for (const з of здания) {
        const x0 = Math.max(0, Math.floor((з.x - запас) / КЛЕТКА_ПУТИ));
        const x1 = Math.min(КОЛ_ПУТИ - 1, Math.floor((з.x + з.ширина + запас) / КЛЕТКА_ПУТИ));
        const y0 = Math.max(0, Math.floor((з.y - запас) / КЛЕТКА_ПУТИ));
        const y1 = Math.min(РЯД_ПУТИ - 1, Math.floor((з.y + з.высота + запас) / КЛЕТКА_ПУТИ));
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const ц = центрКлетки(индексКлетки(x, y));
                if (ц.x > з.x - запас && ц.x < з.x + з.ширина + запас &&
                    ц.y > з.y - запас && ц.y < з.y + з.высота + запас) {
                    заблокирована[индексКлетки(x, y)] = 1;
                }
            }
        }
    }
    const ст = ближайшаяСвободнаяКлетка(заблокирована, sx, sy);
    const финиш = ближайшаяСвободнаяКлетка(заблокирована, tx, ty);
    if (ст < 0 || финиш < 0 || ст === финиш) return null;

    const расстояние = new Float32Array(ВСЕГО_КЛЕТОК).fill(Infinity);
    const предок = new Int32Array(ВСЕГО_КЛЕТОК).fill(-1);
    const закрыта = new Uint8Array(ВСЕГО_КЛЕТОК);
    const очередь = создатьОчередьПути();
    расстояние[ст] = 0;
    очередь.положить(ст, эвристикаПути(ст, финиш));
    let найдено = false;
    while (!очередь.пусто()) {
        const { инд: тек } = очередь.взять();
        if (закрыта[тек]) continue;
        закрыта[тек] = 1;
        if (тек === финиш) { найдено = true; break; }
        const cx = тек % КОЛ_ПУТИ, cy = (тек / КОЛ_ПУТИ) | 0;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                if (dx === 0 && dy === 0) continue;
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || nx >= КОЛ_ПУТИ || ny < 0 || ny >= РЯД_ПУТИ) continue;
                const сосед = индексКлетки(nx, ny);
                if (заблокирована[сосед] || закрыта[сосед]) continue;
                if (dx !== 0 && dy !== 0 &&
                    (заблокирована[индексКлетки(cx, ny)] || заблокирована[индексКлетки(nx, cy)])) continue;
                const новое = расстояние[тек] + (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1);
                if (новое >= расстояние[сосед]) continue;
                расстояние[сосед] = новое;
                предок[сосед] = тек;
                очередь.положить(сосед, новое + эвристикаПути(сосед, финиш));
            }
        }
    }
    if (!найдено) return null;

    const клетки = [];
    for (let тек = финиш; тек !== -1; тек = предок[тек]) {
        клетки.push(центрКлетки(тек));
        if (тек === ст) break;
    }
    клетки.reverse();
    const путь = [];
    let g = 0;
    while (g < клетки.length - 1) {
        let x = клетки.length - 1;
        for (; x > g + 1 && !прямойПутьСвободен(клетки[g].x, клетки[g].y, клетки[x].x, клетки[x].y); x--);
        путь.push(клетки[x]);
        g = x;
    }
    return путь.length ? путь : null;
}

export function точкаПодходаКЗданию(з, x, y, радиус) {
    const cx = з.x + з.ширина / 2, cy = з.y + з.высота / 2;
    let dx = x - cx, dy = y - cy;
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) { dx = 0; dy = 1; }
    const h = Math.hypot(dx, dy);
    const ux = dx / h, uy = dy / h;
    const hw = з.ширина / 2, hh = з.высота / 2;
    const край = Math.min(
        Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity,
        Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity
    );
    const отступ = радиус + 12;
    return { x: cx + ux * (край + отступ), y: cy + uy * (край + отступ) };
}
