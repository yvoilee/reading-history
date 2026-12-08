import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const catalogue = new URL('../docs/index.html', import.meta.url);
const volume = new URL('juan-001.html', catalogue);
const volumes = JSON.parse(await readFile(new URL('../books/catalogue.json', import.meta.url), 'utf8'))
  .flatMap(section => section.books.flatMap(book => book.volumes.map(entry => entry.file)));
const page = name => readFile(new URL(`${name}.html`, catalogue), 'utf8');
const originalText = chapter => chapter.split('<div lang="zh-Hant">')[1].split('</div>')[0];
const translation = /<p>[^\n]+?<\/p>\s*<details class="translation">\s*<summary aria-label="本段译文">\s*译\s*<\/summary>\s*<p>[^<]+<\/p>[\s\S]*?<\/details>/g;

test('the build includes its stylesheet and all locally served scripts', async () => {
  const html = await page('juan-001');
  const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js))"/g)];
  assert.ok(assets.length > 0);
  for (const [, href] of assets) {
    assert.ok((await readFile(new URL(href, catalogue))).length > 0);
  }
});

test('the end-of-volume guide lists each sourced article once, with working return links', async () => {
  const chapter = await page('juan-001');
  const guide = chapter.match(/<h2 id="guide">专题解读<\/h2>([\s\S]+?)<h2 id="source">/);
  assert.ok(guide);
  const links = [...guide[1].matchAll(/href="(feature-[\w-]+\.html)"/g)];
  assert.ok(links.length > 1);
  assert.equal(new Set(links.map(match => match[1])).size, links.length);
  for (const [, href] of links) {
    const article = (await page(href.replace('.html', ''))).match(/<article>([\s\S]*?)<\/article>/)[1];
    assert.match(article, /href="https:/);
    const returns = [...article.matchAll(/href="juan-001\.html#([\w-]+)"/g)];
    assert.ok(returns.some(([, id]) => id.startsWith('year-')));
    for (const [, id] of returns) assert.ok(chapter.includes(`id="${id}"`));
  }
});

test('every original paragraph has its own initially collapsed translation', async () => {
  const source = originalText(await page('juan-001'));
  assert.equal([...source.matchAll(translation)].length, 91);
  assert.doesNotMatch(source.replace(translation, ''), /<p>|<details/);
});

test('all 33 edition notes are available beside their reference in the original text', async () => {
  const chapter = await page('juan-001');
  const original = originalText(chapter);
  for (let n = 1; n <= 33; n++) {
    assert.ok(original.includes(`aria-controls="note-${n}"`));
    assert.ok(original.includes(`id="note-${n}"`));
  }
  assert.match(original, /據《史記·周本紀》及《六國年表》增補。/);
  assert.doesNotMatch(chapter, /role="doc-endnotes"/);
});

test('each reading page offers both scripts and loads conversion locally', async () => {
  for (const name of ['index', 'tongjian', ...volumes]) {
    const html = await page(name);
    assert.match(html, /<button[^>]+data-script="zh-Hans"[^>]*>简体<\/button>/);
    assert.match(html, /<button[^>]+data-script="zh-Hant"[^>]*>繁體<\/button>/);
    assert.match(html, /src="vendor\/opencc\/full.js"/);
  }
});

test('the catalogue lists volume one once as a complete reading', async () => {
  const article = (await page('index')).match(/<article>([\s\S]*?)<\/article>/)[1];
  assert.deepEqual(article.match(/href="juan-001\.html[^"]*"/g), ['href="juan-001.html"']);
});

test('all reading pages share a classified menu with an opening and every dated chapter', async () => {
  const chapter = await page('juan-001');
  for (const name of ['index', 'tongjian', 'juan-001']) {
    const menu = (await page(name)).match(/<nav aria-label="书目分类">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(menu);
    assert.match(menu, /史部[\s\S]*编年类[\s\S]*资治通鉴[\s\S]*开卷[\s\S]*卷一/);
    const years = [...menu.matchAll(/href="juan-001.html#(year-\d+)"/g)];
    assert.equal(years.length, 31);
    for (const [, id] of years) assert.ok(chapter.includes(`id="${id}"`));
  }
});

test('the volume preserves old reading links', async () => {
  const chapter = await page('juan-001');
  for (const section of ['appointment', 'names', 'succession']) {
    assert.ok(chapter.includes(`id="${section}"`));
  }
});

test('the complete volume includes every dated heading and the closing judgement', async () => {
  const chapter = await page('juan-001');
  assert.equal(chapter.match(/<h4\b/g)?.length, 31);
  assert.match(chapter, /君終，無適子，其國可破也。/);
});

test('the volume cites its source and can return to the catalogue', async () => {
  const chapter = await page('juan-001');
  assert.match(chapter, /href="https:\/\/zh\.wikisource\.org\/[^"]+"/);
  assert.match(chapter, /href="index.html"/);
  assert.match(chapter, /初命晉大夫魏斯、趙籍、韓虔為諸侯/);
});

test('every catalogued volume is published once, with its original text, guide and source note', async () => {
  const article = (await page('index')).match(/<article>([\s\S]*?)<\/article>/)[1];
  for (const file of volumes) {
    const chapter = await page(file);
    assert.deepEqual(article.match(new RegExp(`href="${file}\\.html[^"]*"`, 'g')), [`href="${file}.html"`]);
    for (const section of ['original', 'guide', 'source']) assert.match(chapter, new RegExp(`<h2 id="${section}">`));
    assert.match(chapter, /href="https:\/\/zh\.wikisource\.org\/w\/index\.php\?oldid=\d+/);
    assert.match(chapter, /href="index\.html"/);
  }
});

test('every original paragraph of every volume has its own translation', async () => {
  for (const file of volumes) {
    const source = originalText(await page(file));
    assert.ok([...source.matchAll(translation)].length > 0, `${file} has translations`);
    assert.doesNotMatch(source.replace(translation, ''), /<p>|<details/, `${file} has a paragraph without its translation`);
  }
});

test('every edition note of every volume opens beside its reference', async () => {
  for (const file of volumes) {
    const chapter = await page(file);
    const original = originalText(chapter);
    const references = [...original.matchAll(/aria-controls="(note-\d+)"/g)].map(([, id]) => id);
    assert.ok(references.length > 0, `${file} has notes`);
    for (const id of references) assert.ok(original.includes(`id="${id}"`), `${file} opens ${id}`);
    assert.doesNotMatch(chapter, /role="doc-endnotes"/);
  }
});

test('every feature is listed in its volume guide, sourced, and returns to a passage of that volume', async () => {
  const built = (await readdir(new URL('.', catalogue))).filter(name => /^feature-\d+-[\w-]+\.html$/.test(name));
  assert.ok(built.length > 0);
  for (const file of volumes) {
    const chapter = await page(file);
    const guide = chapter.match(/<h2 id="guide">专题解读<\/h2>([\s\S]+?)<h2 id="source">/);
    assert.ok(guide, `${file} has a guide`);
    const links = [...guide[1].matchAll(/href="(feature-[\w-]+\.html)"/g)];
    assert.ok(links.length > 0, `${file} lists features`);
    for (const feature of built.filter(name => name.startsWith(`feature-${file.slice(-3)}-`))) {
      assert.equal(links.filter(([, href]) => href === feature).length, 1, `${file} lists ${feature} once`);
    }
    for (const [, href] of links) {
      const article = (await page(href.replace('.html', ''))).match(/<article>([\s\S]*?)<\/article>/)[1];
      assert.match(article, /href="https:/, `${href} cites a source`);
      const returns = [...article.matchAll(new RegExp(`href="${file}\\.html#([\\w-]+)"`, 'g'))];
      assert.ok(returns.some(([, id]) => id.startsWith('year-')), `${href} returns to a dated passage`);
      for (const [, id] of returns) assert.ok(chapter.includes(`id="${id}"`), `${href} links to missing #${id}`);
    }
  }
});

test('the menu of every reading page opens every dated chapter of every volume', async () => {
  for (const name of ['index', 'tongjian', ...volumes]) {
    const menu = (await page(name)).match(/<nav aria-label="书目分类">([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(menu, `${name} has a menu`);
    for (const file of volumes) {
      const chapter = await page(file);
      const years = [...menu.matchAll(new RegExp(`href="${file}\\.html#(year-\\d+)"`, 'g'))];
      assert.equal(years.length, chapter.match(/<h4\b/g)?.length, `${name} lists every year of ${file}`);
      for (const [, id] of years) assert.ok(chapter.includes(`id="${id}"`), `${name} links to missing ${file}#${id}`);
    }
  }
});
