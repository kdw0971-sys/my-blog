'use strict';

(() => {
  const { SIZE, createPixels, drawLine, isEmpty, toRgba, parsePixels, fileName } = globalThis.PixelArt;

  const STORAGE_KEY = 'app-pixel-art-drawing';
  const HISTORY_LIMIT = 50;
  const PNG_SCALE = 32;
  const URL_LIFETIME_MS = 60000;
  const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const PALETTE = [
    { name: '검정', color: '#000000' },
    { name: '진회색', color: '#5a5f66' },
    { name: '회색', color: '#a8adb3' },
    { name: '흰색', color: '#ffffff' },
    { name: '갈색', color: '#7a4a2b' },
    { name: '황토색', color: '#c08a4e' },
    { name: '빨강', color: '#d9343a' },
    { name: '주황', color: '#f28c28' },
    { name: '노랑', color: '#f9d648' },
    { name: '살구색', color: '#f7c9a0' },
    { name: '연두', color: '#8fce4a' },
    { name: '초록', color: '#2e8b47' },
    { name: '청록', color: '#2bb3a8' },
    { name: '하늘색', color: '#6cc4f5' },
    { name: '파랑', color: '#2b5fd0' },
    { name: '보라', color: '#7d4bb8' },
    { name: '분홍', color: '#f48fb1' },
    { name: '지우개', color: null },
  ];

  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const cursorMark = $('cursor');
  const context = $('canvas').getContext('2d');

  let pixels = loadDrawing() ?? createPixels();
  let history = []; // 되돌릴 이전 배열. 마지막이 가장 최근이다.
  let color = PALETTE[0].color;
  let stroke = null; // 그리는 중이면 { pointerId, color, last, before }
  let cursor = { x: 0, y: 0 };

  /* 자동 보관 */

  function loadDrawing() {
    try {
      return parsePixels(localStorage.getItem(STORAGE_KEY));
    } catch {
      return null;
    }
  }

  function storeDrawing() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pixels));
    } catch {
      // 보관할 수 없어도 그리기와 PNG 저장은 계속할 수 있다.
    }
  }

  /* 화면 */

  function render() {
    context.putImageData(new ImageData(toRgba(pixels, 1), SIZE), 0, 0);
  }

  function setStatus(text) {
    $('status').textContent = text;
  }

  function showCursor() {
    cursorMark.style.setProperty('--x', cursor.x);
    cursorMark.style.setProperty('--y', cursor.y);
    cursorMark.hidden = false;
  }

  function hideCursor() {
    cursorMark.hidden = true;
  }

  function announceCursor() {
    const cell = pixels[cursor.y * SIZE + cursor.x];
    const name = cell === null ? '빈칸' : PALETTE.find((item) => item.color === cell)?.name ?? cell;
    setStatus(`${cursor.y + 1}행 ${cursor.x + 1}열, ${name}`);
  }

  function selectColor(item) {
    color = item.color;
    $('color-name').textContent = `색상: ${item.name}`;
  }

  /** 뒤로 가기로 돌아오면 브라우저가 change 이벤트 없이 라디오 선택만 되살리므로 색을 다시 맞춘다. */
  function syncColor() {
    const index = [...$('palette').querySelectorAll('input')].findIndex((input) => input.checked);
    if (index !== -1) selectColor(PALETTE[index]);
  }

  function buildPalette() {
    for (const item of PALETTE) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      const swatch = document.createElement('span');

      input.type = 'radio';
      input.name = 'color';
      input.className = 'visually-hidden';
      input.setAttribute('aria-label', item.name);
      input.checked = item.color === color;
      input.addEventListener('change', () => selectColor(item));

      swatch.className = 'swatch';
      swatch.setAttribute('aria-hidden', 'true');
      if (item.color === null) {
        swatch.classList.add('eraser');
        swatch.textContent = item.name;
      } else {
        swatch.style.backgroundColor = item.color;
      }

      label.append(input, swatch);
      $('palette').append(label);
    }
    selectColor(PALETTE[0]);
  }

  /* 편집 */

  /** 바뀐 그림을 기록하고 보관한다. before는 바뀌기 전 배열이다. */
  function commit(before) {
    if (before === pixels) return;
    history.push(before);
    if (history.length > HISTORY_LIMIT) history.shift();
    storeDrawing();
  }

  function undo() {
    if (stroke) return;
    if (history.length === 0) {
      setStatus('되돌릴 작업이 없습니다.');
      return;
    }
    pixels = history.pop();
    storeDrawing();
    render();
    setStatus('되돌렸습니다.');
  }

  function clearAll() {
    if (stroke) return;
    if (isEmpty(pixels)) {
      setStatus('지울 그림이 없습니다.');
      return;
    }
    const before = pixels;
    pixels = createPixels();
    commit(before);
    render();
    setStatus('모두 지웠습니다.');
  }

  function savePng() {
    if (stroke) return;
    if (isEmpty(pixels)) {
      setStatus('그림이 비어 있습니다. 칸을 먼저 칠해 주세요.');
      return;
    }

    const name = fileName(new Date());
    const canvas = document.createElement('canvas');
    canvas.width = SIZE * PNG_SCALE;
    canvas.height = SIZE * PNG_SCALE;
    // drawImage로 늘리면 색이 섞일 수 있어 확대한 픽셀 값을 직접 넣는다.
    canvas.getContext('2d').putImageData(new ImageData(toRgba(pixels, PNG_SCALE), canvas.width), 0, 0);

    canvas.toBlob((blob) => {
      if (!blob) {
        setStatus('PNG를 만들지 못했습니다. 다시 시도해 주세요.');
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = name;
      link.click();
      // 모바일 브라우저가 저장 여부를 묻는 동안 주소가 살아 있어야 한다.
      setTimeout(() => URL.revokeObjectURL(link.href), URL_LIFETIME_MS);
      setStatus(`PNG 저장을 시작했습니다: ${name}`);
    }, 'image/png');
  }

  /* 포인터 입력 */

  /** 포인터 아래의 칸. 판 밖이면 0~15를 벗어난 값이 그대로 나온다. */
  function cellAt(event) {
    const rect = board.getBoundingClientRect();
    const cellSize = rect.width / SIZE;
    return {
      x: Math.floor((event.clientX - rect.left) / cellSize),
      y: Math.floor((event.clientY - rect.top) / cellSize),
    };
  }

  function strokeTo(cell) {
    pixels = drawLine(pixels, stroke.last, cell, stroke.color);
    stroke.last = cell;
    if (cell.x >= 0 && cell.x < SIZE && cell.y >= 0 && cell.y < SIZE) cursor = cell;
    render();
  }

  function endStroke() {
    const { before } = stroke;
    stroke = null;
    commit(before);
  }

  board.addEventListener('pointerdown', (event) => {
    if (stroke || event.button !== 0) return;
    // 판 밖으로 나가도 이어서 받는다.
    board.setPointerCapture(event.pointerId);
    const cell = cellAt(event);
    stroke = { pointerId: event.pointerId, color, last: cell, before: pixels };
    hideCursor();
    setStatus('');
    strokeTo(cell);
  });

  board.addEventListener('pointermove', (event) => {
    if (event.pointerId !== stroke?.pointerId) return;
    // 다른 버튼이 눌려 있으면 왼쪽 버튼을 떼도 pointerup이 오지 않는다.
    if (event.buttons & 1) strokeTo(cellAt(event));
    else endStroke();
  });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    board.addEventListener(type, (event) => {
      if (event.pointerId === stroke?.pointerId) endStroke();
    });
  }

  board.addEventListener('contextmenu', (event) => event.preventDefault());

  /* 키보드 입력 */

  board.addEventListener('focus', () => {
    if (board.matches(':focus-visible')) showCursor();
  });

  board.addEventListener('blur', hideCursor);

  board.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
    const arrow = ARROWS[event.key];
    if (!arrow && event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    // 획 도중에 찍으면 되돌리기 순서가 뒤섞인다.
    if (stroke) return;

    if (arrow) {
      const clamp = (value) => Math.min(Math.max(value, 0), SIZE - 1);
      cursor = { x: clamp(cursor.x + arrow[0]), y: clamp(cursor.y + arrow[1]) };
    } else {
      const before = pixels;
      pixels = drawLine(pixels, cursor, cursor, color);
      commit(before);
      render();
    }
    showCursor();
    announceCursor();
  });

  document.addEventListener('keydown', (event) => {
    // 한글 입력 상태에서는 key가 'z'가 아닐 수 있어 code도 확인한다.
    const isZ = event.key.toLowerCase() === 'z' || event.code === 'KeyZ';
    if (!isZ || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
    event.preventDefault();
    undo();
  });

  $('undo').addEventListener('click', undo);
  $('clear').addEventListener('click', clearAll);
  $('save').addEventListener('click', savePng);

  window.addEventListener('pageshow', syncColor);

  buildPalette();
  render();
})();
