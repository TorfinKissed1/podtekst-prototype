// Страницы сайта: параллакс первого экрана, подстановка формата в заявку, появление блоков.
// Калькулятор баллов в js/calc.js.

// ---------- Первый экран ----------
// Слои сцены сдвигаются за мышью на разную глубину (--depth в разметке). На тач-экранах и при
// просьбе системы убрать движение сцена стоит.
const heroScene = document.querySelector('[data-hero-scene]');
const HERO_SHIFT = 14;

if (heroScene && window.matchMedia('(hover: hover)').matches && !REDUCED_MOTION.matches) {
  const hero = heroScene.closest('.hero');
  let frame = 0;
  hero.addEventListener('pointermove', (event) => {
    if (frame) {
      return;
    }
    frame = requestAnimationFrame(() => {
      frame = 0;
      const box = hero.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      heroScene.style.setProperty('--shift-x', `${(x * HERO_SHIFT).toFixed(1)}px`);
      heroScene.style.setProperty('--shift-y', `${(y * HERO_SHIFT).toFixed(1)}px`);
    });
  });
  hero.addEventListener('pointerleave', () => {
    heroScene.style.setProperty('--shift-x', '0px');
    heroScene.style.setProperty('--shift-y', '0px');
  });
}

// ---------- Заявка ----------
// Кнопка «Записаться» у формата или экзамена открывает окно заявки с уже выбранным вариантом.
// Кнопка без своего варианта возвращает выбор страницы по умолчанию: иначе «Записаться на пробное»
// после «Записаться» в группу открыло бы заявку в группу.
const leadModal = document.getElementById('lead-modal');

function pickLeadOption(name, value) {
  leadModal.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
    input.checked = value ? input.value === value : input.defaultChecked;
  });
}

document.addEventListener('click', (event) => {
  const opener = event.target.closest('[data-sheet-open="lead-modal"]');
  if (!opener || !leadModal) {
    return;
  }
  pickLeadOption('format', opener.dataset.leadFormat);
  pickLeadOption('exam', opener.dataset.leadExam);
});

// ---------- Появление секций ----------
// Заголовок и карточки секции проявляются по очереди, когда секция доезжает до экрана.
if (!REDUCED_MOTION.matches && 'IntersectionObserver' in window) {
  const REVEAL_STEP = 0.08;
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('reveal--shown');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -10% 0px' });

  // Сетки карточек проявляются целиком, а не по карточке: на телефоне это ленты, и карточка за краем
  // ленты оставалась бы сдвинутой вниз, давая ленте вертикальную прокрутку, которая съедает колесо мыши.
  document.querySelectorAll('main .section').forEach((section) => {
    const items = section.querySelectorAll('.section__head, .section__lead, .home-formats__image, .reviews-filter, .formats, .plans, .exams, .parts, .steps, .results, .reviews, .scales, .about__photo, .about__body, .score-calc__body, .lead__intro, .lead__form');
    items.forEach((item, index) => {
      item.classList.add('reveal');
      item.style.setProperty('--reveal-delay', `${Math.min(index, 5) * REVEAL_STEP}s`);
      revealObserver.observe(item);
    });
  });
}
