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
  updateLabel();
  button.hidden = false;
})();
