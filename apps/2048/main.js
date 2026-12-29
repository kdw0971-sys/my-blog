'use strict';

(() => {
  const { createGame, move, continueGame } = globalThis.Game2048;

  const BEST_KEY = 'app-2048-best';
  const MOVE_MS = 100; // style.css의 .tile transition 시간과 같아야 한다.
  const STATUS_DELAY_MS = 300;
  const SWIPE_PX = 24;
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const tilesLayer = $('tiles');
  const resultPanel = $('result');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const elements = new Map(); // 타일 id → 바깥 요소
  let state = createGame();
  let best = loadBest();
  let animationTimer = null;
  let statusTimer = null;
  let gainedSinceStatus = 0;
  let swipe = null;

  /* 최고 점수 */

  function loadBest() {
    try {
      const value = Number(localStorage.getItem(BEST_KEY));
      return Number.isSafeInteger(value) && value >= 0 ? value : 0;
    } catch {
      return 0;
    }
  }

  function saveBest() {
    // 다른 탭에서 더 높은 점수를 저장했을 수 있으므로 다시 읽어 비교한다.
    if (best <= loadBest()) return;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // 저장할 수 없으면 이 페이지에서만 최고 점수를 유지한다.
    }
  }

  /* 그리기 */

  function placeTile(element, { row, col }) {
    element.style.setProperty('--row', row);
    element.style.setProperty('--col', col);
  }

  function setFace(face, value, effect) {
    face.textContent = value;
    face.dataset.digits = String(value).length;
    face.dataset.color = value > 2048 ? 'max' : value;
    face.className = `tile-face ${effect}`;
  }

  function addTile(tile) {
    const element = document.createElement('div');
    const face = document.createElement('div');
    element.className = 'tile';
    placeTile(element, tile);
    setFace(face, tile.value, 'new');
    element.append(face);
    tilesLayer.append(element);
    elements.set(tile.id, element);
  }

  function renderInfo() {
    $('score').textContent = state.score;
    $('best').textContent = best;

    const rows = Array.from({ length: 4 }, () => Array(4).fill('빈칸'));
    for (const { row, col, value } of state.tiles) rows[row][col] = value;
    $('board-text').replaceChildren(...rows.map((row, index) => {
      const line = document.createElement('p');
      line.textContent = `${index + 1}행: ${row.join(', ')}`;
      return line;
    }));
  }

  /** 타일을 새 위치로 움직인다. 합쳐진 숫자와 새 타일은 움직임이 끝난 뒤 그린다. */
  function render({ merged }) {
    renderInfo();
    for (const element of elements.values()) element.firstChild.className = 'tile-face';

    const tilesById = new Map(state.tiles.map((tile) => [tile.id, tile]));
    for (const { id, removedId } of merged) placeTile(elements.get(removedId), tilesById.get(id));
    for (const [id, element] of elements) {
      if (tilesById.has(id)) placeTile(element, tilesById.get(id));
    }

    if (reducedMotion.matches) finishAnimation();
    else animationTimer = setTimeout(finishAnimation, MOVE_MS);
  }

  /** 화면을 현재 상태와 똑같이 맞춘다. 움직이는 중이었다면 바로 끝낸다. */
  function finishAnimation() {
    clearTimeout(animationTimer);
    animationTimer = null;

    // 전환을 끈 채 위치를 확정한다. offsetWidth를 읽어야 브라우저가 바로 반영한다.
    tilesLayer.classList.add('instant');
    void tilesLayer.offsetWidth;
    tilesLayer.classList.remove('instant');

    const ids = new Set(state.tiles.map((tile) => tile.id));
    for (const [id, element] of elements) {
      if (ids.has(id)) continue;
      element.remove();
      elements.delete(id);
    }
    for (const tile of state.tiles) {
      const element = elements.get(tile.id);
      if (!element) addTile(tile);
      else if (element.firstChild.textContent !== String(tile.value)) {
        setFace(element.firstChild, tile.value, 'merged');
      }
    }

    if (state.status !== 'playing') showResult();
  }

  /* 결과 화면과 알림 */

  function showResult() {
    const won = state.status === 'won';
    $('result-title').textContent = won ? '2048 달성!' : '게임 오버';
    $('result-score').textContent = `점수 ${state.score}점`;
    $('continue').hidden = !won;
    resultPanel.hidden = false;
    $(won ? 'continue' : 'result-new-game').focus({ preventScroll: true });
  }

  function hideResult() {
    if (resultPanel.hidden) return;
    resultPanel.hidden = true;
    board.focus({ preventScroll: true });
  }

  function announceLater() {
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      const parts = [];
      if (gainedSinceStatus) parts.push(`${gainedSinceStatus}점 얻음.`);
      parts.push(`현재 점수 ${state.score}점.`);
      if (state.status === 'won') parts.push('2048을 만들어 승리했습니다.');
      if (state.status === 'over') parts.push('게임 오버.');
      gainedSinceStatus = 0;
      $('status').textContent = parts.join(' ');
    }, STATUS_DELAY_MS);
  }

  /* 게임 진행 */

  function handleMove(direction) {
    const result = move(state, direction);
    if (!result.moved) return;

    // 앞 이동의 애니메이션이 남아 있으면 상태를 바꾸기 전에 확정한다.
    if (animationTimer !== null) finishAnimation();

    state = result.state;
    gainedSinceStatus += result.gained;
    if (state.score > best) {
      best = state.score;
      saveBest();
    }
    render(result);
    announceLater();
  }

  function startNewGame() {
    clearTimeout(animationTimer);
    animationTimer = null;
    tilesLayer.replaceChildren();
    elements.clear();
    swipe = null;
    gainedSinceStatus = 0;

    state = createGame();
    hideResult();
    renderInfo();
    finishAnimation();
    announceLater();
  }

  function keepPlaying() {
    state = continueGame(state);
    if (state.status === 'over') showResult();
    else hideResult();
    announceLater();
  }

  /* 입력 */

  document.addEventListener('keydown', (event) => {
    const direction = KEYS[event.key];
    if (!direction || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
    event.preventDefault();
    handleMove(direction);
  });

  board.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    swipe = { x: event.clientX, y: event.clientY };
    // 판 밖으로 나가거나 누른 타일이 사라져도 이어서 받는다.
    board.setPointerCapture(event.pointerId);
  });

  board.addEventListener('pointermove', (event) => {
    if (!swipe || !event.isPrimary) return;
    // 다른 버튼이 눌려 있으면 왼쪽 버튼을 떼도 pointerup이 오지 않는다.
    if (!(event.buttons & 1)) {
      swipe = null;
      return;
    }
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    swipe = null; // 손을 뗄 때까지 다시 이동하지 않는다.
    if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? 'right' : 'left');
    else handleMove(dy > 0 ? 'down' : 'up');
  });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    board.addEventListener(type, (event) => {
      if (event.isPrimary) swipe = null;
    });
  }

  $('new-game').addEventListener('click', startNewGame);
  $('result-new-game').addEventListener('click', startNewGame);
  $('continue').addEventListener('click', keepPlaying);

  renderInfo();
  finishAnimation();
})();
