'use strict';

const FRONT_MATTER = /^---[ \t]*\n(?:([\s\S]*?)\n)?---[ \t]*(?:\n|$)/;

function unquote(value) {
  // "가"와 "나"처럼 안쪽에 같은 따옴표가 있으면 전체를 감싼 것이 아니므로 그대로 둔다.
  const match = /^"([^"]*)"$|^'([^']*)'$/.exec(value);
  return match ? match[1] ?? match[2] : value;
}

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function parseTags(value) {
  if (value === '') return [];
  if (!value.startsWith('[') || !value.endsWith(']')) {
    throw new Error('tags는 [a, b] 형식이어야 합니다');
  }
  const items = value.slice(1, -1).match(/\s*(?:"[^"]*"|'[^']*')?[^,]*/g);
  const tags = items.map((item) => {
    const text = item.trim();
    const tag = unquote(text);
    if (/^["']/.test(text) && tag === text) throw new Error(`tags의 따옴표가 맞지 않습니다: ${text}`);
    return tag.trim();
  }).filter(Boolean);
  return [...new Set(tags)];
}

function parseDraft(value) {
  if (value === '' || value === 'false') return false;
  if (value === 'true') return true;
  throw new Error('draft는 true 또는 false여야 합니다');
}

/** 글 원본을 { title, date, description, tags, draft, body }로 나눈다. */
function parseFrontMatter(source, fileName) {
  try {
    const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const match = FRONT_MATTER.exec(text);
    if (!match) throw new Error('글 맨 위에 ---로 감싼 글 정보가 없습니다');

    const fields = {};
    for (const line of (match[1] || '').split('\n')) {
      if (line.trim() === '' || line.trim().startsWith('#')) continue;
      const pair = /^([\w-]+):(?:[ \t]+(.*))?$/.exec(line.trimEnd());
      if (!pair) throw new Error(`글 정보를 해석할 수 없습니다: "${line.trim()}"`);
      fields[pair[1]] = (pair[2] || '').trim();
    }

    const title = unquote(fields.title || '').trim();
    const date = unquote(fields.date || '');
    if (!title) throw new Error('title이 없습니다');
    if (!date) throw new Error('date가 없습니다');
    if (!isRealDate(date)) {
      throw new Error(`date는 실제로 있는 YYYY-MM-DD 날짜여야 합니다: "${date}"`);
    }

    return {
      title,
      date,
      description: unquote(fields.description || ''),
      tags: parseTags(fields.tags || ''),
      draft: parseDraft(fields.draft || ''),
      body: text.slice(match[0].length),
    };
  } catch (error) {
    throw new Error(`${fileName}: ${error.message}`);
  }
}

module.exports = { parseFrontMatter };
