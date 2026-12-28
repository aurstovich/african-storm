/* ================================================================
   ВСПЛЫВАЮЩИЕ ПОДСКАЗКИ (TOAST)
   ================================================================ */

let таймерПодсказки = null;

export function показатьПодсказку(текст, цвет) {
    let эл = document.getElementById('toast-hint');
    if (!эл) {
        эл = document.createElement('div');
        эл.id = 'toast-hint';
        document.body.appendChild(эл);
    }
    эл.textContent = текст;
    эл.style.color = цвет;
    эл.style.borderColor = цвет;
    эл.classList.add('visible');
    clearTimeout(таймерПодсказки);
    таймерПодсказки = setTimeout(() => эл.classList.remove('visible'), 1600);
}
