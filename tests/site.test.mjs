import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const catalogue = new URL('../docs/index.html', import.meta.url);
const volume = new URL('juan-001.html', catalogue);

test('the build includes its stylesheet and all locally served scripts', async () => {
  const page = await readFile(volume, 'utf8');
  const assets = [...page.matchAll(/(?:src|href)="([^"]+\.(?:css|js))"/g)];
  assert.ok(assets.length > 0);
  for (const [, href] of assets) {
    assert.ok((await readFile(new URL(href, catalogue))).length > 0);
  }
});

test('the end-of-volume guide opens two sourced articles with working return links', async () => {
  const chapter = await readFile(volume, 'utf8');
  const guide = chapter.match(/<h2 id="guide">专题解读<\/h2>([\s\S]+?)<h2 id="source">/);
  assert.ok(guide);
  const links = [...guide[1].matchAll(/href="(feature-[\w-]+\.html)"/g)];
  assert.equal(new Set(links.map(match => match[1])).size, 2);
  for (const [, href] of links) {
    const page = await readFile(new URL(href, volume), 'utf8');
    const article = page.match(/<article>([\s\S]*?)<\/article>/)[1];
    assert.match(article, /href="https:/);
    const returns = [...article.matchAll(/href="juan-001\.html#([\w-]+)"/g)];
    assert.ok(returns.some(([, id]) => id.startsWith('year-')));
    for (const [, id] of returns) assert.ok(chapter.includes(`id="${id}"`));
  }
});

test('every original paragraph has its own initially collapsed translation', async () => {
  const chapter = await readFile(volume, 'utf8');
  const source = chapter.split('<div lang="zh-Hant">')[1].split('</div>')[0];
  const pair = /<p>[^\n]+?<\/p>\s*<details class="translation">\s*<summary aria-label="本段译文">\s*译\s*<\/summary>\s*<p>[^<]+<\/p>[\s\S]*?<\/details>/g;
  assert.equal([...source.matchAll(pair)].length, 91);
  assert.doesNotMatch(source.replace(pair, ''), /<p>|<details/);
});

test('all 33 edition notes are available beside their reference in the original text', async () => {
  const chapter = await readFile(volume, 'utf8');
  const original = chapter.split('<div lang="zh-Hant">')[1].split('</div>')[0];
  for (let n = 1; n <= 33; n++) {
    assert.ok(original.includes(`aria-controls="note-${n}"`));
    assert.ok(original.includes(`id="note-${n}"`));
  }
  assert.match(original, /據《史記·周本紀》及《六國年表》增補。/);
  assert.doesNotMatch(chapter, /role="doc-endnotes"/);
});

test('each reading page offers both scripts and loads conversion locally', async () => {
  for (const page of ['index.html', 'tongjian.html', 'juan-001.html']) {
    const html = await readFile(new URL(page, catalogue), 'utf8');
    assert.match(html, /<button[^>]+data-script="zh-Hans"[^>]*>简体<\/button>/);
    assert.match(html, /<button[^>]+data-script="zh-Hant"[^>]*>繁體<\/button>/);
    assert.match(html, /src="vendor\/opencc\/full.js"/);
  }
});

test('the catalogue lists volume one once as a complete reading', async () => {
  const index = await readFile(catalogue, 'utf8');
  const article = index.match(/<article>([\s\S]*?)<\/article>/)[1];
  assert.deepEqual(article.match(/href="juan-001\.html[^"]*"/g), ['href="juan-001.html"']);
});

test('all reading pages share a classified menu with an opening and every dated chapter', async () => {
  const chapter = await readFile(volume, 'utf8');
  const menuPages = [catalogue, new URL('tongjian.html', catalogue), volume];
  for (const page of menuPages) {
    const html = await readFile(page, 'utf8');
    const menu = html.match(/<nav aria-label="书目分类">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(menu);
    assert.match(menu, /史部[\s\S]*编年类[\s\S]*资治通鉴[\s\S]*开卷[\s\S]*卷一/);
    const years = [...menu.matchAll(/href="juan-001.html#(year-\d+)"/g)];
    assert.equal(years.length, 31);
    for (const [, id] of years) assert.ok(chapter.includes(`id="${id}"`));
  }
});

test('the volume preserves old reading links', async () => {
  const chapter = await readFile(volume, 'utf8');
  for (const section of ['appointment', 'names', 'succession']) {
    assert.ok(chapter.includes(`id="${section}"`));
  }
});

test('the complete volume includes every dated heading and the closing judgement', async () => {
  const chapter = await readFile(volume, 'utf8');
  assert.equal(chapter.match(/<h4\b/g)?.length, 31);
  assert.match(chapter, /君終，無適子，其國可破也。/);
});

test('the volume cites its source and can return to the catalogue', async () => {
  const chapter = await readFile(volume, 'utf8');
  assert.match(chapter, /href="https:\/\/zh\.wikisource\.org\/[^"]+"/);
  assert.match(chapter, /href="index.html"/);
  assert.match(chapter, /初命晉大夫魏斯、趙籍、韓虔為諸侯/);
});
