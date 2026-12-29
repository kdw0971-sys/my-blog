'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseFrontMatter } = require('../lib/front-matter.js');

const parse = (fields, body = '본문') => parseFrontMatter(`---\n${fields}\n---\n${body}`, 'a.md');

test('글 정보와 본문을 나눈다', () => {
  assert.deepEqual(
    parse('title: "제목: 부제"\ndate: 2026-01-15\ndescription: 요약\ntags: [css, "a, b", css]\ndraft: true'),
    { title: '제목: 부제', date: '2026-01-15', description: '요약', tags: ['css', 'a, b'], draft: true, body: '본문' }
  );
});

test('선택 항목은 기본값을 쓴다', () => {
  const post = parse('title: 제목\ndate: 2026-01-15');
  assert.deepEqual([post.description, post.tags, post.draft], ['', [], false]);
});

test('감싼 따옴표만 벗긴다', () => {
  const post = parse('title: "가"와 "나"\ndate: 2026-01-15\ntags: [it\'s, don\'t, "", \'a, b\' , c]');
  assert.equal(post.title, '"가"와 "나"');
  assert.deepEqual(post.tags, ["it's", "don't", 'a, b', 'c']);
});

test('BOM과 CRLF를 처리한다', () => {
  const post = parseFrontMatter('\uFEFF---\r\ntitle: 제목\r\ndate: 2026-01-15\r\n---\r\n가\r\n나', 'a.md');
  assert.equal(post.title, '제목');
  assert.equal(post.body, '가\n나');
});

test('본문의 구분선은 글 정보로 보지 않는다', () => {
  assert.equal(parse('title: 제목\ndate: 2026-01-15', '가\n\n---\n\n나').body, '가\n\n---\n\n나');
});

test('잘못된 글 정보는 파일명을 포함한 오류를 낸다', () => {
  const cases = [
    ['date: 2026-01-15', /a\.md: title/],
    ['title: 제목', /a\.md: date/],
    ['title: 제목\ndate: 2026-02-30', /a\.md: date.*2026-02-30/],
    ['title: 제목\ndate: 2026-1-5', /a\.md: date/],
    ['title: 제목\ndate: 2026-01-15\ntags: css', /a\.md: tags/],
    ['title: 제목\ndate: 2026-01-15\ntags: ["a"b, c]', /a\.md: tags의 따옴표/],
    ['title: 제목\ndate: 2026-01-15\ntags: ["a", "b]', /a\.md: tags의 따옴표/],
    ['title: 제목\ndate: 2026-01-15\ndraft: yes', /a\.md: draft/],
    ['title: 제목\ndate: 2026-01-15\ntags:\n  - css', /a\.md: 글 정보를 해석/],
  ];
  for (const [fields, message] of cases) assert.throws(() => parse(fields), { message });
  assert.throws(() => parseFrontMatter('본문만 있음', 'a.md'), /a\.md/);
});
