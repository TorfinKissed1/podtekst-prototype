// Вход в кабинет на тестовых данных: пароль, код из письма, регистрация, сброс пароля. Каждый раздел ищет свою
// разметку и без неё ничего не делает. Отправка здесь только показывает результат: на сайте пароль,
// код и ссылку сброса проверяет сервер, и все пороги ниже он считает сам, по почте и по IP.

const CABINET_EMAIL_KEY = 'pod-tekst-email';

// Вход по паролю: 5 неверных попыток на одну почту и 20 с одного IP за 15 минут, дальше блокировка
// на 15 минут. Пароль от 12 символов. Ссылка сброса одноразовая и живёт 30 минут, письма со ссылкой
// идут по тем же лимитам, что и код.
const LOGIN_EMAIL_ATTEMPTS = 5;
const LOGIN_IP_ATTEMPTS = 20;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const PASSWORD_MIN_LENGTH = 12;
const RESET_LINK_LIFETIME_MIN = 30;
// В прототипе входит любой пароль, кроме этого: на нём видно ошибку и блокировку.
const DEMO_WRONG_PASSWORD = '000000';

// Вход по коду: 3 попытки на код, код живёт 10 минут, повтор через 60 секунд, не больше 6 писем в час.
const CODE_LENGTH = 6;
const RESEND_SECONDS = 59;
const CODE_ATTEMPTS = 3;
const CODE_LIFETIME_MS = 10 * 60 * 1000;
const CODE_SENDS_PER_HOUR = 6;
// В прототипе входит любой код, кроме этого: на нём видно ошибку и исчерпанные попытки.
const DEMO_WRONG_CODE = '000000';

function attemptsLeftText(count) {
  return `${plural(count, 'Осталась', 'Осталось', 'Осталось')} ${count} ${plural(count, 'попытка', 'попытки', 'попыток')}`;
}

/* ============ Показать пароль ============ */
document.addEventListener('click', (event) => {
  const toggle = event.target.closest('[data-password-toggle]');
  if (!toggle) {
    return;
  }
  const input = toggle.closest('.password').querySelector('.password__input');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  toggle.setAttribute('aria-pressed', String(show));
  toggle.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
  toggle.querySelector('use').setAttribute('href', show ? '#i-eye-off' : '#i-eye');
});

// Слушатели submit ниже висят на document после слушателя form-check.js: пустые поля он уже
// остановил (defaultPrevented). Если слушатель не отменил отправку, proto-nav.js переводит на action.

// Короткий пароль: проверка одна на все формы с полем data-new-password.
function passwordTooShort(input) {
  if (input.value.length >= PASSWORD_MIN_LENGTH) {
    return false;
  }
  markFormError(input, `Пароль короче ${PASSWORD_MIN_LENGTH} символов`);
  input.focus();
  return true;
}

/* ============ Вход: почта и пароль или код ============ */
const loginForm = document.querySelector('[data-login-form]');
if (loginForm) {
  const emailInput = loginForm.elements.email;
  const passwordInput = loginForm.elements.password;
  const passwordBox = loginForm.querySelector('[data-login-password]');
  const submitButton = loginForm.querySelector('[type="submit"]');
  const modeButton = document.querySelector('[data-login-mode]');
  // Неверные попытки по почтам и общий счёт «с этого IP»: время каждой попытки.
  const failuresByEmail = new Map();
  const ipFailures = [];
  let mode = 'password';

  const recent = (times) => times.filter((time) => Date.now() - time < LOGIN_WINDOW_MS);
  const lockedBy = (times, limit) => {
    const last = recent(times);
    return last.length >= limit && Date.now() - last[last.length - 1] < LOGIN_LOCK_MS;
  };
  const emailKey = () => emailInput.value.trim().toLowerCase();
  const isLocked = () => lockedBy(failuresByEmail.get(emailKey()) || [], LOGIN_EMAIL_ATTEMPTS)
    || lockedBy(ipFailures, LOGIN_IP_ATTEMPTS);

  let lockShown = false;

  // Блокировка касается только пароля и только этой почты: вход по коду остаётся, у него свои пороги.
  const applyLock = () => {
    const locked = mode === 'password' && isLocked();
    passwordInput.disabled = locked;
    submitButton.disabled = locked;
    if (locked) {
      showFormError(passwordInput, 'Слишком много попыток. Попробуйте через 15 минут');
    } else if (lockShown) {
      hideFormError(passwordInput);
    }
    lockShown = locked;
  };

  const setMode = (next) => {
    mode = next;
    const byCode = mode === 'code';
    passwordBox.classList.toggle('auth__collapse--closed', byCode);
    passwordBox.inert = byCode;
    passwordInput.required = !byCode;
    loginForm.action = byCode ? 'code.html' : 'cabinet.html';
    submitButton.textContent = byCode ? 'Получить код' : 'Войти';
    modeButton.textContent = byCode ? 'Войти с паролем' : 'Войти по коду из письма';
    if (byCode) {
      hideFormError(passwordInput);
    }
    applyLock();
  };

  modeButton.addEventListener('click', () => setMode(mode === 'code' ? 'password' : 'code'));
  emailInput.addEventListener('input', applyLock);

  // «Изменить почту» с экрана кода возвращает сюда сразу во вход по коду.
  if (new URLSearchParams(location.search).get('mode') === 'code') {
    setMode('code');
  }

  document.addEventListener('submit', (event) => {
    if (event.target !== loginForm || event.defaultPrevented) {
      return;
    }
    sessionStorage.setItem(CABINET_EMAIL_KEY, emailInput.value.trim());
    if (mode === 'code') {
      return;
    }
    if (isLocked()) {
      event.preventDefault();
      applyLock();
      return;
    }
    if (passwordInput.value !== DEMO_WRONG_PASSWORD) {
      return;
    }
    event.preventDefault();
    const now = Date.now();
    const failures = failuresByEmail.get(emailKey()) || [];
    failures.push(now);
    failuresByEmail.set(emailKey(), failures);
    ipFailures.push(now);
    passwordInput.value = '';
    if (isLocked()) {
      applyLock();
      return;
    }
    const left = Math.min(LOGIN_EMAIL_ATTEMPTS - recent(failures).length, LOGIN_IP_ATTEMPTS - recent(ipFailures).length);
    showFormError(passwordInput, `Неверная почта или пароль. ${attemptsLeftText(left)}`);
    passwordInput.focus();
  });
}

/* ============ Код из письма ============ */
// Одна проверка на экран входа по коду и на смену почты в профиле. Кнопка повтора и таймер ищутся
// в scope. onSuccess вызывается вместо перехода по action, если передан.
function attachCodeCheck(form, scope, onSuccess) {
  const cells = [...form.querySelectorAll('.code-cells__cell')];
  const submitButton = form.querySelector('[type="submit"]');
  const resendButton = scope.querySelector('[data-resend-button]');
  const resendTimer = scope.querySelector('[data-resend-timer]');
  let attemptsLeft = CODE_ATTEMPTS;
  let codeSentAt = Date.now();
  let sendsThisHour = 0;
  let resendLeft = RESEND_SECONDS;
  let resendInterval = 0;

  // Вставка и автозаполнение кода из подсказки приходят одной строкой в первую ячейку.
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

  const setLocked = (locked) => {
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

  // Срабатывает раньше перехода из proto-nav.js: тот подключён последним.
  form.addEventListener('submit', (event) => {
    const code = codeValue();
    if (code.length < CODE_LENGTH) {
      event.preventDefault();
      markFormError(cells[0], code ? 'Код состоит из 6 цифр' : 'Введите код из письма');
      cells.find((cell) => !cell.value).focus();
      return;
    }
    if (Date.now() - codeSentAt > CODE_LIFETIME_MS) {
      event.preventDefault();
      setLocked(true);
      showFormError(cells[0], 'Код больше не действует. Запросите новый');
      return;
    }
    if (code !== DEMO_WRONG_CODE) {
      if (onSuccess) {
        event.preventDefault();
        onSuccess();
      }
      return;
    }
    event.preventDefault();
    attemptsLeft -= 1;
    clearCells();
    if (attemptsLeft > 0) {
      showFormError(cells[0], `Неверный код. ${attemptsLeftText(attemptsLeft)}`);
      cells[0].focus();
    } else {
      setLocked(true);
      showFormError(cells[0], 'Код больше не действует. Запросите новый');
    }
  });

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
    window.clearInterval(resendInterval);
    resendLeft = RESEND_SECONDS;
    resendButton.disabled = true;
    resendTimer.hidden = false;
    tick();
    resendInterval = window.setInterval(tick, 1000);
  };

  const noteNode = () => {
    let note = scope.querySelector('.auth__note');
    if (!note) {
      note = document.createElement('p');
      note.className = 'auth__note';
      note.setAttribute('role', 'status');
      resendButton.parentElement.after(note);
    }
    return note;
  };

  // Новое письмо с кодом: прежний код больше не действует, попытки начинаются заново.
  const send = () => {
    if (sendsThisHour >= CODE_SENDS_PER_HOUR) {
      noteNode().textContent = 'Слишком много запросов. Попробуйте через час';
      resendButton.disabled = true;
      return false;
    }
    sendsThisHour += 1;
    attemptsLeft = CODE_ATTEMPTS;
    codeSentAt = Date.now();
    clearCells();
    setLocked(false);
    hideFormError(cells[0]);
    startTimer();
    return true;
  };

  resendButton.addEventListener('click', () => {
    if (send()) {
      noteNode().textContent = 'Новый код отправлен';
    }
  });

  return {
    send() {
      scope.querySelector('.auth__note')?.remove();
      return send();
    },
    focus() {
      cells[0].focus();
    },
  };
}

const codeForm = document.querySelector('[data-code-form]');
if (codeForm) {
  const savedEmail = sessionStorage.getItem(CABINET_EMAIL_KEY);
  if (savedEmail) {
    document.querySelector('[data-login-email]').textContent = savedEmail;
  }
  // Первое письмо ушло с экрана входа.
  attachCodeCheck(codeForm, codeForm.closest('.auth__card'), null).send();
}

/* ============ Регистрация: данные, потом код на почту ============ */
// Аккаунт сервер создаёт только после верного кода. На занятую почту ответ тот же «Код отправлен»,
// а письмо вместо кода говорит, что аккаунт уже есть: по экрану не узнать, зарегистрирован ли адрес.
const registerForm = document.querySelector('[data-register-form]');
if (registerForm) {
  const details = document.querySelector('[data-register-details]');
  const codeStep = document.querySelector('[data-register-code]');
  const registerCode = attachCodeCheck(codeStep.querySelector('[data-register-code-form]'), codeStep, null);

  const showStep = (from, to, focusTarget) => {
    fadeOut([from]).then(() => {
      from.hidden = true;
      to.hidden = false;
      fadeIn(to);
      focusTarget.focus();
    });
  };

  document.addEventListener('submit', (event) => {
    if (event.target !== registerForm || event.defaultPrevented) {
      return;
    }
    event.preventDefault();
    if (passwordTooShort(registerForm.elements.password)) {
      return;
    }
    const email = registerForm.elements.email.value.trim();
    sessionStorage.setItem(CABINET_EMAIL_KEY, email);
    codeStep.querySelector('[data-register-email]').textContent = email;
    // При исчерпанном лимите писем шаг кода всё равно открывается: там написано, когда пробовать снова.
    registerCode.send();
    showStep(details, codeStep, codeStep.querySelector('.code-cells__cell'));
  });

  codeStep.querySelector('[data-register-back]').addEventListener('click', () => {
    showStep(codeStep, details, registerForm.elements.email);
  });
}

/* ============ Сброс пароля: запрос ссылки ============ */
const resetForm = document.querySelector('[data-reset-form]');
if (resetForm) {
  const done = document.querySelector('[data-reset-done]');
  const savedEmail = sessionStorage.getItem(CABINET_EMAIL_KEY);
  if (savedEmail) {
    resetForm.elements.email.value = savedEmail;
  }

  // Ответ одинаковый для любой почты, чтобы по нему нельзя было узнать, есть ли такой ученик.
  document.addEventListener('submit', (event) => {
    if (event.target !== resetForm || event.defaultPrevented) {
      return;
    }
    event.preventDefault();
    const card = resetForm.closest('.auth__card');
    fadeOut([card]).then(() => {
      card.hidden = true;
      done.hidden = false;
      fadeIn(done);
      done.querySelector('.auth__title').focus();
    });
  });
}

/* ============ Новый пароль по ссылке из письма ============ */
const newPasswordForm = document.querySelector('[data-new-password-form]');
if (newPasswordForm) {
  // Прототип показывает устаревшую или уже использованную ссылку по адресу ...?expired.
  if (new URLSearchParams(location.search).has('expired')) {
    newPasswordForm.closest('.auth__card').hidden = true;
    document.querySelector('[data-link-expired]').hidden = false;
  }

  document.addEventListener('submit', (event) => {
    if (event.target !== newPasswordForm || event.defaultPrevented) {
      return;
    }
    if (passwordTooShort(newPasswordForm.elements.password)) {
      event.preventDefault();
    }
  });
}
