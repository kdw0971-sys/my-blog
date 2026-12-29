'use strict';

// 게임 규칙만 담는다. 상태를 고치지 않고 항상 새 객체로 돌려준다.
(() => {
  const SIZE = 4;
  const WIN_VALUE = 2048;

  /** 빈칸 하나를 무작위로 골라 새 타일을 놓은 상태를 돌려준다. */
  function addRandomTile(state, random) {
    const empty = [];
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        if (!state.tiles.some((tile) => tile.row === row && tile.col === col)) empty.push({ row, col });
      }
    }
    const cell = empty[Math.floor(random() * empty.length)];
    const value = random() < 0.9 ? 2 : 4;
    return {
      ...state,
      tiles: [...state.tiles, { id: state.nextId, value, ...cell }],
      nextId: state.nextId + 1,
    };
  }

  function createGame(random = Math.random) {
    const empty = { tiles: [], nextId: 1, score: 0, status: 'playing', keepPlaying: false };
    return addRandomTile(addRandomTile(empty, random), random);
  }

  function canMove(tiles) {
    if (tiles.length < SIZE * SIZE) return true;
    return tiles.some((a) => tiles.some((b) => (
      a.value === b.value && Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1
    )));
  }

  function move(state, direction, random = Math.random) {
    const unchanged = { state, moved: false, gained: 0, merged: [] };
    if (state.status !== 'playing') return unchanged;

    const axis = direction === 'up' || direction === 'down' ? 'row' : 'col';
    const lineAxis = axis === 'row' ? 'col' : 'row';
    const towardEnd = direction === 'down' || direction === 'right';

    const tiles = [];
    const merged = [];
    let gained = 0;
    let moved = false;

    for (let line = 0; line < SIZE; line += 1) {
      const lineTiles = state.tiles
        .filter((tile) => tile[lineAxis] === line)
        .sort((a, b) => (towardEnd ? b[axis] - a[axis] : a[axis] - b[axis]));

      let placed = 0;
      let mergeTarget = null; // 이번 입력에서 아직 합쳐지지 않은 바로 앞 타일
      for (const tile of lineTiles) {
        if (mergeTarget && mergeTarget.value === tile.value) {
          mergeTarget.value *= 2;
          gained += mergeTarget.value;
          merged.push({ id: mergeTarget.id, removedId: tile.id });
          mergeTarget = null;
          moved = true;
          continue;
        }
        const position = towardEnd ? SIZE - 1 - placed : placed;
        if (position !== tile[axis]) moved = true;
        mergeTarget = { ...tile, [axis]: position };
        tiles.push(mergeTarget);
        placed += 1;
      }
    }

    if (!moved) return unchanged;

    const next = addRandomTile({ ...state, tiles, score: state.score + gained }, random);
    const reachedWin = merged.some(({ id }) => tiles.find((tile) => tile.id === id).value === WIN_VALUE);
    if (reachedWin && !state.keepPlaying) next.status = 'won';
    else if (!canMove(next.tiles)) next.status = 'over';

    return { state: next, moved, gained, merged };
  }

  function continueGame(state) {
    return { ...state, keepPlaying: true, status: canMove(state.tiles) ? 'playing' : 'over' };
  }

  globalThis.Game2048 = { createGame, move, continueGame, canMove };
})();
