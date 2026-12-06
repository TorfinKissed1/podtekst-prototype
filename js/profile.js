// Профиль ученика на тестовых данных: имя и фото, почта, телефон, пароль. Сохранение здесь только
// показывает результат: на сайте те же действия уходят на сервер, тип фото он проверяет по содержимому.
// Нужны js/auth.js (код из письма, показ пароля) и js/sheets.js (окна).

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const SAVED_LABEL_MS = 1600;

const headerUser = document.querySelector('.cabinet-top__user');
const headerAvatar = document.querySelector('.cabinet-top__avatar');
const headerName = document.querySelector('.cabinet-top__name');

// Вместо всплывающего сообщения кнопка на пару секунд говорит, что сделано.
function flashDone(button, text) {
  if (button.dataset.flashLabel) {
    return;
  }
  button.dataset.flashLabel = button.textContent;
  button.textContent = text;
  window.setTimeout(() => {
    button.textContent = button.dataset.flashLabel;
    delete button.dataset.flashLabel;
  }, SAVED_LABEL_MS);
}

function initialOf(name) {
  return name.trim().charAt(0).toUpperCase();
}

/* ============ Фото ============ */
const avatarInput = document.querySelector('[data-avatar-input]');
const avatarPhoto = document.querySelector('[data-avatar]');
const avatarLetter = document.querySelector('[data-avatar-letter]');
const avatarHint = document.querySelector('[data-avatar-hint]');
const avatarRemove = document.querySelector('[data-avatar-remove]');
const avatarUploadLabel = document.querySelector('[data-avatar-upload-label]');
const avatarHintText = avatarHint.textContent;
let avatarUrl = '';

function photoImage(className) {
  const image = document.createElement('img');
  image.className = className;
  image.src = avatarUrl;
  image.alt = '';
  return image;
}

// Фото меняется сразу, без кнопки «Сохранить»: и в профиле, и в шапке.
function setAvatar(url) {
  if (avatarUrl) {
    URL.revokeObjectURL(avatarUrl);
  }
  avatarUrl = url;
  avatarPhoto.querySelector('.avatar-edit__img')?.remove();
  avatarLetter.hidden = Boolean(url);
  avatarRemove.hidden = !url;
  avatarUploadLabel.textContent = url ? 'Заменить фото' : 'Загрузить фото';
  if (url) {
    avatarPhoto.append(photoImage('avatar-edit__img'));
    headerAvatar.replaceChildren(photoImage('cabinet-top__avatar-img'));
  } else {
    headerAvatar.textContent = avatarLetter.textContent;
  }
}

avatarInput.addEventListener('change', () => {
  const file = avatarInput.files[0];
  // Тот же файл, выбранный ещё раз, иначе не вызовет change.
  avatarInput.value = '';
  if (!file) {
    return;
  }
  let problem = '';
  if (!AVATAR_TYPES.includes(file.type)) {
    problem = 'Загрузите фото в JPG, PNG или WebP';
  } else if (file.size > AVATAR_MAX_BYTES) {
    problem = 'Фото больше 5 МБ';
  }
  avatarHint.textContent = problem || avatarHintText;
  avatarHint.classList.toggle('avatar-edit__hint--error', Boolean(problem));
  if (!problem) {
    setAvatar(URL.createObjectURL(file));
  }
});

avatarRemove.addEventListener('click', () => {
  setAvatar('');
  avatarInput.focus();
});

/* ============ Имя ============ */
// Слушатели submit висят на document после form-check.js: неверную форму он уже остановил.
const nameForm = document.querySelector('[data-name-form]');
document.addEventListener('submit', (event) => {
  if (event.target !== nameForm || event.defaultPrevented) {
    return;
  }
  event.preventDefault();
  const name = nameForm.elements.name.value.trim();
  nameForm.elements.name.value = name;
  headerName.textContent = name;
  headerUser.setAttribute('aria-label', `Профиль: ${name}`);
  avatarLetter.textContent = initialOf(name);
  if (!avatarUrl) {
    headerAvatar.textContent = avatarLetter.textContent;
  }
  flashDone(nameForm.querySelector('[type="submit"]'), 'Сохранено');
});

/* ============ Телефон ============ */
// Поле необязательное: пустое сохраняется, неполный номер останавливает form-check.js (novalidate в разметке).
const phoneForm = document.querySelector('[data-phone-form]');
document.addEventListener('submit', (event) => {
  if (event.target !== phoneForm || event.defaultPrevented) {
    return;
  }
  event.preventDefault();
  flashDone(phoneForm.querySelector('[type="submit"]'), 'Сохранено');
});

/* ============ Почта: новый адрес и код на него ============ */
const emailDialog = document.getElementById('email-change');
const emailForm = emailDialog.querySelector('[data-email-form]');
const emailCodeStep = emailDialog.querySelector('[data-email-code-step]');
const emailValue = document.querySelector('[data-profile-email]');
const emailOpen = document.querySelector('[data-email-open]');
let newEmail = '';

function showEmailStep(step) {
  emailForm.hidden = step !== 'address';
  emailCodeStep.hidden = step !== 'code';
}

const emailCode = attachCodeCheck(emailDialog.querySelector('[data-email-code-form]'), emailCodeStep, () => {
  emailValue.textContent = newEmail;
  fadeIn(emailValue);
  closeSheet(emailDialog);
  flashDone(emailOpen, 'Почта изменена');
});

emailOpen.addEventListener('click', () => {
  emailForm.reset();
  hideFormError(emailForm.elements.email);
  showEmailStep('address');
  openSheet(emailDialog);
});

document.addEventListener('submit', (event) => {
  if (event.target !== emailForm || event.defaultPrevented) {
    return;
  }
  event.preventDefault();
  const input = emailForm.elements.email;
  const email = input.value.trim();
  if (email.toLowerCase() === emailValue.textContent.trim().toLowerCase()) {
    showFormError(input, 'Это ваша текущая почта');
    input.focus();
    return;
  }
  newEmail = email;
  emailCodeStep.querySelector('[data-email-new]').textContent = email;
  // При исчерпанном лимите писем шаг кода всё равно открывается: там написано, когда пробовать снова.
  emailCode.send();
  showEmailStep('code');
  fadeIn(emailCodeStep);
  emailCode.focus();
});

emailCodeStep.querySelector('[data-email-back]').addEventListener('click', () => {
  showEmailStep('address');
  fadeIn(emailForm);
  emailForm.elements.email.focus();
});

/* ============ Пароль ============ */
// Ученик, который входил только по коду, пароля не имеет: в прототипе это адрес ...?new.
// На сайте неверный текущий пароль считается в те же лимиты, что и вход.
const passwordForm = document.querySelector('[data-password-form]');
const currentField = passwordForm.querySelector('[data-password-current]');
const passwordSubmit = passwordForm.querySelector('[data-password-submit]');
const passwordUnset = document.querySelector('[data-password-unset]');
let hasPassword = !new URLSearchParams(location.search).has('new');

function renderPasswordState() {
  currentField.hidden = !hasPassword;
  passwordForm.elements.current.required = hasPassword;
  passwordUnset.hidden = hasPassword;
  passwordSubmit.textContent = hasPassword ? 'Сменить пароль' : 'Задать пароль';
}

renderPasswordState();

document.addEventListener('submit', (event) => {
  if (event.target !== passwordForm || event.defaultPrevented) {
    return;
  }
  event.preventDefault();
  const current = passwordForm.elements.current;
  if (hasPassword && current.value === DEMO_WRONG_PASSWORD) {
    current.value = '';
    showFormError(current, 'Неверный пароль');
    current.focus();
    return;
  }
  if (passwordTooShort(passwordForm.elements.password)) {
    return;
  }
  const doneText = hasPassword ? 'Пароль изменён' : 'Пароль задан';
  passwordForm.reset();
  // Показанный пароль после сохранения снова прячется.
  passwordForm.querySelectorAll('.password__input[type="text"]').forEach((input) => {
    input.closest('.password').querySelector('[data-password-toggle]').click();
  });
  if (!hasPassword) {
    hasPassword = true;
    renderPasswordState();
    fadeIn(currentField);
  }
  flashDone(passwordSubmit, doneText);
});
