// Главная: параллакс первого экрана, калькулятор баллов, лента отзывов, подстановка формата в заявку.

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

// ---------- Калькулятор баллов ----------
// ЕГЭ: перевод первичных баллов в тестовые по шкале 2026 года, индекс массива это первичный балл.
// ОГЭ: оценка по сумме первичных. Обе шкалы сверить с ФИПИ перед запуском сайта.
const EGE_SCALE = [
  0, 3, 5, 8, 10, 12, 15, 17, 20, 22, 24, 27, 29, 32, 34, 36, 37, 39, 40, 42, 43, 45, 46, 48, 49, 51,
  52, 54, 55, 57, 58, 60, 61, 63, 64, 66, 67, 69, 70, 72, 73, 75, 78, 81, 83, 86, 89, 91, 94, 97, 100,
];
const OGE_GRADES = [
  { from: 29, grade: 5 },
  { from: 23, grade: 4 },
  { from: 15, grade: 3 },
  { from: 0, grade: 2 },
];

const CALC_EXAMS = {
  ege: {
    max: EGE_SCALE.length - 1,
    label: 'Тестовый балл',
    unit: 'из 100',
    result: (primary) => EGE_SCALE[primary],
    marks: [
      { at: 24, text: 'Аттестат: от 24 баллов' },
      { at: 36, text: 'Поступление в вуз: от 36 баллов' },
    ],
  },
  oge: {
    max: 33,
    label: 'Оценка',
    unit: '',
    result: (primary) => OGE_GRADES.find((step) => primary >= step.from).grade,
    marks: [
      { at: 15, text: 'Тройка: от 15 баллов' },
      { at: 23, text: 'Четвёрка: от 23 баллов' },
      { at: 29, text: 'Пятёрка: от 29 баллов' },
    ],
  },
};

function initCalc(root) {
  const range = root.querySelector('[data-calc-range]');
  const number = root.querySelector('[data-calc-number]');
  const maxLabel = root.querySelector('[data-calc-max]');
  const resultLabel = root.querySelector('[data-calc-result-label]');
  const value = root.querySelector('[data-calc-value]');
  const unit = root.querySelector('[data-calc-unit]');
  const marks = root.querySelector('[data-calc-marks]');
  let exam = CALC_EXAMS[root.querySelector('input[name="calc-exam"]:checked').value];

  const render = (primary) => {
    const score = exam.result(primary);
    range.value = primary;
    number.value = primary;
    range.style.setProperty('--fill', `${(primary / exam.max) * 100}%`);
    value.textContent = score;
    // Отметки сравниваются с тем, что в них написано: у ЕГЭ это тестовый балл, у ОГЭ первичный.
    const compared = exam === CALC_EXAMS.ege ? score : primary;
    marks.querySelectorAll('.calc__mark').forEach((mark) => {
      mark.classList.toggle('calc__mark--ok', compared >= Number(mark.dataset.calcMark));
    });
  };

  const setExam = (key) => {
    exam = CALC_EXAMS[key];
    range.max = exam.max;
    number.max = exam.max;
    maxLabel.textContent = `из ${exam.max}`;
    resultLabel.textContent = exam.label;
    unit.textContent = exam.unit;
    marks.replaceChildren(...exam.marks.map((mark) => {
      const item = document.createElement('li');
      item.className = 'calc__mark';
      item.dataset.calcMark = mark.at;
      item.textContent = mark.text;
      return item;
    }));
    render(Math.min(Number(number.value) || 0, exam.max));
  };

  range.addEventListener('input', () => render(Number(range.value)));

  // Пока человек печатает, пустое поле не превращаем в 0, иначе цифру не стереть.
  number.addEventListener('input', () => {
    if (number.value === '') {
      return;
    }
    const primary = Math.max(0, Math.min(exam.max, Math.round(Number(number.value)) || 0));
    render(primary);
  });
  number.addEventListener('blur', () => {
    if (number.value === '') {
      render(0);
    }
  });

  root.addEventListener('change', (event) => {
    if (event.target.name === 'calc-exam') {
      setExam(event.target.value);
    }
  });

  setExam(root.querySelector('input[name="calc-exam"]:checked').value);
}

document.querySelectorAll('[data-calc]').forEach(initCalc);

// ---------- Отзывы ----------
// Лента листается пальцем; стрелки на компьютере сдвигают её на одну карточку.
const reviews = document.querySelector('[data-reviews]');

if (reviews) {
  const prev = document.querySelector('[data-reviews-prev]');
  const next = document.querySelector('[data-reviews-next]');
  const step = () => reviews.firstElementChild.getBoundingClientRect().width
    + parseFloat(getComputedStyle(reviews).columnGap || 0);
  const syncArrows = () => {
    prev.disabled = reviews.scrollLeft <= 1;
    next.disabled = reviews.scrollLeft + reviews.clientWidth >= reviews.scrollWidth - 1;
  };
  const behavior = REDUCED_MOTION.matches ? 'auto' : 'smooth';
  prev.addEventListener('click', () => reviews.scrollBy({ left: -step(), behavior }));
  next.addEventListener('click', () => reviews.scrollBy({ left: step(), behavior }));
  reviews.addEventListener('scroll', syncArrows, { passive: true });
  window.addEventListener('resize', syncArrows);
  syncArrows();
}

// ---------- Заявка ----------
// Кнопка «Записаться» у формата или экзамена открывает окно заявки с уже выбранным вариантом.
const leadModal = document.getElementById('lead-modal');

document.addEventListener('click', (event) => {
  const opener = event.target.closest('[data-sheet-open="lead-modal"]');
  if (!opener || !leadModal) {
    return;
  }
  if (opener.dataset.leadFormat) {
    leadModal.querySelector('select[name="format"]').value = opener.dataset.leadFormat;
  }
  if (opener.dataset.leadExam) {
    leadModal.querySelector(`input[name="exam"][value="${opener.dataset.leadExam}"]`).checked = true;
  }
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

  document.querySelectorAll('main .section').forEach((section) => {
    const items = section.querySelectorAll('.section__head, .section__lead, .format-card, .plan-card, .exam-card, .about__photo, .about__body, .calc__intro, .calc__panel, .review-shot, .lead__intro, .lead__form');
    items.forEach((item, index) => {
      item.classList.add('reveal');
      item.style.setProperty('--reveal-delay', `${Math.min(index, 5) * REVEAL_STEP}s`);
      revealObserver.observe(item);
    });
  });
}
