# my-blog

마크다운 파일을 읽어 정적 블로그 웹사이트로 변환하는 프로젝트.

## 핵심 원칙

- **프레임워크 없이 HTML, CSS, JavaScript만 사용한다.** React, Vue, Tailwind, Sass, TypeScript, 정적 사이트 생성기(Astro, Eleventy 등)를 도입하지 않는다.
- **외부 의존성을 두지 않는다.** npm 패키지와 CDN 없이 Node.js 내장 모듈과 브라우저 표준 API로 해결한다. 꼭 필요하면 추가하기 전에 사용자에게 묻는다.
- **읽기 경험이 우선이다.** 장식이나 기능보다 본문 가독성을 먼저 고려한다.

## 동작 방식

`build.js`가 `posts/*.md`를 읽어 HTML로 변환하고 `dist/`에 출력한다. 변환은 빌드 시점에 끝내며, 브라우저 JavaScript는 테마 전환과 검색에만 쓴다. JavaScript가 꺼져 있어도 글은 읽을 수 있어야 한다.

```
posts/          글 원본 (.md), 파일명이 URL이 된다: hello-world.md → posts/hello-world.html
site.config.js  블로그 이름과 소개 문구
build.js        빌드 스크립트. 태그 페이지(dist/tags/)도 만든다
lib/            markdown.js(변환기), front-matter.js(글 정보 파싱과 검증)
templates/      layout.html(공통 틀), list.html(글 목록, 태그), post.html(본문)
assets/         style.css, theme.js, search.js, images/
test/           node --test로 실행하는 테스트
dist/           빌드 결과물. 직접 수정하지 않고 git에도 올리지 않는다
```

- 템플릿의 `{{name}}`은 이스케이프한 텍스트, `{{{name}}}`은 HTML 그대로 치환한다. 사용자 입력에는 `{{name}}`을 쓴다.
- 검색은 첫 화면에 이미 있는 글 목록을 제목, 요약, 태그로 거른다. `fetch`는 서버 없이 열면 동작하지 않으므로 쓰지 않는다.
- 구조를 바꾸면 이 문서도 함께 고친다.

## 명령어

```
node build.js     # 전체 빌드
node --test       # 테스트 (Node 내장 테스트 러너)
```

내부 링크와 에셋은 상대 경로로 써서, 서버 없이 `dist/index.html`을 바로 열거나 하위 경로에 배포해도 동작하게 한다.

## 배포

`master`에 푸시하면 `.github/workflows/deploy.yml`이 테스트와 빌드를 거쳐 `dist/`를 GitHub Pages에 배포한다. 테스트나 빌드가 실패하면 배포하지 않는다.

- 주소: https://kdw0971-sys.github.io/my-blog/
- 저장소가 공개이므로 `draft: true`인 글도 원본은 누구나 볼 수 있다.

## 글 형식

```markdown
---
title: 글 제목
date: 2026-01-15
description: 목록과 meta 태그에 쓰는 한 줄 요약
tags: [javascript, css]
draft: false
---

본문은 h2(##)부터 시작한다. h1은 title로 자동 생성된다.
```

- `title`과 `date`는 필수다. 빠졌거나 날짜 형식이 틀리면 파일명을 포함한 오류를 내고 빌드를 중단한다.
- `draft: true`인 글은 빌드에서 제외한다.
- 목록은 `date` 내림차순으로 정렬한다.
- 파일명이 겹치는 태그(`CSS`와 `css` 등)는 빌드 오류로 처리한다. 표기를 하나로 통일한다.
- 이미지는 `assets/images/`에 두고 `../assets/images/파일명`으로 참조한다. 다른 글은 `파일명.html`로 링크한다.
- 지원 문법: 제목, 문단, 굵게, 기울임, 취소선, 링크, 이미지, 순서 있는/없는 목록(중첩 포함), 인용문, 인라인 코드, 코드 블록, 표, 구분선.
- 코드와 일반 텍스트, front matter 값은 HTML 이스케이프한다. 본문에 직접 쓴 HTML 태그도 글자로 표시한다. 코드 블록 안의 마크다운 문법은 변환하지 않는다.

## 디자인

- 본문 폭은 최대 약 `42rem`, 글자 크기는 `1rem` 이상, 줄 간격은 1.7 이상으로 한다.
- 한글 본문에는 `word-break: keep-all`과 `overflow-wrap: break-word`를 함께 적용한다.
- 글꼴은 한글을 포함한 시스템 글꼴을 쓴다. 웹폰트는 불러오지 않는다.
- 여백과 타이포그래피로 위계를 만든다. 그림자, 그라데이션, 애니메이션은 최소화하고 강조색은 하나만 쓴다.

### 다크 모드

- 색상은 모두 `:root`의 CSS 변수에 `light-dark(라이트, 다크)`로 정의하고, 다른 곳에 색상 값을 직접 쓰지 않는다.
- 기본값은 시스템 설정(`prefers-color-scheme`)을 따른다. 사용자가 토글로 고른 값은 `localStorage`에 저장하고 시스템 설정보다 우선한다.
- 저장된 테마는 `<head>`의 짧은 인라인 스크립트로 첫 렌더링 전에 적용해 화면 깜빡임을 막는다.
- 두 테마 모두 본문 명도 대비 4.5:1 이상을 지킨다. 코드 블록, 표, 인용문도 두 테마에서 확인한다.

### 모바일

- 모바일 스타일을 기본으로 작성하고 `min-width` 미디어 쿼리로 넓은 화면을 확장한다.
- 320px 폭에서도 페이지 전체에 가로 스크롤이 생기지 않아야 한다. 긴 코드와 표는 해당 요소 안에서만 스크롤한다.
- 이미지는 `max-width: 100%`, 버튼 등 터치 영역은 최소 44×44px로 한다.

## 코드 규칙

- 모든 파일은 UTF-8로 읽고 쓴다. 개발 환경이 Windows이므로 경로는 `node:path`로 다루고, 마크다운의 CRLF 줄바꿈도 처리한다.
- Node 코드는 CommonJS(`require`)로 작성한다. `package.json` 없이 동작하게 하기 위해서다.
- 시맨틱 HTML(`article`, `nav`, `time` 등)을 쓰고 `<html lang="ko">`를 지정한다. 키보드 포커스 표시를 없애지 않는다.

## 작업 완료 전 확인

- `node build.js`가 오류 없이 끝나는지 확인한다.
- 마크다운 변환기를 고쳤다면 테스트를 추가하고 `node --test`를 통과시킨다.
- 화면을 고쳤다면 브라우저에서 라이트/다크 모드와 모바일(375px)/데스크톱 폭을 모두 확인한다.
