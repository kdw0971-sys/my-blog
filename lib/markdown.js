'use strict';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

// ---------------------------------------------------------------- 인라인 문법

const SAFE_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);

function isSafeUrl(url) {
  // 브라우저는 주소 안의 제어 문자와 공백을 무시하므로 지운 뒤 검사한다.
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url.replace(/[\u0000-\u0020]/g, ''));
  return !scheme || SAFE_SCHEMES.has(scheme[1].toLowerCase());
}

const ESCAPE_OR_CODE = /\\([!-/:-@[-`{-~])|(?<!`)(`+)(?!`)([\s\S]*?[^`])\2(?!`)/g;
const TARGET = String.raw`\(\s*(<[^<>\n]*>|[^\s()]*(?:\([^\s()]*\)[^\s()]*)*)(?:\s+"([^"]*)")?\s*\)`;
const IMAGE = new RegExp(String.raw`!\[([^\[\]]*)\]${TARGET}`, 'g');
const LINK = new RegExp(String.raw`\[([^\[\]]*)\]${TARGET}`, 'g');

const EMPHASIS = [
  [/\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)/g, 'strong'],
  [/(?<![\p{L}\p{N}_])__(?=\S)([\s\S]*?\S)__(?![\p{L}\p{N}_])/gu, 'strong'],
  [/~~(?=\S)([\s\S]*?\S)~~/g, 'del'],
  [/\*([^\s*]|[^\s*][^*]*[^\s*])\*/g, 'em'],
  [/(?<![\p{L}\p{N}_])_([^\s_]|[^\s_][^_]*[^\s_])_(?![\p{L}\p{N}_])/gu, 'em'],
];

function renderInline(source) {
  // 변환이 끝난 조각은 자리표시자(\0번호\0)로 바꿔 두어 이후 규칙이 다시 건드리지 않게 한다.
  const held = [];
  const hold = (html, plain) => `\0${held.push({ html, plain }) - 1}\0`;
  const restore = (text, key) =>
    text.replace(/\0(\d+)\0/g, (_, index) => restore(held[index][key], key));

  const attribute = (text) => escapeHtml(restore(text, 'plain'));
  const cleanUrl = (url) => restore(url.replace(/^<(.*)>$/, '$1'), 'plain');
  const titleAttribute = (title) => (title ? ` title="${attribute(title)}"` : '');

  const emphasize = (text) => {
    for (const [pattern, tag] of EMPHASIS) {
      text = text.replace(pattern, (_, inner) =>
        hold(`<${tag}>${emphasize(inner)}</${tag}>`, inner));
    }
    return text;
  };

  let text = source.replace(ESCAPE_OR_CODE, (_, escaped, ticks, code) => {
    if (escaped) return hold(escapeHtml(escaped), escaped);
    let content = code.replace(/\n/g, ' ');
    if (/^ .*[^ ].* $/.test(content)) content = content.slice(1, -1);
    return hold(`<code>${escapeHtml(content)}</code>`, content);
  });

  text = text.replace(IMAGE, (_, alt, url, title) => {
    const src = cleanUrl(url);
    if (!isSafeUrl(src)) return alt;
    return hold(
      `<img src="${escapeHtml(src)}" alt="${attribute(alt)}"${titleAttribute(title)} loading="lazy">`,
      alt
    );
  });

  text = text.replace(LINK, (_, label, url, title) => {
    const href = cleanUrl(url);
    if (!isSafeUrl(href)) return label;
    const content = emphasize(escapeHtml(label));
    return hold(`<a href="${escapeHtml(href)}"${titleAttribute(title)}>${content}</a>`, label);
  });

  text = emphasize(escapeHtml(text)).replace(/(?: {2,}|\\)\n/g, '<br>\n');
  return restore(text, 'html');
}

// ------------------------------------------------------------------ 블록 문법

const BLANK = /^\s*$/;
const FENCE = /^( {0,3})(`{3,}|~{3,})[ \t]*([^`]*)$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}> ?/;
const LIST_ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])(?:([ \t]+)(.*))?$/;
const TABLE_DIVIDER = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

function indentWidth(line) {
  let width = 0;
  for (const char of line) {
    if (char === ' ') width += 1;
    else if (char === '\t') width += 4;
    else break;
  }
  return width;
}

function dedent(line, width) {
  let index = 0;
  let removed = 0;
  while (removed < width && (line[index] === ' ' || line[index] === '\t')) {
    removed += line[index] === '\t' ? 4 : 1;
    index += 1;
  }
  return line.slice(index);
}

function splitRow(line) {
  const row = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return row.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

function isTableStart(lines, index) {
  const divider = lines[index + 1];
  return lines[index].includes('|') && divider !== undefined &&
    TABLE_DIVIDER.test(divider) &&
    splitRow(lines[index]).length === splitRow(divider).length;
}

/** 문단 중간에서 새 블록을 시작할 수 있는 줄인지 확인한다. */
function interruptsParagraph(lines, index) {
  const line = lines[index];
  if (FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line)) return true;
  // "2026. 1월"처럼 숫자로 시작하는 줄이 목록이 되지 않도록 번호 목록은 1만 허용한다.
  const item = LIST_ITEM.exec(line);
  if (item && item[4] && (!/\d/.test(item[2]) || parseInt(item[2], 10) === 1)) return true;
  return isTableStart(lines, index);
}

function parseFence(lines, start) {
  const [, indent, marker, info] = FENCE.exec(lines[start]);
  const closing = new RegExp(`^ {0,3}${marker[0]}{${marker.length},}[ \\t]*$`);
  const content = [];
  let index = start + 1;
  while (index < lines.length && !closing.test(lines[index])) {
    content.push(dedent(lines[index], indent.length));
    index += 1;
  }
  const language = info.trim().split(/\s+/)[0];
  const attribute = language ? ` class="language-${escapeHtml(language)}"` : '';
  const code = content.map((line) => `${escapeHtml(line)}\n`).join('');
  return { html: `<pre tabindex="0"><code${attribute}>${code}</code></pre>`, next: index + 1 };
}

function parseQuote(lines, start) {
  const content = [];
  let index = start;
  while (index < lines.length && QUOTE.test(lines[index])) {
    content.push(lines[index].replace(QUOTE, ''));
    index += 1;
  }
  return { html: `<blockquote>\n${renderBlocks(content)}\n</blockquote>`, next: index };
}

function parseTable(lines, start) {
  const header = splitRow(lines[start]);
  const alignments = splitRow(lines[start + 1]).map((cell) => {
    if (/^:.*:$/.test(cell)) return 'center';
    if (cell.endsWith(':')) return 'right';
    return cell.startsWith(':') ? 'left' : '';
  });
  const renderRow = (cells, tag) => {
    const columns = header.map((_, column) => {
      const align = alignments[column] ? ` style="text-align: ${alignments[column]}"` : '';
      return `<${tag}${align}>${renderInline(cells[column] || '')}</${tag}>`;
    });
    return `<tr>${columns.join('')}</tr>`;
  };

  const rows = [];
  let index = start + 2;
  while (index < lines.length && !BLANK.test(lines[index]) && !interruptsParagraph(lines, index)) {
    rows.push(renderRow(splitRow(lines[index]), 'td'));
    index += 1;
  }
  const body = rows.length ? `\n<tbody>\n${rows.join('\n')}\n</tbody>` : '';
  return {
    html: `<div class="table-wrap" tabindex="0" role="region" aria-label="표"><table>\n<thead>\n${renderRow(header, 'th')}\n</thead>${body}\n</table></div>`,
    next: index,
  };
}

function parseList(lines, start) {
  const markerType = (marker) => marker[marker.length - 1];
  const first = LIST_ITEM.exec(lines[start]);
  const type = markerType(first[2]);
  const items = [];
  let index = start;
  let loose = false;

  while (index < lines.length) {
    const match = LIST_ITEM.exec(lines[index]);
    if (!match || markerType(match[2]) !== type || RULE.test(lines[index])) break;

    const [, indent, marker, gap = ' ', content = ''] = match;
    const gapWidth = indentWidth(gap) > 4 ? 1 : indentWidth(gap);
    const contentWidth = indent.length + marker.length + gapWidth;
    const nestedWidth = indent.length + 2;
    const itemLines = [content];
    let sawBlank = false;
    index += 1;

    while (index < lines.length) {
      const line = lines[index];
      if (BLANK.test(line)) {
        sawBlank = true;
        itemLines.push('');
      } else if (indentWidth(line) >= nestedWidth) {
        sawBlank = false;
        itemLines.push(dedent(line, contentWidth));
      } else if (!sawBlank && !LIST_ITEM.test(line) && !interruptsParagraph(lines, index)) {
        itemLines.push(line);
      } else {
        break;
      }
      index += 1;
    }

    const next = index < lines.length ? LIST_ITEM.exec(lines[index]) : null;
    if (sawBlank && next && markerType(next[2]) === type) loose = true;

    const blocks = parseBlocks(itemLines);
    if (blocks.filter((block) => block.paragraph !== undefined).length > 1) loose = true;
    items.push(blocks);
  }

  const renderItem = (blocks) => blocks
    .map((block) => (!loose && block.paragraph !== undefined ? block.paragraph : block.html))
    .join('\n');
  const ordered = /\d/.test(first[2]);
  const number = parseInt(first[2], 10);
  const tag = ordered ? 'ol' : 'ul';
  const startAttribute = ordered && number !== 1 ? ` start="${number}"` : '';
  const body = items.map((blocks) => `<li>${renderItem(blocks)}</li>`).join('\n');
  return { html: `<${tag}${startAttribute}>\n${body}\n</${tag}>`, next: index };
}

function parseParagraph(lines, start) {
  const content = [lines[start]];
  let index = start + 1;
  while (index < lines.length && !BLANK.test(lines[index]) && !interruptsParagraph(lines, index)) {
    content.push(lines[index]);
    index += 1;
  }
  const paragraph = renderInline(content.map((line) => line.trimStart()).join('\n').trimEnd());
  return { html: `<p>${paragraph}</p>`, paragraph, next: index };
}

function parseHeading(lines, start) {
  const [, marks, text = ''] = HEADING.exec(lines[start]);
  const content = text.trim().replace(/(?:^|[ \t]+)#+$/, '');
  const tag = `h${marks.length}`;
  return { html: `<${tag}>${renderInline(content)}</${tag}>`, next: start + 1 };
}

function parseBlocks(lines) {
  const blocks = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (BLANK.test(line)) {
      index += 1;
      continue;
    }
    let block;
    if (FENCE.test(line)) block = parseFence(lines, index);
    else if (HEADING.test(line)) block = parseHeading(lines, index);
    else if (RULE.test(line)) block = { html: '<hr>', next: index + 1 };
    else if (QUOTE.test(line)) block = parseQuote(lines, index);
    else if (LIST_ITEM.test(line)) block = parseList(lines, index);
    else if (isTableStart(lines, index)) block = parseTable(lines, index);
    else block = parseParagraph(lines, index);
    blocks.push(block);
    index = block.next;
  }
  return blocks;
}

function renderBlocks(lines) {
  return parseBlocks(lines).map((block) => block.html).join('\n');
}

function renderMarkdown(source) {
  const text = source.replace(/^\uFEFF/, '').replace(/\0/g, '').replace(/\r\n?/g, '\n');
  return renderBlocks(text.split('\n'));
}

module.exports = { escapeHtml, renderMarkdown };
