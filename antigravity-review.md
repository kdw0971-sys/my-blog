# 코드 리뷰 (Antigravity)

리뷰일: 2026-12-29

## 결론 요약

전반적인 코드 품질과 보안 설계가 탄탄합니다. `lib/markdown.js`의 입력 `\0` 제거·HTML 이스케이프·허용 스킴 검사, `build.js`의 단일 패스 템플릿 치환과 오류 시 기존 `dist/` 보존, 두 웹앱의 DOM API 사용(`innerHTML` 미사용) 등 기본기가 잘 갖춰져 있습니다.

**높음** 심각도의 문제나 XSS 같은 즉각적인 보안 취약점은 찾지 못했습니다. 추가로 발견한 문제는 **보통 3건, 낮음 7건**이며, 가장 먼저 손볼 만한 항목은 다음과 같습니다.

1. 키보드 포커스 시 `본문으로 건너뛰기` 링크(`.skip-link`)가 `.site-header` 뒤에 가려져 보이지 않을 가능성이 큽니다(CSS 쌓임 맥락 기준).
2. `apps/2048/main.js`의 스와이프 입력이 `lostpointercapture`와 마우스 버튼 상태(`event.buttons`)를 확인하지 않아 캡처가 풀린 뒤 호버만으로 타일이 움직일 수 있습니다.
3. Node 검증용으로 설계된 `apps/2048/game.js`와 `apps/pixel-art/pixels.js`에 대한 자동 테스트가 `test/`에 없어 CI(`node --test`)에서 회귀를 잡지 못합니다.

기존 평가(`apps/2048/review.md`, `apps/pixel-art/review.md`)가 이미 찾고 수정한 문제(2048의 320px 7자리 점수 넘침, 픽셀 아트의 뒤로 가기 라디오 상태 불일치)는 제외했습니다.

---

## 문제 목록

### 1. [보통] 포커스된 `.skip-link`가 `.site-header` 뒤에 가려짐 (접근성)

- **위치**: [style.css](assets/style.css#L49-L68), [layout.html](templates/layout.html#L20-L21)
- **근거**:
  - `layout.html`에서 `<a class="skip-link">`가 `<header class="site-header">`보다 **앞**에 옵니다.
  - `.skip-link`는 `position: absolute`이지만 `z-index`가 지정되지 않았습니다(`auto`).
  - `.site-header`는 불투명한 `background: var(--header-bg)`를 가지며, 67줄의 `clip-path: inset(0 -100vmax)` 때문에 CSS 사양상 **새 쌓임 맥락(stacking context, 레벨 0)**을 만듭니다.
  - 같은 쌓임 레벨(0)에서는 DOM 순서가 뒤인 `.site-header`가 위에 그려집니다.
  - `.skip-link`의 위치가 `top: 0.5rem`이고 `.site-header`는 페이지 최상단에서 `padding: 1rem 0`과 최소 44px 높이 항목을 감싸므로 위치가 겹칩니다.
  - *(실제 브라우저에서 렌더링해 확인하지는 못했으며, CSS 쌓임 맥락 사양에 따른 코드 분석 결과입니다.)*
- **기대와 실제**:
  - **기대**: Tab 키로 처음 포커스를 옮기면 헤더 위에 `본문으로 건너뛰기` 링크가 또렷이 보인다.
  - **실제**: 링크가 `.site-header` 배경 뒤에 가려져 시각적으로 보이지 않는다.
- **수정 제안**: `.skip-link` 또는 `.skip-link:focus`에 `z-index: 1` 이상을 추가합니다. (필요 시 `min-height: 44px; display: inline-flex; align-items: center;`도 함께 고려할 수 있습니다.)

### 2. [보통] 2048 스와이프 처리에 `lostpointercapture` 및 `event.buttons` 검사 누락 (버그)

- **위치**: [main.js](apps/2048/main.js#L207-L228)
- **근거 / 재현 시나리오**:
  - `pointerdown`에서 `swipe = { x, y }`를 설정하고 `setPointerCapture`를 호출하지만, 정리 이벤트는 `pointerup`과 `pointercancel`만 등록돼 있고 `lostpointercapture`는 처리하지 않습니다.
  - `pointermove`도 `if (!swipe || !event.isPrimary) return;`만 검사하고 `event.buttons & 1`을 확인하지 않습니다.
  - 비교: 같은 저장소의 [apps/pixel-art/main.js](apps/pixel-art/main.js#L226-L237)는 같은 원인으로 `event.buttons & 1` 검사와 `lostpointercapture`를 모두 넣고 있습니다.
  - 마우스로 게임판을 누른 채 우클릭·창 전환(Alt+Tab)·시스템 제스처 등으로 `pointerup`이 오기 전에 포인터 캡처가 해제되면 `swipe`가 `null`로 초기화되지 않습니다. 이후 버튼을 누르지 않고 판 위에서 마우스를 24px 이상 움직이기만 해도 타일이 이동할 수 있습니다.
  - *(실제 브라우저 재현은 실행하지 못했습니다.)*
- **기대와 실제**:
  - **기대**: 포인터 캡처가 해제되거나 마우스 왼쪽 버튼이 눌려 있지 않으면 스와이프 상태가 해제되어 호버로 타일이 움직이지 않는다.
  - **실제**: `swipe`가 남아 있는 상태에서 `pointermove`가 발생하면 클릭 없이도 이동한다.
- **수정 제안**:
  - 정리 이벤트 목록에 `lostpointercapture`를 추가합니다.
  - `pointermove`에서 `if (event.pointerType === 'mouse' && !(event.buttons & 1)) { swipe = null; return; }` (또는 `if (!(event.buttons & 1))`)를 확인합니다.

### 3. [보통] `game.js`와 `pixels.js`에 대한 자동 테스트 누락 (테스트 누락)

- **위치**: `test/`, [deploy.yml](.github/workflows/deploy.yml#L28), [apps/2048/spec.md](apps/2048/spec.md#L127), [apps/pixel-art/spec.md](apps/pixel-art/spec.md#L132)
- **근거**:
  - 두 앱의 `spec.md`는 `globalThis.Game2048`과 `globalThis.PixelArt`를 Node에서 직접 `require`해 검증할 수 있도록 설계했습니다.
  - 그러나 현재 확인한 `test/` 파일은 `build.test.js`, `front-matter.test.js`, `markdown.test.js`뿐입니다(`test/` 디렉터리 목록 조회는 도구 제한으로 하지 못했으므로, 별도 이름의 테스트 파일 존재 여부는 **추측/미확인**입니다).
  - 두 `review.md`도 "직접 만든 Node 스크립트로 확인했다"고만 기록하며 해당 스크립트는 저장소 테스트에 포함되지 않았습니다.
  - 배포 워크플로가 `node --test`를 실행하지만 두 웹앱의 핵심 로직은 CI 검증 대상에서 빠져 있습니다.
- **기대와 실제**:
  - **기대**: `node --test` 실행 시 블로그 생성기뿐 아니라 순수 모듈인 `game.js`와 `pixels.js`의 핵심 규칙·경계값도 자동 검증된다.
  - **실제**: 앱 로직 수정 시 회귀 오류가 있어도 배포 파이프라인에서 걸러지지 않는다.
- **수정 제안**: 각 앱의 spec 검증 항목(이동/합치기/승리/게임오버, 선 잇기/불변성/`toRgba`/`parsePixels`/`fileName`)을 `test/2048.test.js`, `test/pixel-art.test.js`로 추가합니다. (`apps/{앱}/` 파일 수 제한 규칙과도 충돌하지 않습니다.)

### 4. [낮음] `readApp`이 배포 제외 파일이나 비이미지 파일을 `preview`로 허용 (버그/배포)

- **위치**: [build.js](build.js#L12), [build.js](build.js#L46-L52), [build.js](build.js#L225-L230)
- **근거**:
  - `readApp`은 `preview`가 폴더 안에 있고 파일인지(`isFile`)만 검사합니다.
  - `"preview": "spec.md"`(또는 `"app.json"`, `"review.md"`)를 넣으면 빌드는 성공하고 `index.html`에 `<img src="apps/<slug>/spec.md">`가 출력되지만, 226–229줄의 `fs.cpSync` 필터가 `APP_PRIVATE_FILES`를 제외하므로 `dist/`에서 깨진 이미지가 됩니다.
  - `"preview": "index.html"` 같은 비이미지 파일도 오류 메시지("이미지 파일이어야 합니다")와 달리 통과합니다.
  - 부수적으로, `!path.relative(dir, path.join(dir, preview)).startsWith('..')`는 폴더 안에 `..thumb.png`처럼 점 두 개로 시작하는 정상 파일명이 있을 때 오탐으로 거부합니다.
- **기대와 실제**:
  - **기대**: 배포되지 않는 파일이나 이미지가 아닌 파일은 빌드 단계에서 거부하고, 정상 파일명(`..thumb.png` 등)은 허용한다.
  - **실제**: 잘못된 `preview`가 통과해 깨진 `<img>`로 배포될 수 있다.
- **수정 제안**: `const rel = path.relative(dir, path.join(dir, preview));`로 구한 뒤 `rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)` 여부, `APP_PRIVATE_FILES.includes(rel)` 여부, 허용 이미지 확장자(`.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.svg`, `.avif`) 여부를 검사합니다. 관련 케이스를 `test/build.test.js`에 추가하면 좋습니다.

### 5. [낮음] `preview` 생략 시 `iframe`의 포커스 차단 속성이 일부 브라우저에서만 동작 (보안/호환성)

- **위치**: [build.js](build.js#L128)
- **근거**:
  - `<iframe ... inert allow="focus-without-user-activation 'none'">`을 사용하며 `sandbox` 속성은 없습니다.
  - `focus-without-user-activation` Permissions Policy는 Chromium 158+에서만 지원되며, 구버전 Chromium·Firefox·Safari는 이를 무시합니다.
  - 현재 두 앱(`2048`, `pixel-art`)은 모두 `preview.svg`를 사용하므로 당장 영향은 없지만, 향후 `preview`를 생략한 웹앱이 `autofocus`나 초기 `focus()`를 호출하면 비지원 브라우저에서 블로그 메인 페이지의 포커스를 빼앗을 수 있습니다. 또한 동일 출처에서 `sandbox` 없이 실행되므로 초기 로드 시 `localStorage` 쓰기나 오디오/타이머 실행도 막히지 않습니다.
- **기대와 실제**:
  - **기대**: `preview` 없는 앱 카드도 모든 주요 브라우저에서 포커스를 빼앗거나 부작용을 일으키지 않는다.
  - **실제**: `focus-without-user-activation` 미지원 브라우저에서는 `inert`만으로 `autofocus`/`focus()`를 막을 수 없다.
- **수정 제안**: 장기적으로는 모든 공개 앱에 정적 `preview` 이미지를 권장·필수화하는 것이 가장 확실합니다. `iframe` 폴백을 유지한다면 `sandbox` 도입 시 `allow-same-origin` 제외로 인한 `localStorage`(`theme`) 접근 차단과 `allow-scripts` 허용 범위를 함께 검토해야 합니다.

### 6. [낮음] `front-matter.js`의 `parseTags`와 `unquote`가 잘못된 따옴표를 조용히 오해석 (버그)

- **위치**: [front-matter.js](lib/front-matter.js#L5-L8), [front-matter.js](lib/front-matter.js#L16-L23)
- **근거 / 예시** (코드 추적 결과):
  - `tags: ["a"b, c]` → 정규식 `\s*(?:"[^"]*"|'[^']*'|[^,]+)`가 `"a"`, `b`, ` c`로 쪼개어 오류 없이 `['a', 'b', 'c']`를 반환합니다.
  - `tags: ["a", "b]` → 닫히지 않은 따옴표인데 오류 없이 `['a', '"b']`를 반환합니다.
  - `title: "a" "b"` → `unquote`의 탐욕적 `(.*)`가 양끝 따옴표만 벗겨 `a" "b`를 반환합니다.
- **기대와 실제**:
  - **기대**: 다른 front matter 문법 오류와 동일하게 파일명을 포함한 오류를 내며 빌드를 중단한다.
  - **실제**: 태그가 의도치 않게 분리되거나 깨진 따옴표가 그대로 HTML에 출력된다.
- **수정 제안**: `parseTags`에서 쉼표 단위로 따옴표 짝과 앞뒤 공백을 엄격히 검증하고(문자/구분자 순회 파서로 대체하면 단순해짐), `unquote`는 감싼 따옴표 외에 내부에 이스케이프되지 않은 같은 따옴표가 있으면 오류를 내도록 보완합니다. 관련 테스트를 `test/front-matter.test.js`에 추가합니다.

### 7. [낮음] 표 래퍼(`<div class="table-wrap" tabindex="0">`)에 역할과 접근 가능한 이름 누락 (접근성)

- **위치**: [markdown.js](lib/markdown.js#L178)
- **근거**: 키보드 가로 스크롤을 위해 `tabindex="0"`을 부여했으나 `role="region"`과 `aria-label`이 없습니다.
- **기대와 실제**:
  - **기대**: 스크린 리더 사용자가 포커스 가능한 스크롤 영역에 진입할 때 "표, 영역"처럼 용도를 파악할 수 있다.
  - **실제**: 이름 없는 일반 `<div>`로 탐색된다.
- **수정 제안**: `<div class="table-wrap" tabindex="0" role="region" aria-label="표">`로 보완합니다.

### 8. [낮음] `assets/theme.js`의 bfcache 복원 시 테마 동기화 누락 (버그)

- **위치**: [theme.js](assets/theme.js#L1-L30) (비교: [search.js](assets/search.js#L31))
- **재현 시나리오**:
  1. 메인 페이지(`index.html`)를 라이트 모드로 연다.
  2. 글 페이지로 이동한 뒤 다크 모드로 전환한다(`localStorage.theme = 'dark'`).
  3. 브라우저 뒤로 가기로 돌아온다. bfcache에서 페이지가 복원되면 `<head>` 인라인 스크립트가 다시 실행되지 않습니다.
- **기대와 실제**:
  - **기대**: 저장된 최신 테마(다크)와 버튼 라벨이 복원된 페이지에도 바로 반영된다.
  - **실제**: `pageshow` 리스너가 없어 이전 테마(라이트)가 그대로 표시된다. *(브라우저 실제 복원 동작은 실행해 확인하지 못했습니다.)*
- **수정 제안**: `window.addEventListener('pageshow', ...)`에서 `localStorage.getItem('theme')`을 다시 읽어 `root.dataset.theme`을 갱신(값이 없으면 삭제)하고 `updateLabel()`을 호출합니다.

### 9. [낮음] 배포 워크플로에 `pull_request` 검증 트리거 누락 (배포)

- **위치**: [deploy.yml](.github/workflows/deploy.yml#L3-L6)
- **근거**: `push`(`master`)와 `workflow_dispatch`만 설정되어 있습니다.
- **기대와 실제**:
  - **기대**: PR 기반 작업을 할 경우 병합 전에 `node --test`와 `node build.js`가 자동 실행된다.
  - **실제**: PR을 올려도 CI가 돌지 않아 `master`에 병합한 뒤에야 실패를 알게 된다.
- **수정 제안**: PR을 사용한다면 테스트/빌드만 실행하는 `pull_request` 트리거(또는 별도 `ci.yml`)를 추가합니다. (참고: `deploy.yml`의 `actions/*` 메이저 태그는 모두 실존함을 웹 검색으로 확인했습니다. 배포 파이프라인 자체의 권한·동시성 설정은 적절하며 `deploy-pages` 방식이라 `.nojekyll`도 불필요합니다.)

### 10. [낮음] `CLAUDE.md` 웹앱 규칙과 승인된 `spec.md` 간 문구 충돌 (규칙 위반/불일치)

- **위치**: [CLAUDE.md](CLAUDE.md#L22-L25), [apps/2048/spec.md](apps/2048/spec.md#L41), [apps/pixel-art/spec.md](apps/pixel-art/spec.md#L39)
- **근거**:
  - `CLAUDE.md` 22줄은 `모든 웹앱은 /apps/{앱이름}/ 폴더 안에 자체 완결된다.`라고 규정합니다.
  - `CLAUDE.md` 25줄은 `모든 웹앱은 블로그의 색상 팔레트를 따른다. style.css의 CSS 변수를 참조할 것.`이라고 규정합니다.
  - 두 앱의 `spec.md`는 `file://` 독립 동작을 위해 블로그 파일을 참조하지 않는 쪽을 택하고, 변수 이름과 색상 값을 복사해 넣었습니다(2048과 pixel-art의 `--bg`, `--text`, `--accent`, `--surface` 값은 `assets/style.css`와 일치합니다).
- **기대와 실제**:
  - **기대**: 지침 문서가 실제 권장 방식과 일치해 다음 웹앱의 Plan/Build/Review가 같은 기준으로 움직인다.
  - **실제**: 규칙 간 해석 충돌이 남아 있고, 향후 `assets/style.css`의 색상이 바뀌면 기존 웹앱과 색이 어긋날 수 있다.
- **수정 제안**: `CLAUDE.md` 25줄을 현실에 맞게 "`assets/style.css`의 CSS 변수 이름과 색상 값을 앱 내부 `style.css`에 복사해 맞춘다(또는 참조가 필요할 때만 상대 경로로 연결한다)" 등으로 명확히 정리합니다.

---

## 기존 평가에 대한 의견

### `apps/2048/review.md`
- 전반적으로 규칙 검증, 빠른 연속 입력 검증, `localStorage` 손상·차단 대응, 대비 검증, 미확인 항목 고지가 매우 꼼꼼합니다.
- **보완할 점 / 놓친 판단**:
  1. **스와이프 `lostpointercapture`·`event.buttons` 누락**: 마우스 끌기와 합성 터치 이벤트를 통과로 판단했으나, 포인터 캡처 유실 시 호버 이동으로 타일이 움직일 수 있는 문제(위 문제 2)를 놓쳤습니다.
  2. **문제 1 수정의 폰트 여유 폭**: `.top` 간격을 16px→8px로 줄여 "304px 안에 들어간다"고 기록했습니다. 문서에 적힌 기존 측정값(309.5px) 기준으로는 `301.5px`가 되어 여유가 약 2.5px뿐입니다. OS/브라우저별 글꼴 너비(`tabular-nums` 숫자 폭)에 따라 다른 환경에서는 7자리 점수가 여전히 수 px 넘칠 수 있습니다(**추측**). 실플레이에서 7자리 점수 도달 가능성이 매우 낮다는 점을 감안하면 "낮음" 판정과 현행 유지 자체는 합리적입니다.
  3. **`CLAUDE.md` 규칙 충돌 언급 없음**: 2048은 승인된 `spec.md`를 충실히 따랐지만, `CLAUDE.md` 25줄 문구와의 불일치(위 문제 10)는 짚지 않았습니다.

### `apps/pixel-art/review.md`
- 뒤로 가기 시 라디오 선택 복원과 `change` 이벤트 미발생 버그를 실제로 잡아내고 `pageshow` + `syncColor()`로 수정한 점, PNG 픽셀 단위 디코딩 검증, `lostpointercapture`와 양손 버튼 해제까지 확인한 점이 매우 훌륭합니다.
- 기존 평가의 기술적 판단 중 **틀렸다고 볼 만한 항목은 찾지 못했습니다.**
- 다만 `apps/2048/review.md`와 마찬가지로 `CLAUDE.md` 25줄 문구와의 불일치(문제 10)와 `test/`에 영구 자동 테스트가 남지 않은 점(문제 3)은 별도로 관리할 필요가 있습니다.

---

## 확인한 방법과 확인하지 못한 것

### 확인한 방법
- 파일 읽기 도구로 다음 파일 전체를 직접 읽어 코드·규칙·명세·기존 평가를 교차 검토했습니다.
  - 루트·설정·배포: `CLAUDE.md`, `site.config.js`, `build.js`, `.github/workflows/deploy.yml`
  - 생성기·템플릿·에셋: `lib/front-matter.js`, `lib/markdown.js`, `templates/layout.html`, `templates/list.html`, `templates/post.html`, `assets/style.css`, `assets/theme.js`, `assets/search.js`
  - 테스트: `test/build.test.js`, `test/front-matter.test.js`, `test/markdown.test.js`
  - 앱(`apps/2048/`): `spec.md`, `review.md`, `app.json`, `index.html`, `style.css`, `game.js`, `main.js`, `preview.svg`
  - 앱(`apps/pixel-art/`): `spec.md`, `review.md`, `app.json`, `index.html`, `style.css`, `pixels.js`, `main.js`, `preview.svg`
- 외부 사양(`focus-without-user-activation` 브라우저 지원 범위, GitHub Actions 메이저 버전 실존 여부)은 웹 검색으로 사실 확인했습니다.
- 셸 명령 실행 없이 정적 분석과 수동 코드 추적으로만 검증했습니다.

### 확인하지 못한 것
- **실행·테스트 결과**: `node --test`, `node build.js` 실행 결과 및 실제 `dist/` 산출물 검증(셸 실행 권한 없음).
- **디렉터리 전체 목록 및 git 상태**: 파일 목록 조회 도구가 없어 위에서 읽은 파일 외에 `lib/`, `assets/`, `templates/`, `test/`, `apps/2048/`, `apps/pixel-art/`에 참조되지 않은 추가 파일이나 임시 파일이 있는지 확인하지 못했습니다(`test/search.test.js`, `test/theme.test.js`, `test/2048.test.js`, `test/pixel-art.test.js`, `test/game.test.js`, `test/pixels.test.js` 및 루트 `package.json`은 없는 것을 확인함).
- **실제 브라우저 동작**:
  - 문제 1(`.skip-link`가 `.site-header`에 가려지는 현상)의 실제 시각적 겹침
  - 문제 2(`apps/2048/main.js`의 캡처 유실 후 호버 이동)의 브라우저별 재현
  - 문제 8(`assets/theme.js`의 bfcache 복원 시 테마 불일치)의 브라우저별 재현
  - 실제 모바일 터치 기기에서의 스와이프/그리기/스크롤·다운로드, OS `prefers-reduced-motion` 설정, 스크린 리더 음성 출력, 320px/667×375 등 다양한 뷰포트의 실제 렌더링과 글꼴 메트릭
- **저장소 기본 브랜치 설정**: `.github/workflows/deploy.yml`의 `branches: [master]`가 실제 원격 기본 브랜치와 일치하는지 여부
- **색상 대비의 정밀 수치**: 정적 코드상 극단적인 저대비 조합은 보이지 않았으나 도구로 정확한 명암비를 계산하지는 않았습니다.
