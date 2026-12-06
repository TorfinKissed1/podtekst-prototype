// Общие помощники. Скрипты обычные, не модули (страницы открываются и через file://), поэтому
// объявленное здесь видно остальным. Подключается первым.

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
// До этой ширины меню шапки уходит в лист снизу.
const MOBILE_MEDIA = window.matchMedia('(max-width: 1024px)');
// До этой ширины окно (sheet--window) выглядит листом снизу: граница та же, что в css/sheet.css.
const SHEET_PHONE_MEDIA = window.matchMedia('(max-width: 768px)');
const FADE_DURATION = 200;

function plural(count, one, few, many) {
  const tens = count % 100;
  const units = count % 10;
  if (tens >= 11 && tens <= 14) {
    return many;
  }
  if (units === 1) {
    return one;
  }
  return units >= 2 && units <= 4 ? few : many;
}

// Элементы гаснут, и только потом вызывающий меняет список: таблица и сетка не перескакивают резко.
function fadeOut(elements) {
  if (REDUCED_MOTION.matches) {
    return Promise.resolve();
  }
  const animations = elements.map((element) => element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_DURATION, fill: 'forwards' }));
  return Promise.all(animations.map((animation) => animation.finished)).then(() => {
    animations.forEach((animation) => animation.cancel());
  });
}

function fadeIn(element) {
  if (!REDUCED_MOTION.matches) {
    element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_DURATION });
  }
}
