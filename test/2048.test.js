'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../apps/2048/game.js');

const { createGame, move, continueGame, canMove } = globalThis.Game2048;

/** 4×4 숫자판으로 게임 상태를 만든다. 0은 빈칸이다. */
function stateOf(rows, extra = {}) {
  const tiles = rows.flatMap((values, row) => values.map((value, col) => ({ value, row, col })))
    .filter((tile) => tile.value)
    .map((tile, index) => ({ id: index + 1, ...tile }));
  return { tiles, nextId: tiles.length + 1, score: 0, status: 'playing', keepPlaying: false, ...extra };
}

const EMPTY = [0, 0, 0, 0];
const FULL = [[2, 4, 8, 16], [32, 64, 128, 256], [2, 4, 8, 16], [32, 64, 128, 256]];

/** 새로 놓인 타일을 뺀 한 줄을 돌려준다. */
function lineAfter(result, before, pick) {
  const line = [...EMPTY];
  for (const tile of result.state.tiles) {
    if (tile.id < before.nextId && pick(tile)[0] === 0) line[pick(tile)[1]] = tile.value;
  }
  return line;
}

test('2048: 한 줄 이동과 점수', () => {
  const cases = [
    [[2, 2, 2, 2], false, [4, 4, 0, 0], 8],
    [[2, 2, 4, 0], false, [4, 4, 0, 0], 4],
    [[4, 2, 2, 0], false, [4, 4, 0, 0], 4],
    [[2, 2, 2, 0], false, [4, 2, 0, 0], 4],
    [[2, 2, 2, 0], true, [0, 0, 2, 4], 4],
    [[2, 0, 0, 2], false, [4, 0, 0, 0], 4],
  ];
  for (const [line, towardEnd, expected, gained] of cases) {
    const horizontal = stateOf([line, EMPTY, EMPTY, EMPTY]);
    const across = move(horizontal, towardEnd ? 'right' : 'left', () => 0);
    assert.deepEqual(lineAfter(across, horizontal, (tile) => [tile.row, tile.col]), expected);

    const vertical = stateOf(line.map((value) => [value, 0, 0, 0]));
    const along = move(vertical, towardEnd ? 'down' : 'up', () => 0);
    assert.deepEqual(lineAfter(along, vertical, (tile) => [tile.col, tile.row]), expected);

    for (const result of [across, along]) {
      assert.equal(result.gained, gained);
      assert.equal(result.state.score, gained);
    }
  }
});

test('2048: 움직였을 때만 새 타일을 하나 놓고 원래 상태는 바꾸지 않는다', () => {
  const still = stateOf([[2, 4, 2, 4], EMPTY, EMPTY, EMPTY]);
  assert.deepEqual(move(still, 'left'), { state: still, moved: false, gained: 0, merged: [] });

  const before = stateOf([[0, 2, 0, 0], EMPTY, EMPTY, EMPTY]);
  const copy = structuredClone(before);
  assert.equal(move(before, 'left').state.tiles.length, 2);
  assert.deepEqual(before, copy);
});

test('2048: 새 타일은 0.9 미만이면 2, 이상이면 4다', () => {
  const values = (number) => createGame(() => number).tiles.map((tile) => tile.value);
  assert.deepEqual(values(0.8999), [2, 2]);
  assert.deepEqual(values(0.9), [4, 4]);
});

test('2048: 승리하면 멈추고 이어하기 뒤에는 다시 승리하지 않는다', () => {
  const rows = [[1024, 1024, 0, 0], EMPTY, EMPTY, EMPTY];
  const won = move(stateOf(rows), 'left').state;
  assert.equal(won.status, 'won');
  assert.equal(move(won, 'right').moved, false);
  assert.equal(continueGame(won).status, 'playing');
  assert.equal(move(stateOf(rows, { keepPlaying: true }), 'left').state.status, 'playing');
});

test('2048: 빈칸도 합칠 타일도 없으면 끝난다', () => {
  assert.equal(canMove(stateOf(FULL).tiles), false);
  assert.equal(canMove(stateOf([[2, 2, 8, 16], ...FULL.slice(1)]).tiles), true);
  assert.equal(continueGame(stateOf(FULL, { status: 'won' })).status, 'over');

  const last = stateOf([[0, 4, 8, 16], [32, 64, 128, 256], [2, 4, 8, 16], [32, 64, 128, 256]]);
  // 왼쪽으로 밀면 오른쪽 끝에 2가 놓여 더 움직일 수 없다.
  assert.equal(move(last, 'left', () => 0).state.status, 'over');
});
