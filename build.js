'use strict';

const fs = require('node:fs');
const path = require('node:path');
const site = require('./site.config.js');
const { parseFrontMatter } = require('./lib/front-matter.js');
const { escapeHtml, renderMarkdown } = require('./lib/markdown.js');

const ASSETS_DIR = path.join(__dirname, 'assets');

const templates = Object.fromEntries(['layout', 'list', 'post'].map((name) =>
  [name, fs.readFileSync(path.join(__dirname, 'templates', `${name}.html`), 'utf8')]));

/** {{name}}은 이스케이프한 텍스트로, {{{name}}}은 HTML 그대로 치환한다. */
function render(name, values) {
  return templates[name].replace(/\{\{\{(\w+)\}\}\}|\{\{(\w+)\}\}/g, (_, html, text) => {
    const key = html || text;
    if (values[key] === undefined) throw new Error(`${name}.html: ${key} 값이 없습니다`);
    return html ? values[key] : escapeHtml(values[key]);
  });
}

function readPosts(postsDir) {
  return fs.readdirSync(postsDir)
    .filter((file) => path.extname(file).toLowerCase() === '.md')
    .map((file) => ({
      slug: path.parse(file).name,
      ...parseFrontMatter(fs.readFileSync(path.join(postsDir, file), 'utf8'), file),
    }))
    .filter((post) => !post.draft)
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

/** 태그를 Windows에서도 쓸 수 있는 파일명으로 바꾼다. */
function tagSlug(tag) {
  const slug = tag.normalize('NFC').toLowerCase()
    .replace(/[<>:"/\\|?*#%\s\u0000-\u001f]/g, '-')
    .replace(/\.$/, '-');
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/.test(slug) ? `_${slug}` : slug;
}

function groupByTag(posts) {
  const groups = new Map();
  for (const post of posts) {
    for (const tag of post.tags) {
      const slug = tagSlug(tag);
      const group = groups.get(slug) || { tag, posts: [] };
      if (group.tag !== tag) {
        throw new Error(
          `${post.slug}.md: 태그 "${tag}"와 "${group.tag}"의 파일명(${slug}.html)이 겹칩니다. 하나로 통일해 주세요`
        );
      }
      group.posts.push(post);
      groups.set(slug, group);
    }
  }
  return groups;
}

function displayDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

function renderTags(tags, root) {
  if (!tags.length) return '';
  const items = tags.map((tag) =>
    `<li><a class="tag" href="${root}tags/${encodeURIComponent(tagSlug(tag))}.html">#${escapeHtml(tag)}</a></li>`);
  return `<ul class="tags" aria-label="태그">${items.join('')}</ul>`;
}

function renderListItem(post, root) {
  const href = `${root}posts/${encodeURIComponent(post.slug)}.html`;
  const description = post.description
    ? `\n  <p class="post-description">${escapeHtml(post.description)}</p>` : '';
  return `<li class="post-item">
  <time datetime="${post.date}">${displayDate(post.date)}</time>
  <h2><a class="post-title" href="${href}">${escapeHtml(post.title)}</a></h2>${description}
  ${renderTags(post.tags, root)}
</li>`;
}

function renderPage({ title, description, root, content }) {
  return render('layout', {
    pageTitle: title ? `${title} | ${site.name}` : site.name,
    description: description || site.description,
    siteName: site.name,
    root,
    content,
  });
}

function renderIndex(posts) {
  const search = `<div class="search" hidden>
  <label for="search-input">글 검색</label>
  <input id="search-input" type="search" placeholder="제목, 요약, 태그" autocomplete="off">
  <p class="search-status" role="status"></p>
</div>`;
  return renderPage({
    root: '',
    content: render('list', {
      heading: '전체 글',
      intro: posts.length ? site.description : '아직 글이 없습니다.',
      search: posts.length ? search : '',
      items: posts.map((post) => renderListItem(post, '')).join('\n'),
      footer: posts.length ? '<script src="assets/search.js" defer></script>' : '',
    }),
  });
}

function renderTagPage({ tag, posts }) {
  return renderPage({
    title: `#${tag}`,
    description: `${tag} 태그가 붙은 글 목록`,
    root: '../',
    content: render('list', {
      heading: `#${tag}`,
      intro: `글 ${posts.length}개`,
      search: '',
      items: posts.map((post) => renderListItem(post, '../')).join('\n'),
      footer: '<nav class="page-footer"><a href="../index.html">← 전체 글</a></nav>',
    }),
  });
}

function renderPost(post) {
  return renderPage({
    title: post.title,
    description: post.description,
    root: '../',
    content: render('post', {
      title: post.title,
      date: post.date,
      displayDate: displayDate(post.date),
      tags: renderTags(post.tags, '../'),
      body: renderMarkdown(post.body),
      root: '../',
    }),
  });
}

function build({
  postsDir = path.join(__dirname, 'posts'),
  outDir = path.join(__dirname, 'dist'),
} = {}) {
  // 글에 오류가 있을 때 기존 결과물이 남도록, 모든 페이지를 만든 뒤에 파일을 쓴다.
  const posts = readPosts(postsDir);
  const tags = groupByTag(posts);
  const pages = new Map([['index.html', renderIndex(posts)]]);
  for (const post of posts) pages.set(`posts/${post.slug}.html`, renderPost(post));
  for (const [slug, group] of tags) pages.set(`tags/${slug}.html`, renderTagPage(group));

  fs.rmSync(outDir, { recursive: true, force: true, maxRetries: 3 });
  for (const [file, html] of pages) {
    const target = path.join(outDir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, html);
  }
  fs.cpSync(ASSETS_DIR, path.join(outDir, 'assets'), { recursive: true });
  return { posts: posts.length, tags: tags.size };
}

if (require.main === module) {
  try {
    const result = build();
    console.log(`빌드 완료: 글 ${result.posts}개, 태그 ${result.tags}개 → dist/`);
  } catch (error) {
    console.error(`빌드 실패: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { build };
