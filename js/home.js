// Отзывы: окно с перепиской и отбор по экзамену. Подключается после shared.js и sheets.js.

// Переписка лежит в <template> внутри карточки: окно одно, содержимое подставляется перед открытием.
const reviewModal = document.getElementById('review-modal');

document.addEventListener('click', (event) => {
  const opener = event.target.closest('[data-review-open]');
  if (!opener || !reviewModal) {
    return;
  }
  const review = opener.closest('.review');
  const chat = review.querySelector('[data-review-chat]').content.cloneNode(true);
  reviewModal.querySelector('[data-review-heading]').textContent = review.dataset.reviewTitle;
  reviewModal.querySelector('[data-review-body]').replaceChildren(chat);
  openSheet(reviewModal);
});

const reviewsFilter = document.querySelector('[data-reviews-filter]');
const reviewsList = document.querySelector('[data-reviews]');
const reviewsMore = document.querySelector('[data-reviews-more]');

// Длинный список на телефоне свёрнут до четырёх отзывов (css/blocks.css, reviews--folded). Класс ставится
// отсюда, поэтому без скрипта видны все. Отбор по экзамену разворачивает список: отобранных и так мало.
if (reviewsList && reviewsMore && reviewsList.classList.contains('reviews--list')) {
  reviewsList.classList.add('reviews--folded');
  reviewsMore.addEventListener('click', () => {
    reviewsList.classList.remove('reviews--folded');
  });
}

if (reviewsFilter && reviewsList) {
  reviewsFilter.addEventListener('change', async (event) => {
    const exam = event.target.value;
    await fadeOut([reviewsList]);
    reviewsList.classList.remove('reviews--folded');
    reviewsList.querySelectorAll('.review').forEach((review) => {
      review.hidden = exam !== 'all' && review.dataset.exam !== exam;
    });
    fadeIn(reviewsList);
  });
}
