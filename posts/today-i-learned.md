---
title: 오늘 배운 것
date: 2026-12-29
description: 클로드 코드로 블로그를 만들면서 배운 HTML, CSS, JavaScript의 역할을 정리했습니다.
tags: [웹개발, 일상]
---

클로드 코드와 함께 이 블로그를 만들었습니다. 프레임워크 없이 HTML, CSS, JavaScript만 썼더니 세 가지가 각각 무슨 일을 하는지 잘 보였습니다.

## 한눈에 보기

| 언어 | 역할 | 이 블로그에서 하는 일 |
| :--- | :--- | :--- |
| HTML | 내용과 구조 | 제목, 본문, 글 목록 |
| CSS | 모양과 배치 | 색상, 여백, 모바일 화면 |
| JavaScript | 동작 | 테마 전환, 글 검색 |

## HTML: 내용과 구조

HTML은 페이지에 무엇이 있는지 알려줍니다. 어디가 제목이고 어디가 문단인지 태그로 표시합니다.

```html
<article>
  <h1>오늘 배운 것</h1>
  <p>클로드 코드와 함께 이 블로그를 만들었습니다.</p>
</article>
```

## CSS: 모양과 배치

CSS는 HTML로 만든 내용을 어떻게 보여줄지 정합니다. 색상을 변수로 모아 두면 한 곳만 고쳐도 블로그 전체에 반영됩니다. 위쪽 헤더를 하늘색으로 바꿀 때도 이 방법을 썼습니다.

```css
:root {
  --header-bg: light-dark(#bfe6fb, #17415c);
}

.site-header {
  background: var(--header-bg);
}
```

`light-dark()`에는 라이트 모드와 다크 모드에서 쓸 색을 차례로 적습니다.

## JavaScript: 동작

JavaScript는 사용자의 행동에 반응합니다. 테마 버튼을 누르면 화면 색이 바뀌고, 검색어를 입력하면 맞는 글만 남습니다. 버튼을 처리하는 코드를 간단히 줄이면 이런 모양입니다.

```js
button.addEventListener('click', () => {
  document.documentElement.dataset.theme = 'dark';
});
```

이 블로그에서는 JavaScript가 한 가지 일을 더 합니다. `node build.js`를 실행하면 마크다운으로 쓴 글을 읽어 HTML 파일로 바꿔 줍니다. JavaScript는 브라우저 밖에서도 쓸 수 있습니다.

## 정리

- **HTML**은 내용을 담습니다.
- **CSS**는 내용을 보기 좋게 꾸밉니다.
- **JavaScript**는 페이지를 움직이게 합니다.

역할이 나뉘어 있어서 고칠 곳을 찾기도 쉽습니다. 색을 바꾸고 싶으면 CSS를, 버튼의 동작을 바꾸고 싶으면 JavaScript를 보면 됩니다.
