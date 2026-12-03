// Панель «Страницы» для показа прототипа: ссылки на все страницы, текущая отмечена.
// На сайт не переносится, поэтому строится скриптом из одного списка, а не копией в каждой странице.

const PROTO_PAGES = [
  ['index.html', 'Главная'],
  ['oge.html', 'ОГЭ'],
  ['ege.html', 'ЕГЭ'],
  ['ceny.html', 'Форматы и цены'],
  ['kalkulyator.html', 'Калькулятор'],
  ['otzyvy.html', 'Отзывы'],
  ['politika.html', 'Политика данных'],
  ['login.html', 'Вход'],
  ['code.html', 'Код из письма'],
  ['cabinet.html', 'Кабинет'],
  ['cabinet-course.html', 'Кабинет: курс'],
  ['cabinet-lesson.html', 'Кабинет: урок'],
  ['cabinet-test.html', 'Кабинет: тест'],
  ['cabinet-essays.html', 'Кабинет: сочинения'],
  ['cabinet-consult.html', 'Кабинет: консультации'],
  ['cabinet-plan.html', 'Кабинет: подписка'],
  ['admin.html', 'Панель: сводка'],
  ['admin-lessons.html', 'Панель: уроки'],
  ['admin-lesson.html', 'Панель: урок'],
  ['admin-tests.html', 'Панель: тесты'],
  ['admin-test.html', 'Панель: тест'],
  ['admin-essays.html', 'Панель: сочинения'],
  ['admin-essay.html', 'Панель: проверка'],
  ['admin-students.html', 'Панель: ученики'],
  ['admin-payments.html', 'Панель: оплаты'],
  ['admin-prices.html', 'Панель: цены'],
  ['admin-reviewers.html', 'Панель: проверяющие'],
  ['admin-reviews.html', 'Панель: отзывы'],
  ['reviewer.html', 'Проверяющий: сочинения'],
];

function buildProtoNav() {
  const currentFile = location.pathname.split('/').pop() || 'index.html';

  const root = document.createElement('div');
  root.className = 'proto-nav';

  const toggle = document.createElement('button');
  toggle.className = 'proto-nav__toggle';
  toggle.type = 'button';
  toggle.textContent = 'Страницы';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'proto-nav-panel');

  const panel = document.createElement('nav');
  panel.className = 'proto-nav__panel';
  panel.id = 'proto-nav-panel';
  panel.setAttribute('aria-label', 'Страницы прототипа');

  for (const [file, title] of PROTO_PAGES) {
    const link = document.createElement('a');
    link.className = 'proto-nav__link';
    link.href = file;
    link.textContent = title;
    if (file === currentFile) {
      link.classList.add('proto-nav__link--current');
      link.setAttribute('aria-current', 'page');
    }
    panel.append(link);
  }

  root.append(toggle, panel);
  document.body.append(root);

  const setOpen = (open) => {
    root.classList.toggle('proto-nav--open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };

  toggle.addEventListener('click', () => setOpen(!root.classList.contains('proto-nav--open')));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
    }
  });
  document.addEventListener('click', (event) => {
    if (!root.contains(event.target)) {
      setOpen(false);
    }
  });
}

buildProtoNav();

// Статичный хостинг отвечает на POST ошибкой 405, поэтому форма входа, кода и кабинета просто переводит
// на свой адрес, ничего не отправляя. Подключён после form-check.js: неверные формы он уже остановил.
document.addEventListener('submit', (event) => {
  const form = event.target;
  if (event.defaultPrevented || form.method !== 'post' || form.getAttribute('action').startsWith('#')) {
    return;
  }
  event.preventDefault();
  location.href = form.action;
});
