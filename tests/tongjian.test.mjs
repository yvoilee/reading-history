import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

// Checks that hold for the Zizhi Tongjian alone. Every book is covered by tests/site.test.mjs.
const book = new URL('../docs/tongjian/', import.meta.url);
const page = name => readFile(new URL(`${name}.html`, book), 'utf8');
const originalText = chapter => chapter.split('<div lang="zh-Hant">')[1].split('</div>')[0];
const translation = /<p>[^\n]+?<\/p>\s*<details class="translation">\s*<summary aria-label="本段译文">\s*译\s*<\/summary>\s*<p>[^<]+<\/p>[\s\S]*?<\/details>/g;

test('volume one keeps its 91 paragraphs, 34 edition notes and 31 dated chapters', async () => {
  const chapter = await page('juan-001');
  const original = originalText(chapter);
  assert.equal([...original.matchAll(translation)].length, 91);
  for (let n = 1; n <= 34; n++) {
    assert.ok(original.includes(`aria-controls="note-${n}"`));
    assert.ok(original.includes(`id="note-${n}"`));
  }
  assert.match(original, /據《史記·周本紀》及《六國年表》增補。/);
  assert.equal(chapter.match(/<h4\b/g)?.length, 31);
  assert.match(chapter, /君終，無適子，其國可破也。/);
});

test('volume one opens the text and keeps the reading links it has always had', async () => {
  const chapter = await page('juan-001');
  assert.match(chapter, /初命晉大夫魏斯、趙籍、韓虔為諸侯/);
  for (const section of ['appointment', 'names', 'succession']) {
    assert.ok(chapter.includes(`id="${section}"`));
  }
});

test('volume one records the reading corrected against the Song print', async () => {
  const chapter = await page('juan-001');
  assert.match(chapter, /恐事〔未〕\(末\)遂/);
  assert.match(chapter, /宋紹興二至三年兩浙東路茶鹽司公使庫刻本（中國國家圖書館藏）作「未」，據改。/);
  assert.match(chapter, /另有一处据宋绍兴二至三年两浙东路茶盐司公使库刻本（中国国家图书馆藏）校正/);
});

test('the guide of volume one lists its ten topics', async () => {
  const chapter = await page('juan-001');
  const guide = chapter.match(/<h2 id="guide">专题解读<\/h2>([\s\S]+?)<h2 id="source">/);
  const links = [...guide[1].matchAll(/href="(feature-[\w-]+\.html)"/g)];
  assert.equal(new Set(links.map(match => match[1])).size, 10);
});

test('the opening page of the Zizhi Tongjian introduces the chronicle and leads to its volumes', async () => {
  const opening = await page('tongjian');
  assert.match(opening, /全书二百九十四卷/);
  assert.match(opening, /href="\.\.\/index\.html"/);
  assert.match(opening, /href="juan-001\.html"/);
});

test('every year heading of the Zizhi Tongjian writes its year once', async () => {
  const catalogue = JSON.parse(await readFile(new URL('../books/catalogue.json', import.meta.url), 'utf8'));
  const volumes = catalogue.flatMap(section => section.books).find(book => book.id === 'tongjian').volumes;
  for (const volume of volumes) {
    const chapter = await page(volume.file);
    assert.doesNotMatch(chapter, /公元西元/, `${volume.title} does not repeat the era prefix`);
    // The volumes from 36 on are dated in the common era, 西元一年 and later.
    assert.match(chapter, /西元(?:前)?[〇零一二三四五六七八九]+年/, `${volume.title} dates its years`);
  }
});

test('no page of the Zizhi Tongjian keeps the link markup of its source', async () => {
  // The Wikisource text marks a link with double brackets; a book title keeps its name alone.
  const root = new URL('../books/tongjian/', import.meta.url);
  const files = (await readdir(root, { recursive: true })).filter(name => name.endsWith('.md'));
  assert.ok(files.length > 50);
  for (const name of files) {
    assert.doesNotMatch(await readFile(new URL(name, root), 'utf8'), /\[\[/, `${name} keeps no [[`);
  }
});
