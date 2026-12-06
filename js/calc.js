// Калькулятор баллов ОГЭ и ЕГЭ по русскому: ввод по заданиям и критериям или суммой первичных баллов.
// Данные 2026 года:
// - ЕГЭ: задания 1-26 по 1 баллу, 8 и 22 до 2 (тест до 28), сочинение К1-К10 до 22, всего 50. Критерии и веса
//   из методических рекомендаций ФИПИ 2026. Шкала перевода совпадает с опорными точками решений комиссии
//   Рособрнадзора (10 = 24, 15 = 36, 40 = 73, 50 = 100). Пороги: 24 аттестат, 36 общий минимум для вуза,
//   40 вузы Минобрнауки (приказ от 14.11.2025 № 881).
// - ОГЭ: изложение ИК1-ИК3 до 6, задания 2-12 по 1 баллу, сочинение СК1-СК4 до 7, грамотность ГК1-ГК4 и ФК1
//   до 13, всего 37. Оценки по письму Рособрнадзора от 18.02.2026 № 04-44: 3 от 15, 4 от 26 (из них от 6
//   за грамотность ГК1-ГК4), 5 от 33 (от 9 за грамотность), профильный класс от 28.
// Перед запуском сайта сверить с документами следующего года.

// Индекс массива это первичный балл. Копия лежит в tools/build-pages.py (таблица на странице калькулятора).
const EGE_SCALE = [
  0, 3, 5, 8, 10, 12, 15, 17, 20, 22, 24, 27, 29, 32, 34, 36, 37, 39, 40, 42, 43, 45, 46, 48, 49, 51,
  52, 54, 55, 57, 58, 60, 61, 63, 64, 66, 67, 69, 70, 72, 73, 75, 78, 81, 83, 86, 89, 91, 94, 97, 100,
];
// Следующая цель после порогов: круглые тестовые баллы, к которым обычно стремятся.
const EGE_TARGETS = [24, 36, 40, 50, 60, 70, 80, 90, 100];

const OGE_GRADES = [
  { from: 33, grade: 5, literacy: 9, name: 'пятёрки' },
  { from: 26, grade: 4, literacy: 6, name: 'четвёрки' },
  { from: 15, grade: 3, literacy: 0, name: 'тройки' },
];
const OGE_LITERACY_MAX = 12;

function taskRange(first, last, doubled = []) {
  const tasks = [];
  for (let number = first; number <= last; number += 1) {
    tasks.push({ code: String(number), max: doubled.includes(number) ? 2 : 1 });
  }
  return tasks;
}

const CALC_EXAMS = {
  ege: {
    lead: 'ЕГЭ',
    max: 50,
    resultLabel: 'Тестовый балл',
    unit: 'из 100',
    groups: [
      { title: 'Тестовая часть', note: 'задания 1-26', type: 'tasks', items: taskRange(1, 26, [8, 22]) },
      {
        title: 'Сочинение',
        note: 'задание 27',
        type: 'criteria',
        // Без позиции автора (К1) комментарий и своё отношение не засчитываются.
        zeroIfFirstZero: ['К2', 'К3'],
        zeroNote: 'Без позиции автора К2 и К3 не засчитываются',
        items: [
          { code: 'К1', name: 'Позиция автора', max: 1 },
          { code: 'К2', name: 'Комментарий', max: 3 },
          { code: 'К3', name: 'Своё отношение', max: 2 },
          { code: 'К4', name: 'Фактическая точность', max: 1 },
          { code: 'К5', name: 'Логичность', max: 2 },
          { code: 'К6', name: 'Этика', max: 1 },
          { code: 'К7', name: 'Орфография', max: 3 },
          { code: 'К8', name: 'Пунктуация', max: 3 },
          { code: 'К9', name: 'Грамматика', max: 3 },
          { code: 'К10', name: 'Речь', max: 3 },
        ],
      },
    ],
    thresholds: [
      { primary: 10, score: 24, text: 'Аттестат' },
      { primary: 15, score: 36, text: 'Поступление в вуз' },
      { primary: 18, score: 40, text: 'Вузы Минобрнауки' },
    ],
  },
  oge: {
    lead: 'ОГЭ',
    max: 37,
    resultLabel: 'Оценка',
    unit: '',
    groups: [
      {
        title: 'Изложение',
        note: 'задание 1',
        type: 'criteria',
        items: [
          { code: 'ИК1', name: 'Содержание', max: 2 },
          { code: 'ИК2', name: 'Сжатие текста', max: 2 },
          { code: 'ИК3', name: 'Логичность', max: 2 },
        ],
      },
      { title: 'Тестовая часть', note: 'задания 2-12', type: 'tasks', items: taskRange(2, 12) },
      {
        title: 'Сочинение',
        note: 'задание 13',
        type: 'criteria',
        items: [
          { code: 'СК1', name: 'Ответ на вопрос', max: 1 },
          { code: 'СК2', name: 'Примеры', max: 3 },
          { code: 'СК3', name: 'Логичность', max: 2 },
          { code: 'СК4', name: 'Композиция', max: 1 },
        ],
      },
      {
        title: 'Грамотность',
        note: 'изложение и сочинение',
        type: 'criteria',
        items: [
          { code: 'ГК1', name: 'Орфография', max: 3, literacy: true },
          { code: 'ГК2', name: 'Пунктуация', max: 3, literacy: true },
          { code: 'ГК3', name: 'Грамматика', max: 3, literacy: true },
          { code: 'ГК4', name: 'Речь', max: 3, literacy: true },
          { code: 'ФК1', name: 'Фактическая точность', max: 1 },
        ],
      },
    ],
    thresholds: [
      { primary: 15, grade: 3, text: 'Тройка' },
      { primary: 26, grade: 4, text: 'Четвёрка' },
      { primary: 28, text: 'Профильный класс' },
      { primary: 33, grade: 5, text: 'Пятёрка' },
    ],
  },
};

const MINUS_ICON = '<svg class="icon icon--s" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>';

function primaryWord(count) {
  return plural(count, 'первичного балла', 'первичных баллов', 'первичных баллов');
}

// Оценка ОГЭ: сумма даёт ступень, грамотность может её снизить (письмо Рособрнадзора № 04-44).
function ogeGrade(primary, literacy) {
  const step = OGE_GRADES.find((item) => primary >= item.from && literacy >= item.literacy);
  return step ? step.grade : 2;
}

function egeNext(primary) {
  const score = EGE_SCALE[primary];
  const target = EGE_TARGETS.find((value) => value > score);
  if (!target) {
    return 'Максимальный балл';
  }
  const need = EGE_SCALE.findIndex((value) => value >= target) - primary;
  return `До ${target} баллов не хватает ${need} ${primaryWord(need)}`;
}

function ogeNext(primary, grade) {
  if (grade === 5) {
    const need = CALC_EXAMS.oge.max - primary;
    return need ? `До максимума ${need} ${plural(need, 'балл', 'балла', 'баллов')}` : 'Максимальный балл';
  }
  const next = OGE_GRADES.find((item) => item.grade === grade + 1);
  if (primary >= next.from) {
    return `Для ${next.name} нужно от ${next.literacy} баллов за грамотность`;
  }
  const need = next.from - primary;
  return `До ${next.name} не хватает ${need} ${plural(need, 'балла', 'баллов', 'баллов')}`;
}

// Начальные значения: всё на максимуме, человек снимает задания с ошибкой.
function fullValues(exam) {
  return exam.groups.map((group) => group.items.map((item) => item.max));
}

function initCalc(root) {
  const groupsBox = root.querySelector('[data-calc-groups]');
  const sumBox = root.querySelector('[data-calc-sum]');
  const range = root.querySelector('[data-calc-range]');
  const number = root.querySelector('[data-calc-number]');
  const literacyRow = root.querySelector('[data-calc-literacy-row]');
  const literacyInput = root.querySelector('[data-calc-literacy]');
  const out = {
    label: root.querySelector('[data-calc-result-label]'),
    value: root.querySelector('[data-calc-value]'),
    unit: root.querySelector('[data-calc-unit]'),
    primary: root.querySelector('[data-calc-primary]'),
    fill: root.querySelector('[data-calc-fill]'),
    ticks: root.querySelector('[data-calc-ticks]'),
    thresholds: root.querySelector('[data-calc-thresholds]'),
    next: root.querySelector('[data-calc-next]'),
    parts: root.querySelector('[data-calc-parts]'),
    lead: root.querySelector('[data-calc-lead]'),
    dockValue: root.querySelector('[data-calc-dock-value]'),
    dockLabel: root.querySelector('[data-calc-dock-label]'),
  };

  const state = {
    examKey: root.querySelector('input[name="calc-exam"]:checked').value,
    mode: root.querySelector('input[name="calc-mode"]:checked').value,
    values: { ege: fullValues(CALC_EXAMS.ege), oge: fullValues(CALC_EXAMS.oge) },
    sum: { ege: CALC_EXAMS.ege.max, oge: CALC_EXAMS.oge.max },
    literacy: OGE_LITERACY_MAX,
  };
  const exam = () => CALC_EXAMS[state.examKey];

  // Учтённое значение критерия: правило «К1 = 0» обнуляет зависимые, но выбор человека помним.
  function effective(groupIndex, itemIndex) {
    const group = exam().groups[groupIndex];
    const values = state.values[state.examKey][groupIndex];
    if (group.zeroIfFirstZero && values[0] === 0 && group.zeroIfFirstZero.includes(group.items[itemIndex].code)) {
      return 0;
    }
    return values[itemIndex];
  }

  function totals() {
    let primary = 0;
    let literacy = 0;
    const parts = exam().groups.map((group, groupIndex) => {
      let sum = 0;
      let max = 0;
      group.items.forEach((item, itemIndex) => {
        const value = effective(groupIndex, itemIndex);
        sum += value;
        max += item.max;
        if (item.literacy) {
          literacy += value;
        }
      });
      primary += sum;
      return { title: group.title, sum, max };
    });
    return { primary, literacy, parts };
  }

  // ---------- Разметка групп ----------
  function taskButton(item, groupIndex, itemIndex) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'score-calc__task';
    button.dataset.group = groupIndex;
    button.dataset.item = itemIndex;
    button.innerHTML = `<span class="score-calc__task-num">${item.code}</span>`
      + `<span class="score-calc__task-dots">${'<span class="score-calc__task-dot"></span>'.repeat(item.max)}</span>`;
    return button;
  }

  function criterionRow(item, groupIndex, itemIndex) {
    const row = document.createElement('li');
    row.className = 'score-calc__criterion';
    const name = `calc-${state.examKey}-${item.code}`;
    const options = [];
    for (let value = 0; value <= item.max; value += 1) {
      options.push(`<label class="score-calc__point"><input class="score-calc__point-input" type="radio" name="${name}" value="${value}" data-group="${groupIndex}" data-item="${itemIndex}"><span class="score-calc__point-label">${value}</span></label>`);
    }
    row.innerHTML = `<span class="score-calc__criterion-name" id="${name}"><span class="score-calc__criterion-code">${item.code}</span>${item.name}</span>`
      + `<span class="score-calc__points" role="radiogroup" aria-labelledby="${name}">${options.join('')}</span>`;
    return row;
  }

  function buildGroups() {
    groupsBox.replaceChildren(...exam().groups.map((group, groupIndex) => {
      const box = document.createElement('section');
      box.className = 'score-calc__group';
      box.innerHTML = '<div class="score-calc__group-head">'
        + `<h3 class="score-calc__group-title">${group.title}</h3>`
        + `<span class="score-calc__group-note">${group.note}</span>`
        + '<span class="score-calc__group-count" data-calc-count></span>'
        + '</div>';
      if (group.type === 'tasks') {
        const head = box.firstElementChild;
        head.insertAdjacentHTML('afterend', '<div class="score-calc__group-bar">'
          + `<button class="button button--text score-calc__action" type="button" data-calc-all="${groupIndex}">Все верно</button>`
          + `<button class="button button--text score-calc__action" type="button" data-calc-none="${groupIndex}">Очистить</button>`
          + '</div>');
        const grid = document.createElement('div');
        grid.className = 'score-calc__tasks';
        grid.append(...group.items.map((item, itemIndex) => taskButton(item, groupIndex, itemIndex)));
        box.append(grid);
      } else {
        const list = document.createElement('ul');
        list.className = 'score-calc__criteria';
        list.append(...group.items.map((item, itemIndex) => criterionRow(item, groupIndex, itemIndex)));
        box.append(list);
        if (group.zeroNote) {
          box.insertAdjacentHTML('beforeend', `<p class="score-calc__note" data-calc-zero-note hidden>${group.zeroNote}</p>`);
        }
      }
      return box;
    }));
  }

  // Состояние кнопок и радиокнопок по значениям, без пересборки разметки.
  function paintGroups() {
    exam().groups.forEach((group, groupIndex) => {
      const box = groupsBox.children[groupIndex];
      let sum = 0;
      let max = 0;
      group.items.forEach((item, itemIndex) => {
        const value = effective(groupIndex, itemIndex);
        sum += value;
        max += item.max;
        if (group.type === 'tasks') {
          const button = box.querySelector(`[data-item="${itemIndex}"]`);
          button.classList.toggle('score-calc__task--full', value === item.max);
          button.classList.toggle('score-calc__task--part', value > 0 && value < item.max);
          button.setAttribute('aria-label', `Задание ${item.code}: ${value} из ${item.max}`);
          return;
        }
        const locked = Boolean(group.zeroIfFirstZero) && group.zeroIfFirstZero.includes(item.code)
          && effective(groupIndex, 0) === 0;
        // Бледность строки по классу, а не по :disabled + подпись: WebKit после снятия disabled
        // оставляет подписям старый стиль, и К2, К3 выглядят заблокированными.
        box.querySelectorAll('.score-calc__criterion')[itemIndex].classList.toggle('score-calc__criterion--locked', locked);
        box.querySelectorAll(`input[data-item="${itemIndex}"]`).forEach((input) => {
          input.checked = Number(input.value) === value;
          input.disabled = locked;
        });
      });
      box.querySelector('[data-calc-count]').textContent = `${sum} из ${max}`;
      const zeroNote = box.querySelector('[data-calc-zero-note]');
      if (zeroNote) {
        zeroNote.hidden = effective(groupIndex, 0) !== 0;
      }
    });
  }

  // ---------- Итог ----------
  function renderResult() {
    const current = exam();
    const byTasks = state.mode === 'tasks';
    const counted = byTasks ? totals() : { primary: state.sum[state.examKey], literacy: state.literacy, parts: [] };
    const { primary, literacy } = counted;
    const isEge = state.examKey === 'ege';
    // Суммой грамотность вводят отдельно, и она может оказаться больше всей суммы: такую не учитываем.
    const score = isEge ? EGE_SCALE[primary] : ogeGrade(primary, Math.min(literacy, primary));

    out.label.textContent = current.resultLabel;
    out.value.textContent = score;
    out.unit.textContent = current.unit;
    out.primary.textContent = `Первичный балл: ${primary} из ${current.max}`;
    out.fill.style.setProperty('--fill', `${(primary / current.max) * 100}%`);
    out.dockValue.textContent = score;
    out.dockLabel.textContent = isEge ? `из 100 · первичный ${primary}` : `оценка · первичный ${primary}`;

    current.thresholds.forEach((threshold, index) => {
      const reached = threshold.grade ? score >= threshold.grade : primary >= threshold.primary;
      out.thresholds.children[index].classList.toggle('score-calc__threshold--ok', reached);
    });
    out.next.textContent = isEge ? egeNext(primary) : ogeNext(primary, score);

    out.parts.hidden = !byTasks;
    if (byTasks) {
      out.parts.replaceChildren(...counted.parts.map((part) => {
        const item = document.createElement('li');
        item.className = 'score-calc__part';
        item.innerHTML = `<span class="score-calc__part-name">${part.title}</span><span class="score-calc__part-value">${part.sum} из ${part.max}</span>`;
        return item;
      }));
    }

    // Таблица шкалы на странице калькулятора подсвечивает текущий первичный балл ЕГЭ.
    document.querySelectorAll('[data-scale-primary]').forEach((cell) => {
      cell.classList.toggle('scale__cell--current', isEge && Number(cell.dataset.scalePrimary) === primary);
    });
  }

  function renderThresholds() {
    const current = exam();
    out.thresholds.replaceChildren(...current.thresholds.map((threshold) => {
      const item = document.createElement('li');
      item.className = 'score-calc__threshold';
      const from = threshold.score ? `от ${threshold.score} баллов` : `от ${threshold.primary} ${plural(threshold.primary, 'балла', 'баллов', 'баллов')}`;
      item.innerHTML = '<svg class="icon icon--s score-calc__threshold-icon" aria-hidden="true"><use href="#i-check"></use></svg>'
        + `<span class="score-calc__threshold-name">${threshold.text}</span><span class="score-calc__threshold-from">${from}</span>`;
      return item;
    }));
    out.ticks.replaceChildren(...current.thresholds.map((threshold) => {
      const tick = document.createElement('span');
      tick.className = 'score-calc__tick';
      tick.style.setProperty('--at', `${(threshold.primary / current.max) * 100}%`);
      return tick;
    }));
  }

  // ---------- Ввод суммой ----------
  function paintSum() {
    const max = exam().max;
    const primary = state.sum[state.examKey];
    range.max = max;
    number.max = max;
    range.value = primary;
    number.value = primary;
    range.style.setProperty('--fill', `${(primary / max) * 100}%`);
    root.querySelector('[data-calc-max]').textContent = `из ${max}`;
    literacyRow.hidden = state.examKey !== 'oge';
    literacyInput.value = state.literacy;
  }

  function clampInt(value, max) {
    return Math.max(0, Math.min(max, Math.round(Number(value)) || 0));
  }

  function setSum(value) {
    state.sum[state.examKey] = clampInt(value, exam().max);
    paintSum();
    renderResult();
  }

  function setLiteracy(value) {
    state.literacy = clampInt(value, OGE_LITERACY_MAX);
    literacyInput.value = state.literacy;
    renderResult();
  }

  // ---------- Переключения ----------
  function showExam() {
    out.lead.dataset.leadExam = exam().lead;
    buildGroups();
    renderThresholds();
    paintGroups();
    paintSum();
    renderResult();
  }

  function showMode() {
    const byTasks = state.mode === 'tasks';
    // Перешли к сумме: подставляем то, что насчитали по заданиям, чтобы не начинать с нуля.
    if (!byTasks) {
      const counted = totals();
      state.sum[state.examKey] = counted.primary;
      state.literacy = counted.literacy;
      paintSum();
    }
    groupsBox.hidden = !byTasks;
    sumBox.hidden = byTasks;
    renderResult();
  }

  root.addEventListener('change', (event) => {
    const { target } = event;
    if (target.name === 'calc-exam') {
      state.examKey = target.value;
      showExam();
      if (state.mode === 'sum') {
        showMode();
      }
    } else if (target.name === 'calc-mode') {
      state.mode = target.value;
      showMode();
    } else if (target.matches('.score-calc__point-input')) {
      state.values[state.examKey][target.dataset.group][target.dataset.item] = Number(target.value);
      paintGroups();
      renderResult();
    }
  });

  root.addEventListener('click', (event) => {
    const task = event.target.closest('.score-calc__task');
    if (task) {
      // Нажатие снимает балл: 2 → 1 → 0 → снова максимум.
      const group = exam().groups[task.dataset.group];
      const values = state.values[state.examKey][task.dataset.group];
      const value = values[task.dataset.item];
      values[task.dataset.item] = value === 0 ? group.items[task.dataset.item].max : value - 1;
      paintGroups();
      renderResult();
      return;
    }
    const all = event.target.closest('[data-calc-all]');
    const none = event.target.closest('[data-calc-none]');
    if (all || none) {
      const groupIndex = Number((all || none).dataset[all ? 'calcAll' : 'calcNone']);
      state.values[state.examKey][groupIndex] = exam().groups[groupIndex].items.map((item) => (all ? item.max : 0));
      paintGroups();
      renderResult();
      return;
    }
    const step = event.target.closest('[data-calc-step]');
    if (step) {
      const delta = Number(step.dataset.calcStep);
      if (step.dataset.calcTarget === 'literacy') {
        setLiteracy(state.literacy + delta);
      } else {
        setSum(state.sum[state.examKey] + delta);
      }
    }
  });

  range.addEventListener('input', () => setSum(range.value));

  // Пока человек печатает, пустое поле не превращаем в 0, иначе цифру не стереть.
  number.addEventListener('input', () => {
    if (number.value !== '') {
      state.sum[state.examKey] = clampInt(number.value, exam().max);
      range.value = state.sum[state.examKey];
      range.style.setProperty('--fill', `${(state.sum[state.examKey] / exam().max) * 100}%`);
      renderResult();
    }
  });
  number.addEventListener('blur', () => setSum(number.value));
  literacyInput.addEventListener('input', () => {
    if (literacyInput.value !== '') {
      state.literacy = clampInt(literacyInput.value, OGE_LITERACY_MAX);
      renderResult();
    }
  });
  literacyInput.addEventListener('blur', () => setLiteracy(literacyInput.value));

  // Полоса с итогом внизу экрана на телефоне прячется, когда сама карточка итога на виду.
  const dock = root.querySelector('[data-calc-dock]');
  const resultCard = root.querySelector('[data-calc-result]');

  // Прилипшая карточка выше окна обрезана снизу, и кнопку не достать: тогда она едет вместе со страницей.
  // Высота меняется со сменой экзамена, поэтому следим и за карточкой, и за окном.
  function fitResult() {
    // Отступ прилипания (top в pages.css); у static-карточки top уже не прочитать.
    const gap = parseFloat(getComputedStyle(resultCard).getPropertyValue('--space-l')) || 0;
    resultCard.classList.toggle('score-calc__result--free', resultCard.offsetHeight + gap * 2 > window.innerHeight);
  }
  if ('ResizeObserver' in window) {
    new ResizeObserver(fitResult).observe(resultCard);
  }
  window.addEventListener('resize', fitResult);
  if (dock && 'IntersectionObserver' in window) {
    let resultNear = false;
    let modeLow = false;
    const updateDock = () => dock.classList.toggle('score-calc__dock--hidden', resultNear || modeLow);

    // Запас снизу: полоса уходит раньше, чем доедет до последней строки ввода и накроет её.
    new IntersectionObserver(([entry]) => {
      resultNear = entry.isIntersecting;
      updateDock();
    }, { rootMargin: '0px 0px 120px 0px' }).observe(resultCard);

    // Пока переключатель режима не поднялся выше полосы, ввод ещё не начат, и полоса легла бы прямо на него.
    const mode = root.querySelector('.score-calc__mode');
    new IntersectionObserver(([entry]) => {
      modeLow = entry.boundingClientRect.bottom > entry.rootBounds.bottom;
      updateDock();
    }, { rootMargin: '0px 0px -96px 0px', threshold: [0, 1] }).observe(mode);
  }

  showExam();
  showMode();
}

document.querySelectorAll('[data-calc]').forEach(initCalc);
