'use strict';

(() => {
  const root = document.documentElement;
  const button = document.querySelector('.theme-toggle');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  const currentTheme = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light');
  const nextTheme = () => (currentTheme() === 'dark' ? 'light' : 'dark');

  function updateLabel() {
    button.textContent = nextTheme() === 'dark' ? '다크 모드' : '라이트 모드';
    button.setAttribute('aria-label', `${button.textContent}로 전환`);
  }

  button.addEventListener('click', () => {
    const theme = nextTheme();
    root.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // 저장소를 쓸 수 없으면 현재 페이지에만 적용한다.
    }
    updateLabel();
  });

  systemDark.addEventListener('change', updateLabel);
  // 뒤로 가기로 되살아난 페이지에는 다른 페이지에서 바꾼 테마가 반영되어 있지 않다.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    try {
      const theme = localStorage.getItem('theme');
      if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
    } catch {
      // 저장소를 쓸 수 없으면 현재 테마를 유지한다.
    }
    updateLabel();
  });
  updateLabel();
  button.hidden = false;
})();
