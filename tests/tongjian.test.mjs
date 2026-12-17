import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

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

test('every collation note of a volume is defined once and referred to once', async () => {
  // A note is referred to in the text as [^v80-39] and defined at the end of the volume as [^v80-39]: …
  const root = new URL('../books/tongjian/', import.meta.url);
  const files = (await readdir(root, { recursive: true })).filter(name => /^juan-\d+\/juan-\d+\.md$/.test(name));
  assert.ok(files.length > 50);
  for (const name of files) {
    const source = await readFile(new URL(name, root), 'utf8');
    const definitions = [...source.matchAll(/^\[\^(v\d+-\d+)\]:/gm)].map(match => match[1]);
    const text = source.replace(/^\[\^v\d+-\d+\]:.*$/gm, '');
    const references = [...text.matchAll(/\[\^(v\d+-\d+)\](?!:)/g)].map(match => match[1]);
    const count = list => list.reduce((counts, id) => ({ ...counts, [id]: (counts[id] ?? 0) + 1 }), {});
    assert.deepEqual(count(definitions), count(references), `${name} defines each of its notes once and refers to each once`);
  }
});

test('the converter leaves out the line breaks that the raw volumes put between paragraphs', async () => {
  // Volumes 52 to 55 separate their paragraphs with a line that holds only <BR>; it is markup, not text.
  const dir = await mkdtemp(path.join(tmpdir(), 'wikisource-'));
  try {
    const wikitext = ['{{header|title = 資治通鑑 卷五十二}}', '===孝順皇帝下陽嘉三年（甲戌，公元一三四年）===', '<BR>', '夏，四月，車師後部司馬掩擊北匈奴。', '<BR>', '<br />', '五月，戊戌，詔以春夏連旱，赦天下。', ''].join('\n');
    const file = path.join(dir, 'volume.wiki');
    await writeFile(file, wikitext);
    const run = spawnSync('python3', [fileURLToPath(new URL('../scripts/wikisource.py', import.meta.url)), 'skeleton', file, '--volume', '52',
      '--title', '汉纪四十四', '--kicker', '资治通鉴 · 卷五十二', '--reign', '孝順皇帝=shundi', '--reign', '陽嘉=shundi'], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stderr, /2 paragraphs, 0 collation notes/);
    assert.doesNotMatch(run.stdout, /<BR>|<br/i);
    assert.match(run.stdout, /五月，戊戌，詔以春夏連旱，赦天下。\n\n<details class="translation">/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('the converter takes the era from a year heading that carries the reign before it', async () => {
  // 世祖光武皇帝下中元元年: the era 中元 begins with 中, which is also one of the markers between the reign and the era.
  const dir = await mkdtemp(path.join(tmpdir(), 'wikisource-'));
  try {
    const wikitext = path.join(dir, 'volume.wiki');
    await writeFile(wikitext, ['{{header|title = 資治通鑑 卷四十四}}', '==世祖光武皇帝下中元元年（戊午，公元五六年）==', '春，正月，初。', ''].join('\n'));
    const run = spawnSync('python3', [fileURLToPath(new URL('../scripts/wikisource.py', import.meta.url)), 'skeleton', wikitext, '--volume', '44',
      '--title', '汉纪三十六', '--kicker', '资治通鉴 · 卷四十四', '--reign', '世祖光武皇帝=guangwu', '--reign', '建武=guangwu', '--reign', '中元=guangwu'], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /#### 中元元年（戊午，西元五六年） \{#year-ad-56\}/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('every volume of the Zizhi Tongjian opens with an introduction and carries a blurb in the catalogue', async () => {
  // The introduction is the paragraph dated in bold that stands between the front matter and the links to the sections.
  const catalogue = JSON.parse(await readFile(new URL('../books/catalogue.json', import.meta.url), 'utf8'));
  const volumes = catalogue.flatMap(section => section.books).find(book => book.id === 'tongjian').volumes;
  assert.ok(volumes.length > 50);
  for (const volume of volumes) {
    const source = await readFile(new URL(`../books/tongjian/${volume.file}/${volume.file}.md`, import.meta.url), 'utf8');
    const introduction = source.match(/^---\n[\s\S]*?\n---\n\n(\*\*公元[^\n]+)\n/m);
    assert.ok(introduction && introduction[1].includes('卷首') && introduction[1].includes('卷末'), `${volume.title} opens with an introduction`);
    assert.ok(volume.blurb && volume.blurb.trim().length > 0, `${volume.title} carries a blurb`);
  }
});

test('the volumes of the Zizhi Tongjian sit in the catalogue under the plain name of their annals', async () => {
  // The contents page and the menu list the volumes under one heading for each part, in the order the parts first appear.
  // A part that carries the number of one volume of the annals, such as 宋纪七, would break that annals into several headings.
  const catalogue = JSON.parse(await readFile(new URL('../books/catalogue.json', import.meta.url), 'utf8'));
  const volumes = catalogue.flatMap(section => section.books).find(book => book.id === 'tongjian').volumes;
  for (const volume of volumes) {
    assert.match(volume.title, new RegExp(`^卷[一二三四五六七八九十百零]+ · ${volume.part}[一二三四五六七八九十]+$`),
      `${volume.title} sits under the plain name of its annals`);
  }
  const parts = volumes.map(volume => volume.part).filter((part, i, all) => all[i - 1] !== part);
  assert.equal(new Set(parts).size, parts.length, 'each annals forms one unbroken run of volumes');
});
