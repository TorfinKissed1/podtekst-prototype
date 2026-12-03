// Кабинет ученика и вход на тестовых данных. Каждый раздел ищет свою разметку и без неё ничего не делает,
// поэтому файл один на все страницы кабинета. Отправка форм здесь только показывает результат:
// на сайте те же действия уходят на сервер.

const CABINET_EMAIL_KEY = 'pod-tekst-email';

function cabinetIcon(name, extraClass = '') {
  return `<svg class="icon icon--s ${extraClass}" aria-hidden="true"><use href="#${name}"></use></svg>`;
}

// Раскрытие высотой задано в CSS через grid-template-rows, здесь только класс и aria-expanded.
function toggleOpen(block, button, openClass) {
  const open = !block.classList.contains(openClass);
  block.classList.toggle(openClass, open);
  button.setAttribute('aria-expanded', String(open));
}

/* ============ Вход: почта ============ */
const loginForm = document.querySelector('[data-login-form]');
if (loginForm) {
  // Слушатели форм висят на document после слушателя form-check.js: неверную форму он уже остановил.
  // На самой форме слушатель сработал бы раньше проверки.
  document.addEventListener('submit', (event) => {
    if (event.target === loginForm && !event.defaultPrevented) {
      sessionStorage.setItem(CABINET_EMAIL_KEY, loginForm.elements.email.value.trim());
    }
  });
}

/* ============ Вход: код из письма ============ */
const CODE_LENGTH = 6;
const RESEND_SECONDS = 59;
// Те же пороги на сайте считает сервер: 3 попытки на код, код живёт 10 минут, не больше 6 писем в час.
const CODE_ATTEMPTS = 3;
const CODE_LIFETIME_MS = 10 * 60 * 1000;
const CODE_SENDS_PER_HOUR = 6;
// В прототипе входит любой код, кроме этого: на нём видно ошибку и исчерпанные попытки.
const DEMO_WRONG_CODE = '000000';

const codeForm = document.querySelector('[data-code-form]');
if (codeForm) {
  const cells = [...codeForm.querySelectorAll('.code-cells__cell')];
  const emailNode = document.querySelector('[data-login-email]');
  const savedEmail = sessionStorage.getItem(CABINET_EMAIL_KEY);
  if (savedEmail) {
    emailNode.textContent = savedEmail;
  }

  // Вставка и автозаполнение кода из СМС-подсказки приходят одной строкой в первую ячейку.
  const spreadDigits = (startIndex, digits) => {
    let index = startIndex;
    for (const digit of digits) {
      if (index >= CODE_LENGTH) {
        break;
      }
      cells[index].value = digit;
      index += 1;
    }
    cells[Math.min(index, CODE_LENGTH - 1)].focus();
  };

  const codeValue = () => cells.map((cell) => cell.value).join('');

  cells.forEach((cell, index) => {
    cell.addEventListener('input', () => {
      const digits = cell.value.replace(/\D/g, '');
      cell.value = '';
      if (digits) {
        spreadDigits(index, digits);
      }
      if (codeValue().length === CODE_LENGTH) {
        hideFormError(cells[0]);
      }
    });

    cell.addEventListener('keydown', (event) => {
      if (event.key === 'Backspace' && !cell.value && index > 0) {
        cells[index - 1].value = '';
        cells[index - 1].focus();
        event.preventDefault();
      } else if (event.key === 'ArrowLeft' && index > 0) {
        cells[index - 1].focus();
      } else if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
        cells[index + 1].focus();
      }
    });

    cell.addEventListener('paste', (event) => {
      event.preventDefault();
      spreadDigits(index, event.clipboardData.getData('text').replace(/\D/g, ''));
    });
  });

  const submitButton = codeForm.querySelector('[type="submit"]');
  let attemptsLeft = CODE_ATTEMPTS;
  let codeSentAt = Date.now();
  let sendsThisHour = 1;

  const setCodeLocked = (locked) => {
    cells.forEach((cell) => {
      cell.disabled = locked;
    });
    submitButton.disabled = locked;
  };

  const clearCells = () => {
    cells.forEach((cell) => {
      cell.value = '';
    });
  };

  const attemptsWord = (count) => (count === 1 ? 'Осталась 1 попытка' : `Осталось ${count} попытки`);

  // Срабатывает раньше перехода из proto-nav.js: тот подключён последним.
  codeForm.addEventListener('submit', (event) => {
    const code = codeValue();
    if (code.length < CODE_LENGTH) {
      event.preventDefault();
      showFormError(cells[0], code ? 'Код состоит из 6 цифр' : 'Введите код из письма');
      cells.find((cell) => !cell.value).focus();
      return;
    }
    if (Date.now() - codeSentAt > CODE_LIFETIME_MS) {
      event.preventDefault();
      setCodeLocked(true);
      showFormError(cells[0], 'Код больше не действует. Запросите новый');
      return;
    }
    if (code !== DEMO_WRONG_CODE) {
      return;
    }
    event.preventDefault();
    attemptsLeft -= 1;
    clearCells();
    if (attemptsLeft > 0) {
      showFormError(cells[0], `Неверный код. ${attemptsWord(attemptsLeft)}`);
      cells[0].focus();
    } else {
      setCodeLocked(true);
      showFormError(cells[0], 'Код больше не действует. Запросите новый');
    }
  });

  const resendButton = document.querySelector('[data-resend-button]');
  const resendTimer = document.querySelector('[data-resend-timer]');
  let resendLeft = RESEND_SECONDS;
  let resendInterval = 0;

  const tick = () => {
    resendTimer.textContent = `через 0:${String(resendLeft).padStart(2, '0')}`;
    if (resendLeft === 0) {
      window.clearInterval(resendInterval);
      resendTimer.hidden = true;
      resendButton.disabled = false;
    }
    resendLeft -= 1;
  };

  const startTimer = () => {
    resendLeft = RESEND_SECONDS;
    resendButton.disabled = true;
    resendTimer.hidden = false;
    tick();
    resendInterval = window.setInterval(tick, 1000);
  };

  resendButton.addEventListener('click', () => {
    let note = document.querySelector('.auth__note');
    if (!note) {
      note = document.createElement('p');
      note.className = 'auth__note';
      note.setAttribute('role', 'status');
      resendButton.parentElement.after(note);
    }
    if (sendsThisHour >= CODE_SENDS_PER_HOUR) {
      note.textContent = 'Слишком много запросов. Попробуйте через час';
      resendButton.disabled = true;
      return;
    }
    sendsThisHour += 1;
    attemptsLeft = CODE_ATTEMPTS;
    codeSentAt = Date.now();
    clearCells();
    setCodeLocked(false);
    hideFormError(cells[0]);
    note.textContent = 'Новый код отправлен';
    startTimer();
  });

  startTimer();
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
        showFormError(firstControl(question), 'Ответьте на вопрос');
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

  records.addEventListener('click', (event) => {
    const cancel = event.target.closest('[data-record-cancel]');
    if (!cancel) {
      return;
    }
    const record = cancel.closest('.record');
    fadeOut([record]).then(() => {
      record.remove();
      if (!records.children.length) {
        records.hidden = true;
        empty.hidden = false;
        fadeIn(empty);
      }
    });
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
      + `<a class="history__receipt" href="#">${cabinetIcon('i-download')}Чек</a>`;
    row.querySelector('.history__what').textContent = plan.dataset.plan;
    row.querySelector('.history__sum').textContent = plan.dataset.price;
    history.prepend(row);

    openSheet(payDialog);
  });
}
