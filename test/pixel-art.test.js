'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../apps/pixel-art/pixels.js');

const { SIZE, createPixels, drawLine, isEmpty, toRgba, parsePixels, fileName } = globalThis.PixelArt;
const RED = '#d9343a';

const painted = (pixels) => pixels.flatMap((color, index) => (color ? [[index % SIZE, Math.floor(index / SIZE)]] : []));

test('픽셀 아트: 떨어진 두 칸을 끊기지 않게 잇는다', () => {
  const cells = painted(drawLine(createPixels(), { x: 1, y: 1 }, { x: 14, y: 9 }, RED));
  assert.equal(cells.length, 14);
  assert.deepEqual([cells[0], cells.at(-1)], [[1, 1], [14, 9]]);
  const byX = [...cells].sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < byX.length; i += 1) {
    assert.equal(byX[i][0] - byX[i - 1][0], 1);
    assert.ok(Math.abs(byX[i][1] - byX[i - 1][1]) <= 1);
  }
});

test('픽셀 아트: 판 밖은 칠하지 않는다', () => {
  assert.deepEqual(painted(drawLine(createPixels(), { x: -2, y: 0 }, { x: 1, y: 0 }, RED)), [[0, 0], [1, 0]]);
});

test('픽셀 아트: 원래 배열을 두고 바뀐 칸이 없으면 같은 배열을 돌려준다', () => {
  const empty = Object.freeze(createPixels());
  const cell = { x: 3, y: 2 };
  const drawn = drawLine(empty, cell, cell, RED);
  assert.ok(isEmpty(empty) && !isEmpty(drawn));
  assert.equal(drawLine(drawn, cell, cell, RED), drawn);
  assert.ok(isEmpty(drawLine(drawn, cell, cell, null)));
});

test('픽셀 아트: 확대한 RGBA에서 빈 칸은 투명하다', () => {
  const cell = { x: 1, y: 0 };
  const data = toRgba(drawLine(createPixels(), cell, cell, RED), 2);
  const at = (x, y) => [...data.slice((y * 32 + x) * 4, (y * 32 + x) * 4 + 4)];
  assert.equal(data.length, 32 * 32 * 4);
  for (const [x, y] of [[2, 0], [3, 1]]) assert.deepEqual(at(x, y), [0xd9, 0x34, 0x3a, 255]);
  for (const [x, y] of [[1, 0], [4, 0], [2, 2]]) assert.deepEqual(at(x, y), [0, 0, 0, 0]);
});

test('픽셀 아트: 보관한 그림이 올바를 때만 읽는다', () => {
  const pixels = drawLine(createPixels(), { x: 0, y: 0 }, { x: 3, y: 3 }, RED);
  assert.deepEqual(parsePixels(JSON.stringify(pixels)), pixels);
  for (const text of [null, '', '{', '{}', '[]', JSON.stringify([...pixels, null]), JSON.stringify(pixels.with(0, 'red'))]) {
    assert.equal(parsePixels(text), null);
  }
});

test('픽셀 아트: 파일 이름의 날짜와 시각을 두 자리로 채운다', () => {
  assert.equal(fileName(new Date(2026, 0, 2, 3, 4, 5)), 'pixel-art-20260102-030405.png');
});
