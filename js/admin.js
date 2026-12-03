// Панель управления и кабинет проверяющего: выпадашки, фильтры списков, сохранение форм, редакторы
// урока и теста, проверка сочинения, ученики, оплаты, проверяющие, отзывы.
// Работает на тестовых строках страницы, на сайте всё это делает сервер.

const ADMIN_SAVED_DURATION = 2000;
const PICKER_CLOSE_FALLBACK = 400;
const RUB = new Intl.NumberFormat('ru-RU');

// ============ Выпадашка (details.picker) ============
// Открытие и закрытие ведёт скрипт: details сам закрывается мгновенно, а уход нужен плавный.
function closePicker(picker) {
  if (!picker.open || picker.classList.contains('picker--closing')) {
    return;
  }
  const panel = picker.querySelector('.picker__panel');
  if (REDUCED_MOTION.matches) {
    picker.open = false;
    return;
  }
  let fallback = 0;
  const finish = (event) => {
    if (event && event.target !== panel) {
      return;
    }
    panel.removeEventListener('animationend', finish);
    window.clearTimeout(fallback);
    picker.open = false;
    picker.classList.remove('picker--closing');
    // Сдвиг от свайпа (js/swipe.js) нужен был только как точка старта ухода.
    panel.style.transform = '';
  };
  panel.addEventListener('animationend', finish);
  fallback = window.setTimeout(finish, PICKER_CLOSE_FALLBACK);
  picker.classList.add('picker--closing');
}

function syncPicker(picker) {
  const checked = picker.querySelector('.picker__input:checked');
  picker.querySelector('.picker__value').textContent = checked
    ? checked.nextElementSibling.textContent
    : picker.dataset.empty;
}

function syncPickers(root) {
  root.querySelectorAll('.picker').forEach(syncPicker);
}

document.addEventListener('click', (event) => {
  const summary = event.target.closest('.picker__button');
  document.querySelectorAll('.picker[open]').forEach((picker) => {
    const panel = picker.querySelector('.picker__panel');
    if (!panel.contains(event.target) && picker.querySelector('.picker__button') !== summary) {
      closePicker(picker);
    }
  });
  if (!summary) {
    return;
  }
  event.preventDefault();
  const picker = summary.parentElement;
  if (picker.open) {
    closePicker(picker);
  } else {
    picker.open = true;
  }
});

document.addEventListener('change', (event) => {
  const picker = event.target.matches('.picker__input') ? event.target.closest('.picker') : null;
  if (picker) {
    syncPicker(picker);
    closePicker(picker);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    document.querySelectorAll('.picker[open]').forEach(closePicker);
  }
});

// ============ Фильтры списков ============
function adminRowMatches(row, values) {
  const { q = '', from = '', to = '', ...exact } = values;
  if (q && !row.textContent.toLowerCase().includes(q.trim().toLowerCase())) {
    return false;
  }
  if ((from && row.dataset.date < from) || (to && row.dataset.date > to)) {
    return false;
  }
  return Object.entries(exact).every(([name, value]) => !value || (row.dataset[name] || '').split(' ').includes(value));
}

function refreshAdminList() {
  const box = document.querySelector('[data-admin-list]');
  if (!box) {
    return;
  }
  const rows = [...box.querySelectorAll('[data-admin-row]')];
  const form = document.querySelector('[data-admin-filters]');
  const values = form ? Object.fromEntries(new FormData(form).entries()) : {};
  rows.forEach((row) => {
    row.hidden = !adminRowMatches(row, values);
  });
  const found = rows.filter((row) => !row.hidden).length;
  const count = document.querySelector('[data-admin-count]');
  if (count) {
    const [one, few, many] = count.dataset.words.split('|');
    count.textContent = `${found} ${plural(found, one, few, many)}`;
  }
  const empty = document.querySelector('[data-admin-empty]');
  const wasEmpty = box.hidden;
  box.hidden = found === 0;
  empty.hidden = found !== 0;
  if (wasEmpty !== box.hidden) {
    fadeIn(found === 0 ? empty : box);
  }
  refreshPaymentTotals(rows.filter((row) => !row.hidden));
}

function refreshPaymentTotals(rows) {
  const totals = document.querySelector('[data-totals]');
  if (!totals) {
    return;
  }
  const sum = { paid: 0, refund: 0, pending: 0 };
  rows.forEach((row) => {
    sum[row.dataset.status] += Number(row.dataset.amount);
  });
  totals.querySelectorAll('[data-total]').forEach((slot) => {
    const name = slot.dataset.total;
    const value = name === 'net' ? sum.paid - sum.refund : sum[name];
    slot.textContent = `${RUB.format(value)} ₽`;
  });
}

// ============ Сохранение форм ============
function showAdminSaved(form, text) {
  const place = form.querySelector('[data-saved-place]') || form.querySelector('button[type="submit"]').parentElement;
  let note = place.querySelector('.admin-saved');
  if (note) {
    note.remove();
  }
  note = document.createElement('p');
  note.className = 'admin-saved';
  note.setAttribute('role', 'status');
  note.innerHTML = '<svg class="icon icon--s" aria-hidden="true"><use href="#i-check"></use></svg><span></span>';
  note.lastChild.textContent = text;
  place.append(note);
  window.setTimeout(() => {
    if (REDUCED_MOTION.matches) {
      note.remove();
      return;
    }
    note.classList.add('admin-saved--leaving');
    note.addEventListener('animationend', () => note.remove(), { once: true });
  }, ADMIN_SAVED_DURATION);
}

// Переключатель «Черновик / Опубликован» сразу меняет метку в заголовке.
function syncStateBadge(input) {
  const badge = document.querySelector('[data-state-badge]');
  if (!badge) {
    return;
  }
  const published = input.value === 'published';
  badge.textContent = published ? 'Опубликован' : 'Черновик';
  badge.className = `admin-badge ${published ? 'admin-badge--done' : 'admin-badge--off'}`;
}

function setAdminReveal(input) {
  document.querySelectorAll(`[data-reveal-group="${input.name}"]`).forEach((block) => {
    const open = block.dataset.reveal === input.value;
    block.classList.toggle('admin-reveal--open', open);
    block.querySelectorAll('input, textarea').forEach((control) => {
      control.disabled = !open;
    });
  });
}

// ============ Конспект: простое оформление разметкой ============
const ADMIN_FORMATS = {
  bold: { wrap: '**' },
  italic: { wrap: '_' },
  heading: { line: '## ' },
  list: { line: '- ' },
  link: { before: '[', after: '](https://)' },
};

function formatAdminText(button) {
  const area = document.getElementById(button.dataset.formatFor);
  const rule = ADMIN_FORMATS[button.dataset.format];
  const { selectionStart: start, selectionEnd: end, value } = area;
  const selected = value.slice(start, end);
  let insert;
  if (rule.wrap) {
    insert = rule.wrap + (selected || 'текст') + rule.wrap;
  } else if (rule.line) {
    insert = (selected || 'текст').split('\n').map((line) => rule.line + line).join('\n');
  } else {
    insert = `${rule.before}${selected || 'текст ссылки'}${rule.after}`;
  }
  area.setRangeText(insert, start, end, 'select');
  area.focus();
}

// ============ Редактор теста ============
function renumberQuestions() {
  const list = document.querySelector('[data-questions]');
  const items = [...list.querySelectorAll('.question')];
  items.forEach((item, index) => {
    item.querySelector('.question__number').textContent = `Вопрос ${index + 1}`;
    // Имена групп уникальны у каждого вопроса, иначе радиокнопки разных вопросов связались бы.
    item.querySelectorAll('[data-name]').forEach((control) => {
      control.name = `q${index + 1}-${control.dataset.name}`;
    });
    item.querySelector('[data-move="-1"]').disabled = index === 0;
    item.querySelector('[data-move="1"]').disabled = index === items.length - 1;
  });
  const count = document.querySelector('[data-question-count]');
  count.textContent = `${items.length} ${plural(items.length, 'вопрос', 'вопроса', 'вопросов')}`;
  document.querySelector('[data-questions-empty]').hidden = items.length > 0;
}

function addQuestion() {
  const item = document.querySelector('#question-template').content.firstElementChild.cloneNode(true);
  document.querySelector('[data-questions]').append(item);
  renumberQuestions();
  fadeIn(item);
  item.querySelector('textarea').focus();
}

function addChoice(button) {
  const list = button.closest('.question').querySelector('[data-choice-list]');
  const choice = list.firstElementChild.cloneNode(true);
  choice.querySelector('.question__correct').checked = false;
  choice.querySelector('.question__choice-input').value = '';
  list.append(choice);
  fadeIn(choice);
  choice.querySelector('.question__choice-input').focus();
}

function moveQuestion(item, step) {
  const neighbour = step < 0 ? item.previousElementSibling : item.nextElementSibling;
  if (!neighbour) {
    return;
  }
  neighbour[step < 0 ? 'before' : 'after'](item);
  renumberQuestions();
  fadeIn(item);
}

// ============ Проверка сочинения ============
function refreshEssayScore(form) {
  let sum = 0;
  form.querySelectorAll('.score__input:checked').forEach((input) => {
    sum += Number(input.value);
  });
  form.querySelector('[data-score-sum]').textContent = sum;
}

function sendEssay(form) {
  form.querySelectorAll('input, textarea, button').forEach((control) => {
    control.disabled = true;
  });
  const badge = document.querySelector('[data-essay-status]');
  badge.textContent = 'Проверено';
  badge.className = 'admin-badge admin-badge--done';
  const done = form.querySelector('[data-essay-done]');
  done.hidden = false;
  const current = document.querySelector('.queue__item--current');
  if (current) {
    current.querySelector('.queue__meta').textContent = 'Проверено, отправлено ученику';
  }
}

function openQueueItem(item) {
  document.querySelectorAll('.queue__item').forEach((other) => {
    other.classList.toggle('queue__item--current', other === item);
    other.removeAttribute('aria-current');
  });
  item.setAttribute('aria-current', 'true');
  document.querySelectorAll('[data-essay-slot]').forEach((slot) => {
    slot.textContent = item.dataset[slot.dataset.essaySlot];
  });
  const form = document.querySelector('[data-essay-form]');
  const done = item.querySelector('.queue__meta').textContent.startsWith('Проверено');
  form.reset();
  form.querySelectorAll('input, textarea, button').forEach((control) => {
    control.disabled = done;
  });
  form.querySelector('[data-essay-done]').hidden = !done;
  const badge = document.querySelector('[data-essay-status]');
  badge.textContent = done ? 'Проверено' : 'На проверке';
  badge.className = `admin-badge ${done ? 'admin-badge--done' : 'admin-badge--work'}`;
  refreshEssayScore(form);
  fadeIn(document.querySelector('[data-essay-view]'));
}

// ============ Назначение проверяющего, карточка ученика, подтверждение удаления ============
// Строка, для которой открыто окно: назначить проверяющего, карточка ученика, удаление.
let adminTarget = null;

function openAssign(button) {
  adminTarget = button.closest('[data-admin-row]');
  const dialog = document.querySelector('#assign');
  const current = adminTarget.dataset.reviewer;
  dialog.querySelectorAll('input[name="assign"]').forEach((input) => {
    input.checked = input.value === current;
  });
  dialog.querySelector('[data-assign-essay]').textContent = adminTarget.dataset.title;
  openSheet(dialog);
}

function applyAssign(form) {
  const checked = form.querySelector('input[name="assign"]:checked');
  if (!checked) {
    return;
  }
  adminTarget.dataset.reviewer = checked.value;
  const slot = adminTarget.querySelector('[data-reviewer-name]');
  slot.textContent = checked.nextElementSibling.textContent;
  fadeIn(slot);
  closeSheet(form.closest('dialog'));
}

function openStudent(button) {
  adminTarget = button.closest('[data-admin-row]');
  const dialog = document.querySelector('#student');
  dialog.querySelectorAll('[data-student-slot]').forEach((slot) => {
    slot.textContent = adminTarget.dataset[slot.dataset.studentSlot];
  });
  const list = dialog.querySelector('[data-student-access]');
  list.replaceChildren(...[...adminTarget.querySelectorAll('[data-access]')].map((source) => {
    const item = document.querySelector('#access-template').content.firstElementChild.cloneNode(true);
    item.firstElementChild.textContent = source.dataset.access;
    item.lastElementChild.textContent = source.dataset.until;
    return item;
  }));
  dialog.querySelector('form').reset();
  syncPickers(dialog);
  openSheet(dialog);
}

function grantAccess(form) {
  const product = form.querySelector('input[name="product"]:checked');
  const until = form.elements.until.value;
  const untilText = until ? `до ${until.split('-').reverse().join('.')}` : 'бессрочно';
  const item = document.querySelector('#access-template').content.firstElementChild.cloneNode(true);
  item.firstElementChild.textContent = product.nextElementSibling.textContent;
  item.lastElementChild.textContent = untilText;
  form.closest('dialog').querySelector('[data-student-access]').append(item);
  fadeIn(item);

  const line = document.createElement('span');
  line.className = 'admin-table__line';
  line.dataset.access = item.firstElementChild.textContent;
  line.dataset.until = untilText;
  line.textContent = line.dataset.access;
  adminTarget.querySelector('[data-access-cell]').append(line);
  adminTarget.dataset.product = `${adminTarget.dataset.product} ${product.value}`.trim();
  showAdminSaved(form, 'Доступ выдан');
}

function confirmRemove(dialog) {
  closeSheet(dialog);
  if (dialog.dataset.redirect) {
    window.location.href = dialog.dataset.redirect;
    return;
  }
  const target = adminTarget;
  fadeOut([target]).then(() => {
    target.remove();
    refreshAdminList();
    if (document.querySelector('[data-reviews]')) {
      refreshReviews();
    }
  });
}

// ============ Сводка: заявка обработана ============
function markLeadDone(button) {
  const item = button.closest('.admin-list__item');
  const badge = item.querySelector('.admin-badge');
  badge.textContent = 'Обработана';
  badge.className = 'admin-badge admin-badge--off';
  fadeOut([button]).then(() => button.remove());
  document.querySelectorAll('[data-lead-count]').forEach((count) => {
    const left = Number(count.textContent) - 1;
    count.textContent = left;
    count.hidden = left === 0;
  });
}

// ============ Проверяющие ============
function toggleReviewer(button) {
  const row = button.closest('[data-admin-row]');
  const badge = row.querySelector('.admin-badge');
  const off = row.dataset.status !== 'off';
  row.dataset.status = off ? 'off' : 'active';
  badge.textContent = off ? 'Отключён' : 'Активен';
  badge.className = `admin-badge ${off ? 'admin-badge--off' : 'admin-badge--done'}`;
  button.textContent = off ? 'Включить' : 'Отключить';
  button.classList.toggle('admin-small--danger', !off);
}

function inviteReviewer(form) {
  const row = document.querySelector('#reviewer-template').content.firstElementChild.cloneNode(true);
  row.querySelector('[data-slot="name"]').textContent = form.elements.name.value.trim();
  row.querySelector('[data-slot="email"]').textContent = form.elements.email.value.trim();
  document.querySelector('[data-admin-list] tbody').append(row);
  fadeIn(row);
  form.reset();
  refreshAdminList();
  showAdminSaved(form, 'Приглашение отправлено');
}

// ============ Отзывы ============
function addReviewShots(input) {
  const grid = document.querySelector('[data-reviews]');
  [...input.files].forEach((file) => {
    const card = document.querySelector('#review-template').content.firstElementChild.cloneNode(true);
    card.querySelector('img').src = URL.createObjectURL(file);
    grid.prepend(card);
    fadeIn(card);
  });
  input.value = '';
  refreshReviews();
}

function refreshReviews() {
  const cards = [...document.querySelectorAll('.review-card')];
  cards.forEach((card, index) => {
    card.querySelector('[data-review-move="-1"]').disabled = index === 0;
    card.querySelector('[data-review-move="1"]').disabled = index === cards.length - 1;
  });
  const shown = cards.filter((card) => !card.classList.contains('review-card--hidden')).length;
  document.querySelector('[data-admin-count]').textContent = `На сайте ${shown} из ${cards.length}`;
  document.querySelector('[data-admin-empty]').hidden = cards.length > 0;
}

function toggleReview(button) {
  const card = button.closest('.review-card');
  const hidden = card.classList.toggle('review-card--hidden');
  const badge = card.querySelector('.admin-badge');
  badge.textContent = hidden ? 'Скрыт' : 'На сайте';
  badge.className = `admin-badge ${hidden ? 'admin-badge--off' : 'admin-badge--done'}`;
  button.querySelector('span').textContent = hidden ? 'Показать' : 'Скрыть';
  refreshReviews();
}

function moveReview(card, step) {
  const neighbour = step < 0 ? card.previousElementSibling : card.nextElementSibling;
  if (neighbour) {
    neighbour[step < 0 ? 'before' : 'after'](card);
    fadeIn(card);
    refreshReviews();
  }
}

// ============ События ============
document.addEventListener('submit', (event) => {
  const form = event.target;
  if (event.defaultPrevented || !form.closest('.admin-body')) {
    return;
  }
  if (form.matches('[data-admin-filters]')) {
    event.preventDefault();
    refreshAdminList();
  } else if (form.matches('[data-essay-form]')) {
    event.preventDefault();
    sendEssay(form);
  } else if (form.matches('[data-assign-form]')) {
    event.preventDefault();
    applyAssign(form);
  } else if (form.matches('[data-grant-form]')) {
    event.preventDefault();
    grantAccess(form);
  } else if (form.matches('[data-invite-form]')) {
    event.preventDefault();
    inviteReviewer(form);
  } else if (form.matches('[data-admin-save]')) {
    event.preventDefault();
    showAdminSaved(form, 'Сохранено');
  }
});

document.addEventListener('input', (event) => {
  const target = event.target;
  if (target.closest('[data-admin-filters]')) {
    refreshAdminList();
  }
  if (target.matches('.score__input')) {
    refreshEssayScore(target.form);
  }
  if (target.matches('[data-review-upload]')) {
    addReviewShots(target);
  }
  if (target.matches('[data-file-input]')) {
    const text = target.closest('.admin-upload').querySelector('[data-file-text]');
    text.textContent = target.files.length ? target.files[0].name : text.dataset.empty;
  }
});

document.addEventListener('change', (event) => {
  const target = event.target;
  if (target.matches('input[name="state"]')) {
    syncStateBadge(target);
  }
  if (target.matches('[data-reveal-switch]')) {
    setAdminReveal(target);
  }
  if (target.matches('[data-question-type]')) {
    target.closest('.question').classList.toggle('question--input', target.value === 'input');
  }
  if (target.matches('[data-tariff-show]')) {
    target.closest('.tariff').classList.toggle('tariff--off', !target.checked);
  }
});

document.addEventListener('reset', (event) => {
  window.setTimeout(() => {
    syncPickers(event.target);
    refreshAdminList();
    event.target.querySelectorAll('[data-file-text]').forEach((text) => {
      text.textContent = text.dataset.empty;
    });
  });
});

const ADMIN_CLICKS = {
  '[data-format]': formatAdminText,
  '[data-question-add]': addQuestion,
  '[data-choice-add]': addChoice,
  '[data-move]': (button) => moveQuestion(button.closest('.question'), Number(button.dataset.move)),
  '[data-question-remove]': (button) => {
    const item = button.closest('.question');
    fadeOut([item]).then(() => {
      item.remove();
      renumberQuestions();
    });
  },
  '[data-choice-remove]': (button) => {
    const choice = button.closest('.question__choice');
    if (choice.parentElement.children.length > 2) {
      fadeOut([choice]).then(() => choice.remove());
    }
  },
  '[data-assign]': openAssign,
  '[data-student-open]': openStudent,
  '[data-confirm]': (button) => {
    adminTarget = button.closest('[data-admin-row], .review-card');
    openSheet(document.getElementById(button.dataset.confirm));
  },
  '[data-confirm-yes]': (button) => confirmRemove(button.closest('dialog')),
  '[data-lead-done]': markLeadDone,
  '[data-reviewer-toggle]': toggleReviewer,
  '[data-review-toggle]': toggleReview,
  '[data-review-move]': (button) => moveReview(button.closest('.review-card'), Number(button.dataset.reviewMove)),
  '[data-queue-open]': openQueueItem,
  '[data-filters-reset]': () => document.querySelector('[data-admin-filters]').reset(),
};

document.addEventListener('click', (event) => {
  const target = event.target.closest('button, a');
  if (!target) {
    return;
  }
  const selector = Object.keys(ADMIN_CLICKS).find((key) => target.matches(key));
  if (selector) {
    ADMIN_CLICKS[selector](target);
  }
});

// Состояние после перезагрузки: браузер помнит отмеченные радиокнопки, подписи и блоки сверяем с ними.
syncPickers(document);
document.querySelectorAll('[data-reveal-switch]:checked').forEach(setAdminReveal);
if (document.querySelector('[data-questions]')) {
  renumberQuestions();
}
if (document.querySelector('[data-reviews]')) {
  refreshReviews();
}
document.querySelectorAll('[data-essay-form]').forEach(refreshEssayScore);
refreshAdminList();
