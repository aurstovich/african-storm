/* ================================================================
   ИНТЕРФЕЙС — HUD классики и симуляции, мораль, сводка сторон
   ================================================================ */

import { НАСТРОЙКИ } from './config.js';
import { здания } from './world.js';
import {
    этоСимуляция, этоСимуляция4, командаИгрока, получитьСерия, получитьВремяБоя,
    получитьВыбраннуюСторону, получитьКоманды
} from './match.js';
import { ВСЕ_КОМАНДЫ, имяКоманды, краткоеИмя } from './factions.js';

let _юниты = null;
let _получитьОчки = null;
let _получитьСостояниеСпавна = null;
let _получитьПесочницу = null;
let _получитьДоход = null;
let _получитьСодержание = null;
let _получитьПравило = null;

export const потери = {};
for (const команда of ВСЕ_КОМАНДЫ) потери[команда] = 0;

export function подключитьИнтерфейс(юниты, получитьОчки, получитьСостояниеСпавна, получитьПесочницу, получитьДоход, получитьСодержание, получитьПравило = null) {
    _юниты = юниты;
    _получитьОчки = получитьОчки;
    _получитьСостояниеСпавна = получитьСостояниеСпавна;
    _получитьПесочницу = получитьПесочницу;
    _получитьДоход = получитьДоход;
    _получитьСодержание = получитьСодержание;
    _получитьПравило = получитьПравило;
}

export function учестьПотери(команда, сколько) {
    потери[команда] += сколько;
    обновитьИнтерфейс();
}

// === МОРАЛЬ ===
// Зависит от накопленных потерь: чем больше потерь, тем дороже и дольше
// подкрепления и тем слабее урон.
export function получитьМораль(команда) {
    const т = потери[команда] || 0;
    let стоимость = 1;
    let время = 1;
    let урон = 1;
    let описание = 'Высокий дух';
    let цвет = '#4caf50';

    if (т >= 1500) {
        стоимость = 2; время = 2; урон = 0.75; описание = 'Крах'; цвет = '#b71c1c';
    } else if (т >= 1150) {
        стоимость = 1.5; время = 1.5; урон = 0.85; описание = 'Уныние'; цвет = '#e65100';
    } else if (т >= 700) {
        стоимость = 1.5; время = 1.5; урон = 1; описание = 'Упадок'; цвет = '#f9a825';
    } else if (т >= 350) {
        стоимость = 1.5; время = 1; урон = 1; описание = 'Тревога'; цвет = '#ffcc66';
    }

    const процент = Math.max(0, Math.min(100, 100 - т / 15));
    return { стоимость, время, урон, описание, цвет, процент };
}

// Переключение CSS-классов тела: classic / sim / observer
export function обновитьРежимИнтерфейса() {
    const тело = document.body;
    const sim = этоСимуляция();
    const команда = командаИгрока();
    тело.classList.toggle('sim-mode', sim);
    тело.classList.toggle('sim4-mode', этоСимуляция4());
    тело.classList.toggle('classic-mode', !sim);
    тело.classList.toggle('observer-mode', sim && !команда);
}

function задатьТекст(id, значение) {
    const эл = document.getElementById(id);
    if (эл) эл.textContent = значение;
}

function форматВремени(кадры) {
    const всего = Math.max(0, Math.floor(кадры / 60));
    const мин = Math.floor(всего / 60);
    const сек = всего % 60;
    return `${String(мин).padStart(2, '0')}:${String(сек).padStart(2, '0')}`;
}

const СЕКУНД_ДОХОДА = Math.round(НАСТРОЙКИ.ИНТЕРВАЛ_ДОХОДА / 60);

function форматироватьДоход(значение) {
    const округлённое = Math.round(значение * 100) / 100;
    return String(округлённое);
}

export function обновитьИнтерфейс() {
    if (!_юниты) return;

    const песочница = _получитьПесочницу ? _получитьПесочницу() : false;
    const командаИгр = командаИгрока();
    const моральПоКоманде = {};
    for (const команда of ВСЕ_КОМАНДЫ) моральПоКоманде[команда] = получитьМораль(команда);
    const моральГ = моральПоКоманде.gurun;
    const моральБ = моральПоКоманде.burun;

    // --- Выделение ---
    const выделенные = _юниты.filter(ю => ю.выделен && ю.жив);
    const контент = document.getElementById('selection-content');
    if (контент) {
        if (выделенные.length === 0) {
            контент.innerHTML = '<div id="info-empty">Ничего не выбрано</div>';
        } else {
            let html = '';
            const макс = 4;
            for (let i = 0; i < Math.min(выделенные.length, макс); i++) {
                const ю = выделенные[i];
                const здоровых = ю.здоровье - ю.раненых;
                const раненых = ю.раненых;
                const цвет = ю.команда === 'gurun' ? '#4a90d9' : '#d94a4a';
                const гранаты = ю.тип === 'infantry' && ю.гранаты > 0
                    ? `, <span class="grenades">💣 ${ю.гранаты}</span>` : '';

                const описание = ю.техника
                    ? `${Math.ceil((ю.здоровье / ю.максЗдоровье) * 100)}%`
                    : `${здоровых} готовых${раненых > 0 ? `, <span class="wounded">${раненых} ранен.</span>` : ''}${гранаты}`;

                html += `
                    <div class="unit-card" style="border-left-color:${цвет}">
                        <div class="badge" style="background:${цвет}">${ю.метка[0]}</div>
                        <div class="info">
                            <div class="name">${ю.метка} ${ю.вГарнизоне ? '(на крыше)' : ''}</div>
                            <div class="stats">${описание}</div>
                        </div>
                    </div>
                `;
            }
            if (выделенные.length > макс) {
                html += `<div style="color:#6a7a5a;font-size:10px;text-align:center;margin-top:4px">…и ещё ${выделенные.length - макс}</div>`;
            }
            контент.innerHTML = html;
        }
    }

    // --- Обстановка ---
    const гурундия = здания.filter(з => з.владелец === 'gurun').length;
    const бурундия = здания.filter(з => з.владелец === 'burun').length;
    const нейтр = здания.filter(з => !з.владелец).length;
    const всего = здания.length || 1;

    задатьТекст('val-gurun', гурундия);
    задатьТекст('val-burun', бурундия);
    задатьТекст('val-neutral', нейтр);
    const барГЗд = document.getElementById('bar-gurun');
    const барБЗд = document.getElementById('bar-burun');
    const барНЗд = document.getElementById('bar-neutral');
    if (барГЗд) барГЗд.style.width = (гурундия / всего * 100) + '%';
    if (барБЗд) барБЗд.style.width = (бурундия / всего * 100) + '%';
    if (барНЗд) барНЗд.style.width = (нейтр / всего * 100) + '%';

    задатьТекст('loss-gurun', потери.gurun);
    задатьТекст('loss-burun', потери.burun);

    // --- Мораль (классический HUD) ---
    const барГ = document.getElementById('morale-gurun-bar');
    const барБ = document.getElementById('morale-burun-bar');
    if (барГ) {
        барГ.style.width = моральГ.процент + '%';
        барГ.style.background = моральГ.цвет;
    }
    if (барБ) {
        барБ.style.width = моральБ.процент + '%';
        барБ.style.background = моральБ.цвет;
    }
    задатьТекст('morale-gurun-text', `${Math.round(моральГ.процент)}% (${моральГ.описание})`);
    задатьТекст('morale-burun-text', `${Math.round(моральБ.процент)}% (${моральБ.описание})`);

    // --- Симуляция: сводка ---
    const времяБоя = получитьВремяБоя();
    задатьТекст('sim-time', форматВремени(времяБоя));
    const правило = _получитьПравило ? _получитьПравило() : null;
    const строкаПравила = document.getElementById('sim-rule-row');
    if (строкаПравила) {
        if (правило && этоСимуляция()) {
            строкаПравила.style.display = '';
            const осталосьСек = Math.max(0, (правило.срокСек || 0) - времяБоя / 60);
            const осталосьЦелых = Math.ceil(осталосьСек);
            const мм = String(Math.floor(осталосьЦелых / 60)).padStart(2, '0');
            const сс = String(осталосьЦелых % 60).padStart(2, '0');
            задатьТекст('sim-rule', `${правило.короткое || правило.описание} · ${мм}:${сс}`);
        } else {
            строкаПравила.style.display = 'none';
        }
    }
    const серия = получитьСерия();
    if (этоСимуляция4()) {
        задатьТекст('sim-series', получитьКоманды()
            .map(к => `${краткоеИмя(к)} ${серия[к] || 0}`).join(' · '));
    } else {
        задатьТекст('sim-series', `${серия.gurun} : ${серия.burun}`);
    }

    for (const команда of получитьКоманды()) {
        const мораль = моральПоКоманде[команда];
        const зданий = здания.filter(з => з.владелец === команда).length;
        const очки = _получитьОчки ? _получитьОчки(команда) : 0;
        const доход = _получитьДоход ? _получитьДоход(команда) : зданий;
        const содержание = _получитьСодержание ? _получитьСодержание(команда) : 0;
        const юнитов = _юниты.filter(ю => ю.жив && ю.команда === команда).length;
        const управляетИгрок = командаИгр === команда;

        задатьТекст(`sim-${команда}-buildings`, зданий);
        задатьТекст(`sim-${команда}-points`, песочница ? '∞' : очки);
        задатьТекст(`sim-${команда}-income`, `+${форматироватьДоход(доход)} / ${СЕКУНД_ДОХОДА}с`);
        задатьТекст(`sim-${команда}-upkeep`, `−${форматироватьДоход(содержание)} / ${СЕКУНД_ДОХОДА}с`);
        задатьТекст(`sim-${команда}-units`, юнитов);
        задатьТекст(`sim-${команда}-losses`, потери[команда]);
        задатьТекст(`sim-${команда}-morale-text`, `${Math.round(мораль.процент)}% (${мораль.описание})`);
        const барМ = document.getElementById(`sim-${команда}-morale-bar`);
        if (барМ) {
            барМ.style.width = мораль.процент + '%';
            барМ.style.background = мораль.цвет;
        }
        const карточка = document.getElementById(`sim-team-${команда}`);
        if (карточка) карточка.classList.toggle('is-player', управляетИгрок);
        const тег = document.getElementById(`sim-${команда}-tag`);
        if (тег) {
            тег.textContent = управляетИгрок ? 'ВЫ' : 'ИИ';
            тег.classList.toggle('player', управляетИгрок);
        }
    }

    // --- Вмешательство наблюдателя ---
    const выбранная = получитьВыбраннуюСторону();
    const активные = получитьКоманды();
    document.querySelectorAll('.interv-side-btn').forEach(кн => {
        const сторона = кн.dataset.side;
        кн.classList.toggle('active', выбранная === сторона);
        кн.style.display = активные.includes(сторона) ? '' : 'none';
    });

    const кнПесочница = document.getElementById('interv-sandbox');
    if (кнПесочница) {
        кнПесочница.textContent = `Песочница: ${песочница ? 'вкл' : 'выкл'}`;
        кнПесочница.classList.toggle('active', песочница);
    }

    const кнВзять = document.getElementById('btn-take-control');
    if (кнВзять) {
        if (командаИгр) {
            кнВзять.style.display = 'none';
        } else {
            кнВзять.style.display = '';
            кнВзять.textContent = `ВЗЯТЬ УПРАВЛЕНИЕ: ${имяКоманды(выбранная).toUpperCase()}`;
        }
    }
    const кнВернуть = document.getElementById('btn-return-ai');
    if (кнВернуть) {
        if (командаИгр) {
            кнВернуть.style.display = '';
            кнВернуть.textContent = `ВЕРНУТЬ ИИ (${имяКоманды(командаИгр).toUpperCase()})`;
        } else {
            кнВернуть.style.display = 'none';
        }
    }

    // --- Ресурсы и магазин игрока ---
    if (командаИгр) {
        const очки = _получитьОчки ? _получитьОчки(командаИгр) : 0;
        задатьТекст('points', песочница ? '∞' : очки);
        const доход = _получитьДоход
            ? _получитьДоход(командаИгр)
            : здания.filter(з => з.владелец === командаИгр).length;
        const содержание = _получитьСодержание ? _получитьСодержание(командаИгр) : 0;
        задатьТекст('income', `+${форматироватьДоход(доход)} / ${СЕКУНД_ДОХОДА}с`);
        задатьТекст('upkeep', `−${форматироватьДоход(содержание)} / ${СЕКУНД_ДОХОДА}с`);

        const моральИгрока = моральПоКоманде[командаИгр] || получитьМораль(командаИгр);
        const кнопкиМагазина = [
            ['btn-infantry', 'infantry'],
            ['btn-sniper', 'sniper'],
            ['btn-rpg', 'rpg'],
            ['btn-tank', 'tank']
        ];

        for (const [id, тип] of кнопкиМагазина) {
            const кн = document.getElementById(id);
            const конф = НАСТРОЙКИ.ЮНИТЫ[тип];
            if (!кн || !конф) continue;

            const сост = _получитьСостояниеСпавна ? _получитьСостояниеСпавна(командаИгр, тип) : null;
            if (сост && сост.осталось > 0) {
                const сек = Math.ceil(сост.осталось / 60);
                кн.disabled = true;
                кн.querySelector('.btn-name').innerHTML = `⏳ ${конф.НАЗВАНИЕ}`;
                кн.querySelector('.cost').textContent = `${сек}с`;
            } else {
                const соЗдоровьем = тип !== 'tank';
                const имя = соЗдоровьем
                    ? `${конф.ИКОНКА} ${конф.НАЗВАНИЕ} (${конф.ЗДОРОВЬЕ})`
                    : `${конф.ИКОНКА} ${конф.НАЗВАНИЕ}`;
                const цена = Math.ceil(конф.ЦЕНА * моральИгрока.стоимость);
                кн.querySelector('.btn-name').innerHTML = имя;
                кн.querySelector('.cost').textContent = песочница ? '∞' : `${цена} ⭐`;
                кн.disabled = !песочница && очки < цена;
            }
        }
    }
}

export function показатьКонец(текст, цвет) {
    const блок = document.getElementById('selection-content');
    if (блок) блок.innerHTML = `<div style="text-align:center;padding:20px 0;color:${цвет};font-size:22px;font-weight:bold;letter-spacing:2px">${текст}</div>`;
}
