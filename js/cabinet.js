// Кабинет ученика на тестовых данных. Каждый раздел ищет свою разметку и без неё ничего не делает,
// поэтому файл один на все страницы кабинета. Отправка форм здесь только показывает результат:
// на сайте те же действия уходят на сервер.

// Окно подтверждения (sheet--dialog) на телефоне лист снизу, на компьютере окно по центру. Свайп за
// заголовок (js/swipe.js) нужен только листу, мышью окно по центру тянуть незачем.
const SHEET_AS_WINDOW = window.matchMedia('(min-width: 769px)');
document.querySelectorAll('.sheet--dialog').forEach((dialog) => {
  dialog.addEventListener('pointerdown', (event) => {
    if (SHEET_AS_WINDOW.matches) {
      event.stopPropagation();
    }
  });
});

function cabinetIcon(name, extraClass = '') {
  return `<svg class="icon icon--s ${extraClass}" aria-hidden="true"><use href="#${name}"></use></svg>`;
}

// Раскрытие высотой задано в CSS через grid-template-rows, здесь только класс и aria-expanded.
function toggleOpen(block, button, openClass) {
  const open = !block.classList.contains(openClass);
  block.classList.toggle(openClass, open);
  button.setAttribute('aria-expanded', String(open));
}

/* ============ Курс: темы ============ */
document.addEventListener('click', (event) => {
  const toggle = event.target.closest('[data-topic-toggle]');
  if (toggle) {
    toggleOpen(toggle.closest('[data-topic]'), toggle, 'topic--open');
  }
});

/* ============ Урок: заглушка плеера ============ */
const player = document.querySelector('[data-player]');
if (player) {
  const timeNode = player.querySelector('[data-player-time]');
  const button = player.querySelector('[data-player-toggle]');
  let seconds = 0;
  let interval = 0;

  button.addEventListener('click', () => {
    const playing = player.classList.toggle('player--playing');
    button.setAttribute('aria-label', playing ? 'Пауза' : 'Смотреть видео');
    if (!playing) {
      window.clearInterval(interval);
      return;
    }
    interval = window.setInterval(() => {
      seconds += 1;
      timeNode.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    }, 1000);
  });
}

/* ============ Тест с автопроверкой ============ */
const testForm = document.querySelector('[data-test]');
if (testForm) {
  const questions = [...testForm.querySelectorAll('[data-question]')];
  const result = testForm.querySelector('[data-test-result]');
  const bar = testForm.querySelector('[data-test-bar]');

  // Ответ ученика: значение выбранного варианта или введённые буквы без пробелов, ё приравнена к е.
  const answerOf = (question) => {
    const chosen = question.querySelector('.option__input:checked');
    if (chosen) {
      return chosen.value;
    }
    const input = question.querySelector('.question__input');
    return input ? input.value.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, '') : '';
  };

  const firstControl = (question) => question.querySelector('.option__input, .question__input');

  const markQuestion = (question) => {
    const right = answerOf(question) === question.dataset.answer;
    question.classList.add('question--checked', right ? 'question--correct' : 'question--wrong');
    question.querySelectorAll('.option').forEach((option) => {
      const input = option.querySelector('.option__input');
      if (input.value === question.dataset.answer) {
        option.classList.add('option--right');
      } else if (input.checked) {
        option.classList.add('option--wrong');
      }
    });
    question.querySelectorAll('input').forEach((input) => {
      input.disabled = true;
    });
    const verdict = document.createElement('span');
    verdict.className = 'question__verdict';
    verdict.innerHTML = right ? `${cabinetIcon('i-check')}Верно` : `${cabinetIcon('i-close')}Ошибка`;
    question.querySelector('.question__top').append(verdict);
    return right;
  };

  testForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const unanswered = questions.filter((question) => !answerOf(question));
    questions.forEach((question) => {
      if (unanswered.includes(question)) {
        markFormError(firstControl(question), 'Ответьте на вопрос');
      } else {
        hideFormError(firstControl(question));
      }
    });
    if (unanswered.length) {
      unanswered[0].scrollIntoView({ block: 'center', behavior: REDUCED_MOTION.matches ? 'auto' : 'smooth' });
      return;
    }
    const rightCount = questions.map(markQuestion).filter(Boolean).length;
    testForm.querySelector('[data-test-score]').textContent = `${rightCount} из ${questions.length}`;
    bar.hidden = true;
    result.hidden = false;
  });

  // Выбор варианта снимает ошибку «Ответьте на вопрос» так же, как исправленное поле.
  testForm.addEventListener('change', (event) => {
    if (event.target.matches('.option__input')) {
      hideFormError(firstControl(event.target.closest('[data-question]')));
    }
  });

  testForm.querySelector('[data-test-reset]').addEventListener('click', () => {
    testForm.reset();
    questions.forEach((question) => {
      question.classList.remove('question--checked', 'question--correct', 'question--wrong');
      question.querySelectorAll('.option').forEach((option) => option.classList.remove('option--right', 'option--wrong'));
      question.querySelectorAll('input').forEach((input) => {
        input.disabled = false;
      });
      question.querySelector('.question__verdict').remove();
    });
    result.hidden = true;
    bar.hidden = false;
    fadeIn(bar);
    questions[0].scrollIntoView({ block: 'start', behavior: REDUCED_MOTION.matches ? 'auto' : 'smooth' });
  });
}

/* ============ Сочинения ============ */
const essayForm = document.querySelector('[data-essay-form]');
if (essayForm) {
  const panels = [...essayForm.querySelectorAll('[data-essay-panel]')];
  const fileInput = essayForm.querySelector('[data-essay-file]');
  const fileName = essayForm.querySelector('[data-essay-file-name]');
  const textArea = essayForm.elements.text;
  const list = document.querySelector('[data-essays]');
  const empty = document.querySelector('[data-essays-empty]');

  fileInput.dataset.errorRequired = 'Прикрепите файл';

  // Обязательно только поле видимой панели: иначе скрытое пустое остановит отправку.
  const setMode = (mode) => {
    const current = panels.find((panel) => !panel.hidden);
    const next = panels.find((panel) => panel.dataset.essayPanel === mode);
    textArea.required = mode === 'text';
    fileInput.required = mode === 'file';
    if (current === next) {
      return;
    }
    fadeOut([current]).then(() => {
      current.hidden = true;
      next.hidden = false;
      fadeIn(next);
    });
  };

  essayForm.addEventListener('change', (event) => {
    if (event.target.matches('[data-essay-mode]')) {
      setMode(event.target.value);
    }
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    fileName.textContent = file ? file.name : 'Прикрепить файл';
    fileName.classList.toggle('dropzone__name', Boolean(file));
    fileInput.closest('.dropzone').classList.toggle('dropzone--active', Boolean(file));
  });

  document.addEventListener('submit', (event) => {
    if (event.target !== essayForm || event.defaultPrevented) {
      return;
    }
    event.preventDefault();
    const item = document.createElement('article');
    item.className = 'essay essay--new';
    item.innerHTML = `<div class="essay__head"><div class="essay__titles"><span class="essay__title"></span>`
      + `<span class="essay__meta">Отправлено сегодня</span></div><span class="badge">${cabinetIcon('i-clock')}На проверке</span></div>`;
    item.querySelector('.essay__title').textContent = essayForm.elements.topic.value.trim();
    list.prepend(item);
    list.hidden = false;
    empty.hidden = true;

    essayForm.reset();
    fileInput.dispatchEvent(new Event('change'));
    setMode('text');
  });

  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-essay-toggle]');
    if (toggle) {
      toggleOpen(toggle.closest('[data-essay]'), toggle, 'essay--open');
    }
  });

  list.hidden = !list.children.length;
  empty.hidden = Boolean(list.children.length);
}

/* ============ Консультации ============ */
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const WEEKDAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
// Свободные слоты на тестовых данных: по дню недели, в воскресенье приёма нет.
const CONSULT_SLOTS = {
  1: ['16:00', '18:00'],
  2: ['15:00', '17:00', '19:00'],
  3: [],
  4: ['16:00', '17:00'],
  5: ['15:00', '18:00', '19:00'],
  6: ['11:00', '12:00', '14:00'],
  0: [],
};
const CONSULT_DAYS = 12;
const CONSULT_MINUTES = 45;

const consultForm = document.querySelector('[data-consult-form]');
if (consultForm) {
  const daysNode = consultForm.querySelector('[data-consult-days]');
  const timesNode = consultForm.querySelector('[data-consult-times]');
  const records = document.querySelector('[data-records]');
  const empty = document.querySelector('[data-records-empty]');
  const dialog = document.getElementById('consult-confirm');
  // День в прототипе зафиксирован, чтобы записи на странице совпадали с расписанием.
  const today = new Date(2026, 11, 3);
  let pending = null;

  const chip = (name, value, labelHtml, disabled) => {
    const label = document.createElement('label');
    label.className = 'chip';
    label.innerHTML = `<input class="chip__input" type="radio" name="${name}" value="${value}"${disabled ? ' disabled' : ''}><span class="chip__label">${labelHtml}</span>`;
    return label;
  };

  const renderTimes = (dayIndex) => {
    const slots = daySlots[dayIndex];
    timesNode.replaceChildren(...slots.map((time) => chip('time', time, time, false)));
    timesNode.firstElementChild.querySelector('input').checked = true;
    fadeIn(timesNode);
  };

  const days = [];
  for (let offset = 1; offset <= CONSULT_DAYS; offset += 1) {
    days.push(new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset));
  }
  // Свои слоты у каждой даты: запись в субботу не должна занимать время в следующую субботу.
  const daySlots = days.map((date) => [...CONSULT_SLOTS[date.getDay()]]);
  const freeText = (count) => (count ? `${count} ${plural(count, 'слот', 'слота', 'слотов')}` : 'нет мест');

  daysNode.replaceChildren(...days.map((date, index) => {
    const free = daySlots[index].length;
    return chip('day', index, `<span class="chip__sub">${WEEKDAYS_SHORT[date.getDay()]}</span><span class="chip__big">${date.getDate()}</span><span class="chip__sub" data-day-free>${freeText(free)}</span>`, !free);
  }));

  const selectFirstFreeDay = () => {
    const firstFree = daysNode.querySelector('.chip__input:not(:disabled)');
    firstFree.checked = true;
    renderTimes(Number(firstFree.value));
  };
  selectFirstFreeDay();

  consultForm.addEventListener('change', (event) => {
    if (event.target.name === 'day') {
      renderTimes(Number(event.target.value));
    }
  });

  const endTime = (time) => {
    const [hours, minutes] = time.split(':').map(Number);
    const end = hours * 60 + minutes + CONSULT_MINUTES;
    return `${Math.floor(end / 60)}:${String(end % 60).padStart(2, '0')}`;
  };

  document.addEventListener('submit', (event) => {
    if (event.target !== consultForm || event.defaultPrevented) {
      return;
    }
    event.preventDefault();
    const dayIndex = Number(consultForm.elements.day.value);
    const date = days[dayIndex];
    const time = consultForm.elements.time.value;
    pending = { dayIndex, date, time, topic: consultForm.elements.topic.value.trim() };
    dialog.querySelector('[data-confirm-when]').textContent = `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}, ${time}-${endTime(time)}`;
    dialog.querySelector('[data-confirm-topic]').textContent = pending.topic;
    openSheet(dialog);
  });

  dialog.querySelector('[data-consult-confirm]').addEventListener('click', () => {
    const { dayIndex, date, time, topic } = pending;
    const record = document.createElement('article');
    record.className = 'record record--new';
    record.innerHTML = `<div class="record__date"><span class="record__day">${date.getDate()}</span><span class="record__month">${MONTHS_SHORT[date.getMonth()]}</span></div>`
      + '<div class="record__info"><span class="record__topic"></span><span class="record__time"></span></div>'
      + '<button class="button button--outline button--size_s record__cancel" type="button" data-record-cancel>Отменить</button>';
    record.querySelector('.record__topic').textContent = topic;
    record.querySelector('.record__time').textContent = `${WEEKDAYS[date.getDay()]}, ${time}-${endTime(time)}`;
    records.append(record);
    records.hidden = false;
    empty.hidden = true;
    // Занятый слот пропадает из выбора, как после записи на сайте.
    const slots = daySlots[dayIndex];
    slots.splice(slots.indexOf(time), 1);
    const dayInput = daysNode.querySelector(`.chip__input[value="${dayIndex}"]`);
    dayInput.closest('.chip').querySelector('[data-day-free]').textContent = freeText(slots.length);
    if (slots.length) {
      renderTimes(dayIndex);
    } else {
      dayInput.disabled = true;
      selectFirstFreeDay();
    }
    consultForm.elements.topic.value = '';
    closeSheet(dialog);
  });

  const cancelDialog = document.getElementById('record-cancel');
  let recordToCancel = null;

  records.addEventListener('click', (event) => {
    const cancel = event.target.closest('[data-record-cancel]');
    if (!cancel) {
      return;
    }
    recordToCancel = cancel.closest('.record');
    const day = recordToCancel.querySelector('.record__day').textContent;
    const month = MONTHS_GEN[MONTHS_SHORT.indexOf(recordToCancel.querySelector('.record__month').textContent)];
    const time = recordToCancel.querySelector('.record__time').textContent.toLowerCase();
    const topic = recordToCancel.querySelector('.record__topic').textContent;
    cancelDialog.querySelector('[data-cancel-what]').textContent = `${day} ${month}, ${time}. ${topic}`;
    openSheet(cancelDialog);
  });

  cancelDialog.querySelector('[data-cancel-confirm]').addEventListener('click', () => {
    // Второе нажатие, пока окно уезжает, удалило бы уже удалённую запись и спрятало весь список.
    if (cancelDialog.classList.contains('sheet--closing')) {
      return;
    }
    const record = recordToCancel;
    // Запись убираем, когда окно закрылось и вернуло фокус на её «Отменить»: иначе возврат придёт
    // на уже удалённую кнопку и фокус потеряется. Дальше фокус к соседней записи или к заголовку.
    cancelDialog.addEventListener('close', () => fadeOut([record]).then(() => {
      const neighbour = record.nextElementSibling || record.previousElementSibling;
      record.remove();
      if (neighbour) {
        neighbour.querySelector('[data-record-cancel]').focus();
        return;
      }
      records.hidden = true;
      empty.hidden = false;
      fadeIn(empty);
      document.getElementById('records-title').focus();
    }), { once: true });
    closeSheet(cancelDialog);
  });
}

/* ============ Подписка и оплата ============ */
const payDialog = document.getElementById('pay-done');
if (payDialog) {
  const history = document.querySelector('[data-history]');

  // На сайте здесь переход на страницу оплаты ЮKassa, а этот экран открывается после возврата с неё.
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-pay]');
    if (!button) {
      return;
    }
    const plan = button.closest('[data-plan]');
    payDialog.querySelector('[data-pay-what]').textContent = plan.dataset.plan;
    payDialog.querySelector('[data-pay-sum]').textContent = plan.dataset.price;

    const now = new Date(2026, 11, 3);
    const row = document.createElement('div');
    row.className = 'history__row history__row--new';
    row.innerHTML = `<span class="history__date">${now.getDate()} ${MONTHS_GEN[now.getMonth()]} ${now.getFullYear()}</span>`
      + '<span class="history__what"></span><span class="history__sum"></span>'
      + `<a class="button button--text history__receipt" href="#">${cabinetIcon('i-download')}Чек</a>`;
    row.querySelector('.history__what').textContent = plan.dataset.plan;
    row.querySelector('.history__sum').textContent = plan.dataset.price;
    history.prepend(row);

    openSheet(payDialog);
  });
}
