'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build } = require('../build.js');

/** 임시 폴더에 글을 만들고 빌드 함수와 결과 읽기 함수를 돌려준다. */
function setup(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'my-blog-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const postsDir = path.join(dir, 'posts');
  const outDir = path.join(dir, 'dist');
  fs.mkdirSync(postsDir);
  const write = (name, fields, body = '본문') =>
    fs.writeFileSync(path.join(postsDir, name), `---\n${fields}\n---\n${body}`);
  for (const [name, fields, body] of files) write(name, fields, body);
  return {
    outDir,
    write,
    run: () => build({ postsDir, outDir }),
    read: (file) => fs.readFileSync(path.join(outDir, file), 'utf8'),
    exists: (file) => fs.existsSync(path.join(outDir, file)),
  };
}

test('날짜 내림차순으로 정렬하고 초안은 제외한다', (t) => {
  const blog = setup(t, [
    ['old.md', 'title: 옛글\ndate: 2025-01-01'],
    ['b.md', 'title: 새글나\ndate: 2026-01-01'],
    ['a.md', 'title: 새글가\ndate: 2026-01-01'],
    ['draft.md', 'title: 초안글\ndate: 2026-02-01\ntags: [비밀]\ndraft: true'],
  ]);
  assert.deepEqual(blog.run(), { posts: 3, tags: 0 });
  const titles = [...blog.read('index.html').matchAll(/class="post-title"[^>]*>([^<]+)/g)];
  assert.deepEqual(titles.map((match) => match[1]), ['새글가', '새글나', '옛글']);
  assert.equal(blog.exists('posts/draft.html'), false);
  assert.equal(blog.exists('tags'), false);
});

test('모든 내부 링크와 에셋이 실제 파일을 가리킨다', (t) => {
  const blog = setup(t, [
    ['한글 글.md', 'title: 하나\ndate: 2026-01-01\ntags: [자바스크립트, C#, CI/CD, con]'],
    ['two.md', 'title: 둘\ndate: 2026-01-02\ntags: [자바스크립트]'],
  ]);
  blog.run();
  const pages = fs.readdirSync(blog.outDir, { recursive: true }).filter((file) => file.endsWith('.html'));
  assert.equal(pages.length, 7);
  for (const page of pages) {
    const html = blog.read(page);
    for (const [, url] of html.matchAll(/(?:href|src)="([^"#][^"]*)"/g)) {
      if (url.startsWith('data:')) continue;
      const target = path.join(path.dirname(page), decodeURIComponent(url));
      assert.ok(blog.exists(target), `${page} → ${url}`);
    }
  }
  const tagPage = blog.read('tags/자바스크립트.html');
  assert.ok(tagPage.includes('하나') && tagPage.includes('둘'));
});

test('글 정보를 이스케이프하고 본문의 {{ }}는 치환하지 않는다', (t) => {
  const blog = setup(t, [
    ['a.md', 'title: <b>"제목"</b>\ndate: 2026-01-01\ndescription: <i>\ntags: [<u>]', '{{siteName}} {{{content}}} $&'],
  ]);
  blog.run();
  const html = blog.read('posts/a.html');
  assert.doesNotMatch(html + blog.read('index.html'), /<(b|i|u)>/);
  assert.ok(html.includes('{{siteName}} {{{content}}} $&amp;'));
});

test('오류가 나면 기존 결과물을 유지한다', (t) => {
  const blog = setup(t, [['a.md', 'title: 하나\ndate: 2026-01-01\ntags: [CSS]']]);
  blog.run();
  blog.write('b.md', 'title: 둘\ndate: 2026-01-02\ntags: [css]');
  assert.throws(blog.run, /\.md: 태그.*겹칩니다/);
  blog.write('b.md', 'title: 둘');
  assert.throws(blog.run, /b\.md: date/);
  assert.ok(blog.exists('posts/a.html'));
});

test('글을 지우고 다시 빌드하면 이전 페이지가 남지 않는다', (t) => {
  const blog = setup(t, [['a.md', 'title: 하나\ndate: 2026-01-01']]);
  blog.run();
  blog.write('a.md', 'title: 하나\ndate: 2026-01-01\ndraft: true');
  blog.run();
  assert.equal(blog.exists('posts/a.html'), false);
  assert.match(blog.read('index.html'), /아직 글이 없습니다/);
});
