'use strict';

(() => {
  const normalize = (text) => text.normalize('NFC').toLowerCase();
  const input = document.querySelector('#search-input');
  const status = document.querySelector('.search-status');
  const posts = [...document.querySelectorAll('.post-item')].map((element) => ({
    element,
    text: normalize(
      [...element.querySelectorAll('.post-title, .post-description, .tag')]
        .map((part) => part.textContent)
        .join('\n')
    ),
  }));

  /** 입력한 단어가 모두 들어 있는 글만 보여준다. */
  function filter() {
    const words = normalize(input.value).split(/\s+/).filter(Boolean);
    let count = 0;
    for (const post of posts) {
      const matches = words.every((word) => post.text.includes(word));
      post.element.hidden = !matches;
      if (matches) count += 1;
    }
    if (!words.length) status.textContent = '';
    else status.textContent = count ? `검색 결과 ${count}개` : '검색 결과가 없습니다.';
  }

  input.addEventListener('input', filter);
  // 뒤로 가기로 돌아왔을 때 브라우저가 복원한 검색어를 반영한다.
  window.addEventListener('pageshow', filter);
  document.querySelector('.search').hidden = false;
})();
