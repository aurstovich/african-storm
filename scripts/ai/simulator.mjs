/* ================================================================
   HEADLESS-СИМУЛЯТОР МАТЧА (AI vs AI) без DOM, Canvas и рендера.
   Используется тренером параметров ИИ и скриптом оценки.
   Запуск из Node.js: import { провестиМатч } from './simulator.mjs'
   ================================================================ */

globalThis.window = globalThis;
globalThis.__ОТКЛЮЧИТЬ_ЭФФЕКТЫ = true;

const { НАСТРОЙКИ } = await import('../../source/js/config.js');
const world = await import('../../source/js/world.js');
const fog = await import('../../source/js/fog.js');
const effects = await import('../../source/js/effects.js');
const units = await import('../../source/js/units.js');
const garrison = await import('../../source/js/garrison.js');
const economy = await import('../../source/js/economy.js');
const ui = await import('../../source/js/ui.js');
const ai = await import('../../source/js/ai.js');
const aiConfig = await import('../../source/js/ai-config.js');
const match = await import('../../source/js/match.js');

const { здания, полевые_тела, построитьГород } = world;
const { юниты, Отряд, подключитьЗависимости } = units;
const { эффекты } = effects;
const { потери, учестьПотери, получитьМораль } = ui;

// Отложенные взрывы гранат (аналог «граната_таймер» из main.js)
const отложенныеВзрывы = [];

function добавитьОтложенныйВзрыв(отряд, точка, задержка) {
    отложенныеВзрывы.push({ отряд, точка, жизнь: задержка });
}

function создатьОтряд(x, y, команда, тип) {
    const отряд = new Отряд(x, y, команда, тип);
    юниты.push(отряд);
    return отряд;
}

// Однократное подключение модулей (как в main.js, но с no-op интерфейсом)
let модулиПодключены = false;
function подготовитьМодули() {
    if (модулиПодключены) return;
    подключитьЗависимости({
        учестьПотери,
        обновитьИнтерфейс: null,
        войтиВГарнизон: garrison.войтиВГарнизон,
        выйтиИзГарнизона: garrison.выйтиИзГарнизона,
        добавитьОтложенныйВзрыв
    });
    garrison.подключитьГарнизон(юниты, null);
    economy.подключитьЭкономику(юниты, null, создатьОтряд);
    ai.подключитьИИ(юниты, создатьОтряд, null);
    globalThis.__создатьОтрядДляСпавнера = (x, y, команда, тип) => создатьОтряд(x, y, команда, тип);
    модулиПодключены = true;
}

// Детерминированный ГПСЧ (mulberry32) для воспроизводимых матчей
function создатьГПСЧ(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function сброситьСостояние() {
    юниты.length = 0;
    здания.length = 0;
    полевые_тела.length = 0;
    эффекты.length = 0;
    отложенныеВзрывы.length = 0;

    потери.gurun = 0;
    потери.burun = 0;

    match.установитьРежим('симуляция');
    match.сброситьСерия();
    match.сброситьВремяБоя();

    economy.установитьПесочницу(false);
    economy.установитьСложность('нормальный');
    economy.установитьСложностьИИ('gurun', 'нормальный');
    economy.установитьСложностьИИ('burun', 'нормальный');
    economy.сброситьЭкономику();

    fog.установитьТуман(true);
    fog.сброситьТуман();

    ai.установитьАктивностьИИ('gurun', false);
    ai.установитьАктивностьИИ('burun', false);
    ai.сброситьИИ();
    ai.установитьАктивностьИИ('gurun', true);
    ai.установитьАктивностьИИ('burun', true);
}

/**
 * Провести один матч AI vs AI.
 * @param {object} опции
 * @param {number} [опции.seed] — сид ГПСЧ
 * @param {object} [опции.параметрыГурундии] — параметры ИИ Гурундии (по умолчанию базовые)
 * @param {object} [опции.параметрыБурундии] — параметры ИИ Бурундии (по умолчанию базовые)
 * @param {number} [опции.максСекунд] — лимит длительности партии в игровых секундах
 * @param {number} [опции.шагКадров] — сколько кадров логики за один шаг цикла
 */
export function провестиМатч({
    seed = 1,
    параметрыГурундии = null,
    параметрыБурундии = null,
    максСекунд = 12 * 60,
    шагКадров = 1
} = {}) {
    подготовитьМодули();
    const исходныйRandom = Math.random;
    Math.random = создатьГПСЧ(seed);

    try {
        сброситьСостояние();
        aiConfig.установитьПараметрыИИ('gurun', параметрыГурундии || {});
        aiConfig.установитьПараметрыИИ('burun', параметрыБурундии || {});

        // Генерация города и стартовых сил — как в main.js для режима симуляции
        построитьГород();
        garrison.обновитьВладельцевЗданий(здания);

        создатьОтряд(200, 400, 'gurun', 'infantry');
        создатьОтряд(200, 600, 'gurun', 'sniper');
        создатьОтряд(200, 800, 'gurun', 'infantry');
        создатьОтряд(1800, 400, 'burun', 'infantry');
        создатьОтряд(1800, 600, 'burun', 'sniper');
        создатьОтряд(1800, 800, 'burun', 'infantry');

        fog.обновитьТуман(юниты);

        const максКадров = Math.round(максСекунд * 60);
        let кадр = 0;
        let победитель = null;

        const cue = (команда) => юниты.some(ю => ю.жив && ю.команда === команда);
        const ce = (команда) => здания.some(з => з.владелец === команда);

        function проверитьКонец() {
            const живыГ = cue('gurun');
            const живыБ = cue('burun');
            const зданияГ = ce('gurun');
            const зданияБ = ce('burun');
            const гУничтожена = !живыГ && !зданияГ;
            const бУничтожена = !живыБ && !зданияБ;
            if (!гУничтожена && !бУничтожена) return false;
            if (гУничтожена && бУничтожена) победитель = 'ничья';
            else if (гУничтожена) победитель = 'burun';
            else победитель = 'gurun';
            return true;
        }

        while (кадр < максКадров && !победитель) {
            const дт = шагКадров;
            for (const ю of юниты) ю.обновить(юниты, дт);
            ai.обновитьИИ(дт);
            garrison.обновитьВладельцевЗданий(здания);
            fog.обновитьТуман(юниты);
            economy.обновитьЭкономику(дт, false);
            match.добавитьВремяБоя(дт);

            // Отложенные взрывы гранат
            for (let i = отложенныеВзрывы.length - 1; i >= 0; i--) {
                const э = отложенныеВзрывы[i];
                э.жизнь -= дт;
                if (э.жизнь <= 0) {
                    э.отряд.взорватьГранату(э.точка.x, э.точка.y, юниты);
                    отложенныеВзрывы.splice(i, 1);
                }
            }
            // Визуальные эффекты не нужны — не копим их
            if (эффекты.length) эффекты.length = 0;

            кадр += дт;
            if (проверитьКонец()) break;
        }

        const живые = (команда) => юниты.filter(ю => ю.жив && ю.команда === команда).length;
        const зданий = (команда) => здания.filter(з => з.владелец === команда).length;

        return {
            победитель: победитель || 'ничья',
            завершён: !!победитель,
            кадры: кадр,
            секунд: +(кадр / 60).toFixed(1),
            потери: { gurun: потери.gurun, burun: потери.burun },
            здания: { gurun: зданий('gurun'), burun: зданий('burun') },
            отряды: { gurun: живые('gurun'), burun: живые('burun') },
            очки: { gurun: economy.получитьОчки('gurun'), burun: economy.получитьОчки('burun') },
            параметрыИИ: {
                gurun: ai.получитьСостояниеИИ('gurun'),
                burun: ai.получитьСостояниеИИ('burun')
            }
        };
    } finally {
        Math.random = исходныйRandom;
    }
}

export const БАЗОВЫЕ_ПАРАМЕТРЫ = aiConfig.БАЗОВЫЕ_ПАРАМЕТРЫ_ИИ;

// Если файл запущен напрямую — быстрый одиночный матч для проверки
if (process.argv[1] && process.argv[1].endsWith('simulator.mjs')) {
    const t0 = performance.now();
    const res = провестиМатч({ seed: Number(process.argv[2]) || 1 });
    console.log(JSON.stringify(res, null, 2));
    console.log(`Время расчёта: ${((performance.now() - t0) / 1000).toFixed(2)} с`);
}
