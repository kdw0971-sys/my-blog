'use strict';

// 그림 데이터만 다룬다. 그림은 길이 256인 배열이고 칸마다 '#rrggbb' 또는 null(투명)을 담는다.
(() => {
  const SIZE = 16;

  function createPixels() {
    return Array(SIZE * SIZE).fill(null);
  }

  /** from부터 to까지 이어 칠한 새 배열을 돌려준다. 바뀐 칸이 없으면 받은 배열을 그대로 돌려준다. */
  function drawLine(pixels, from, to, color) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    const next = [...pixels];
    let changed = false;

    for (let i = 0; i <= steps; i += 1) {
      const x = Math.round(from.x + dx * i / (steps || 1));
      const y = Math.round(from.y + dy * i / (steps || 1));
      if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) continue;

      const index = y * SIZE + x;
      if (next[index] === color) continue;
      next[index] = color;
      changed = true;
    }
    return changed ? next : pixels;
  }

  function isEmpty(pixels) {
    return pixels.every((color) => color === null);
  }

  /** 한 칸을 scale×scale 픽셀로 확대한 RGBA 값을 만든다. 투명한 칸은 모두 0이다. */
  function toRgba(pixels, scale) {
    const width = SIZE * scale;
    const data = new Uint8ClampedArray(width * width * 4);

    for (let y = 0; y < width; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const color = pixels[Math.floor(y / scale) * SIZE + Math.floor(x / scale)];
        if (color === null) continue;
        const rgb = parseInt(color.slice(1), 16);
        const offset = (y * width + x) * 4;
        data[offset] = rgb >> 16;
        data[offset + 1] = (rgb >> 8) & 255;
        data[offset + 2] = rgb & 255;
        data[offset + 3] = 255;
      }
    }
    return data;
  }

  /** 보관한 JSON을 그림 배열로 바꾼다. 올바른 그림이 아니면 null을 돌려준다. */
  function parsePixels(text) {
    let value;
    try {
      value = JSON.parse(text);
    } catch {
      return null;
    }
    const isColor = (color) => color === null || (typeof color === 'string' && /^#[0-9a-f]{6}$/.test(color));
    return Array.isArray(value) && value.length === SIZE * SIZE && value.every(isColor) ? value : null;
  }

  /** 기기의 현지 시각으로 pixel-art-YYYYMMDD-HHMMSS.png를 만든다. */
  function fileName(date) {
    const pad = (number) => String(number).padStart(2, '0');
    const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
    const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
    return `pixel-art-${day}-${time}.png`;
  }

  globalThis.PixelArt = { SIZE, createPixels, drawLine, isEmpty, toRgba, parsePixels, fileName };
})();
