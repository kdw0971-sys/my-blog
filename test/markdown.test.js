'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { renderMarkdown } = require('../lib/markdown.js');

/** [마크다운, 기대하는 HTML] 목록을 검사한다. 줄바꿈은 비교하지 않는다. */
function check(name, cases) {
  test(name, () => {
    for (const [source, expected] of cases) {
      assert.equal(renderMarkdown(source).replace(/\n/g, ''), expected, source);
    }
  });
}

check('제목', [
  ['## 제목', '<h2>제목</h2>'],
  ['### 제목 ###', '<h3>제목</h3>'],
  ['## C#', '<h2>C#</h2>'],
  ['#태그', '<p>#태그</p>'],
]);

check('강조', [
  ['**굵게**는 *기울임*과 ~~취소~~', '<p><strong>굵게</strong>는 <em>기울임</em>과 <del>취소</del></p>'],
  ['***둘 다***', '<p><strong><em>둘 다</em></strong></p>'],
  ['**가 *나***', '<p><strong>가 <em>나</em></strong></p>'],
  ['*가 **나** 다*', '<p><em>가 <strong>나</strong> 다</em></p>'],
  ['**가 *나** 다*', '<p><strong>가 *나</strong> 다*</p>'],
  ['__굵게__ _기울임_ snake_case_name', '<p><strong>굵게</strong> <em>기울임</em> snake_case_name</p>'],
  ['2 * 3 * 4', '<p>2 * 3 * 4</p>'],
  ['\\*그대로\\*', '<p>*그대로*</p>'],
]);

check('인라인 코드', [
  ['`**a** <b>`', '<p><code>**a** &lt;b&gt;</code></p>'],
  ['`` a`b ``', '<p><code>a`b</code></p>'],
  ['`[a](b)`', '<p><code>[a](b)</code></p>'],
  ['**`a`**', '<p><strong><code>a</code></strong></p>'],
]);

check('링크와 이미지', [
  ['[**글**](a.html "설명")', '<p><a href="a.html" title="설명"><strong>글</strong></a></p>'],
  ['[위키](https://ko.wikipedia.org/wiki/A_(B)_c_)', '<p><a href="https://ko.wikipedia.org/wiki/A_(B)_c_">위키</a></p>'],
  ['![그림 `x`](../a.png)', '<p><img src="../a.png" alt="그림 x" loading="lazy"></p>'],
  ['[![a](b.png)](c)', '<p><a href="c"><img src="b.png" alt="a" loading="lazy"></a></p>'],
  ['[a](?x=1&y=2)', '<p><a href="?x=1&amp;y=2">a</a></p>'],
]);

check('HTML과 위험한 주소를 막는다', [
  ['<script>alert(1)</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
  ['[a](javascript:alert(1))', '<p>a</p>'],
  ['[a](JaVaScRiPt:x)', '<p>a</p>'],
  ['[a](javascript\\:x)', '<p>a</p>'],
  ['[a](<java\tscript:x>)', '<p>a</p>'],
  ['![a](data:text/html,x)', '<p>a</p>'],
  ['[a](b"onclick="x)', '<p><a href="b&quot;onclick=&quot;x">a</a></p>'],
]);

check('문단과 줄바꿈', [
  ['가\n나\n\n다', '<p>가나</p><p>다</p>'],
  ['가  \n나', '<p>가<br>나</p>'],
  ['가\\\n나', '<p>가<br>나</p>'],
  ['가\n2026. 1월', '<p>가2026. 1월</p>'],
  ['가\r\n\r\n나', '<p>가</p><p>나</p>'],
  ['', ''],
]);

check('목록', [
  ['- 가\n- 나', '<ul><li>가</li><li>나</li></ul>'],
  ['3. 가\n4. 나', '<ol start="3"><li>가</li><li>나</li></ol>'],
  ['- 가\n  - 나\n    - 다\n- 라', '<ul><li>가<ul><li>나<ul><li>다</li></ul></li></ul></li><li>라</li></ul>'],
  ['1. 가\n   - 나\n2. 다', '<ol><li>가<ul><li>나</li></ul></li><li>다</li></ol>'],
  ['- 가\n\t- 나', '<ul><li>가<ul><li>나</li></ul></li></ul>'],
  ['- 가\n\n- 나', '<ul><li><p>가</p></li><li><p>나</p></li></ul>'],
  ['- 가\n\n문단', '<ul><li>가</li></ul><p>문단</p>'],
  ['- 가\n  이어서', '<ul><li>가이어서</li></ul>'],
  ['문단\n- 가', '<p>문단</p><ul><li>가</li></ul>'],
]);

test('목록 안의 코드 블록은 들여쓰기를 유지한다', () => {
  assert.match(renderMarkdown('- 가\n\n  ```\n  a\n    b\n  ```'), /<code>a\n {2}b\n<\/code>/);
});

test('코드 블록 안의 문법은 변환하지 않는다', () => {
  assert.equal(
    renderMarkdown('```js\n# a\n\n**b** <c>\n```\n끝'),
    '<pre tabindex="0"><code class="language-js"># a\n\n**b** &lt;c&gt;\n</code></pre>\n<p>끝</p>'
  );
  assert.match(renderMarkdown('````\n```\n````'), /<code>```\n<\/code>/);
});

check('인용문과 구분선', [
  ['> 가\n>\n> - 나', '<blockquote><p>가</p><ul><li>나</li></ul></blockquote>'],
  ['가\n\n---\n\n***', '<p>가</p><hr><hr>'],
]);

test('표', () => {
  const html = renderMarkdown('| 가 | 나 |\n| :-- | --: |\n| `a\\|b` | **2** |\n| 3 |\n\n끝');
  assert.match(html, /^<div class="table-wrap" tabindex="0" role="region" aria-label="표"><table>/);
  assert.match(html, /<th style="text-align: left">가<\/th><th style="text-align: right">나<\/th>/);
  assert.match(html, /<code>a\|b<\/code><\/td><td style="text-align: right"><strong>2<\/strong>/);
  assert.match(html, /<td style="text-align: left">3<\/td><td style="text-align: right"><\/td>/);
  assert.match(html, /<p>끝<\/p>$/);
});
