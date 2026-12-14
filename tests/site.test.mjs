import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

// Checks that hold for every book in the catalogue. Checks specific to one book live beside this file.
const root = new URL('../docs/', import.meta.url);
const catalogue = JSON.parse(await readFile(new URL('../books/catalogue.json', import.meta.url), 'utf8'));
const books = catalogue.flatMap(section => section.books);
const volumes = books.flatMap(book => book.volumes.map(volume => ({ book, volume })));
const page = (book, name) => readFile(new URL(`${book.id}/${name}.html`, root), 'utf8');
const originalText = chapter => chapter.split('<div lang="zh-Hant">')[1].split('</div>')[0];
const translation = /<p>[^\n]+?<\/p>\s*<details class="translation">\s*<summary aria-label="本段译文">\s*译\s*<\/summary>\s*<p>[^<]+<\/p>[\s\S]*?<\/details>/g;

test('every page offers both scripts, loads conversion locally, and resolves its assets', async () => {
  const urls = [new URL('index.html', root), ...books.flatMap(book => [new URL(`${book.id}/index.html`, root), ...book.volumes.map(volume => new URL(`${book.id}/${volume.file}.html`, root))])];
  for (const url of urls) {
    const html = await readFile(url, 'utf8');
    assert.match(html, /<button[^>]+data-script="zh-Hans"[^>]*>简体<\/button>/);
    assert.match(html, /<button[^>]+data-script="zh-Hant"[^>]*>繁體<\/button>/);
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js))"/g)];
    assert.ok(assets.length > 0);
    for (const [, href] of assets) assert.ok((await readFile(new URL(href, url))).length > 0, `${url} loads ${href}`);
  }
});

test('every page but the home page returns to the catalogue from the header and carries the floating menu', async () => {
  const urls = books.flatMap(book => [new URL(`${book.id}/index.html`, root), new URL(`${book.id}/${book.opening}.html`, root),
    ...book.volumes.map(volume => new URL(`${book.id}/${volume.file}.html`, root))]);
  for (const url of urls) {
    const html = await readFile(url, 'utf8');
    const header = html.match(/<header>([\s\S]*?)<\/header>/)[1];
    assert.match(header, /<a class="to-catalogue" href="\.\.\/index\.html">返回书目<\/a>/, `${url} offers 返回书目 at the top`);
    assert.match(html, /<button type="button" class="nav-toggle" aria-expanded="false" hidden>目录<\/button>/, `${url} has the menu tab`);
  }
  assert.doesNotMatch(await readFile(new URL('index.html', root), 'utf8'), /class="to-catalogue"/);
});

test('the home page lists every book, and inside a book the menu shows that book alone', async () => {
  const home = await readFile(new URL('index.html', root), 'utf8');
  const article = home.match(/<article>([\s\S]*?)<\/article>/)[1];
  const categories = home.match(/<nav aria-label="书目分类">([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(categories, 'the home page has the catalogue menu');
  for (const book of books) {
    assert.equal(article.match(new RegExp(`href="${book.id}/${book.opening}\\.html"`, 'g'))?.length, 1, `${book.title} opens once from the home page`);
    assert.equal(article.match(new RegExp(`href="${book.id}/index\\.html"`, 'g'))?.length, 1, `${book.title} is listed once`);
    assert.equal(categories.match(new RegExp(`href="${book.id}/index\\.html"`, 'g'))?.length, 1, `the home page menu lists ${book.title} once`);
  }
  for (const book of books) {
    const others = books.filter(other => other !== book);
    const urls = [new URL(`${book.id}/index.html`, root), new URL(`${book.id}/${book.opening}.html`, root),
      ...book.volumes.map(volume => new URL(`${book.id}/${volume.file}.html`, root))];
    for (const url of urls) {
      const menu = (await readFile(url, 'utf8')).match(new RegExp(`<nav aria-label="${book.title}目录">([\\s\\S]*?)</nav>`))?.[1];
      assert.ok(menu, `${url} shows the menu of ${book.title}`);
      assert.equal(menu.match(new RegExp(`href="${book.opening}\\.html"`, 'g'))?.length, 1, `${url} links to the opening page once`);
      for (const volume of book.volumes) assert.equal(menu.match(new RegExp(`href="${volume.file}\\.html"`, 'g'))?.length, 1, `${url} lists ${volume.title} once`);
      for (const other of others) assert.ok(!menu.includes(other.title), `${url} does not list ${other.title}`);
    }
  }
});

test('every catalogued volume is published once, with its original text, guide and source note', async () => {
  for (const { book, volume } of volumes) {
    const contents = (await page(book, 'index')).match(/<article>([\s\S]*?)<\/article>/)[1];
    assert.deepEqual(contents.match(new RegExp(`href="${volume.file}\\.html[^"]*"`, 'g')), [`href="${volume.file}.html"`], `${book.title} lists ${volume.title} once`);
    const chapter = await page(book, volume.file);
    for (const section of ['original', 'guide', 'source']) assert.match(chapter, new RegExp(`<h2 id="${section}">`));
    assert.match(chapter, /href="https:\/\/zh\.wikisource\.org\/[^"]+"/);
    assert.match(chapter, /href="\.\.\/index\.html"/);
  }
});

test('every original paragraph of every volume has its own translation', async () => {
  for (const { book, volume } of volumes) {
    const source = originalText(await page(book, volume.file));
    assert.ok([...source.matchAll(translation)].length > 0, `${volume.title} has translations`);
    assert.doesNotMatch(source.replace(translation, ''), /<p>|<details/, `${volume.title} has a paragraph without its translation`);
  }
});

test('every edition note of every volume opens beside its reference', async () => {
  for (const { book, volume } of volumes) {
    const chapter = await page(book, volume.file);
    const original = originalText(chapter);
    const references = [...original.matchAll(/aria-controls="(note-\d+)"/g)].map(([, id]) => id);
    assert.ok(references.length > 0, `${volume.title} has notes`);
    for (const id of references) assert.ok(original.includes(`id="${id}"`), `${volume.title} opens ${id}`);
    assert.doesNotMatch(chapter, /role="doc-endnotes"/);
  }
});

test('every feature is listed in one volume guide, is sourced, and returns to a passage of that volume', async () => {
  // A volume may have no features yet; what the guide lists must exist, and nothing may be left unlisted.
  const listed = new Map();
  for (const { book, volume } of volumes) {
    const chapter = await page(book, volume.file);
    const guide = chapter.match(/<h2 id="guide">专题解读<\/h2>([\s\S]+?)<h2 id="source">/);
    assert.ok(guide, `${volume.title} has a guide`);
    for (const [, href] of guide[1].matchAll(/href="(feature-[\w-]+\.html)"/g)) {
      assert.equal(listed.get(href), undefined, `${href} is listed once`);
      listed.set(href, { book, volume, chapter });
    }
  }
  for (const book of books) {
    const built = (await readdir(new URL(`${book.id}/`, root))).filter(name => /^feature-[\w-]+\.html$/.test(name));
    for (const href of built) assert.ok(listed.has(href), `${book.title} lists ${href} in a volume guide`);
  }
  for (const [href, { book, volume, chapter }] of listed) {
    const article = (await page(book, href.replace('.html', ''))).match(/<article>([\s\S]*?)<\/article>/)[1];
    assert.match(article, /href="https:/, `${href} cites a source`);
    // The anchor is taken up to the closing quote, so a stray character at its end is an error instead of being skipped.
    const returns = [...article.matchAll(new RegExp(`href="${volume.file}\\.html#([^"]*)"`, 'g'))];
    assert.ok(returns.length > 0, `${href} returns to its volume`);
    for (const [, id] of returns) {
      assert.match(id, /^[\w-]+$/, `${href} links to a malformed anchor #${id}`);
      assert.ok(chapter.includes(`id="${id}"`), `${href} links to missing #${id}`);
    }
  }
});

test('every link into a volume page by anchor finds its id in that page', async () => {
  // A feature may send the reader to another volume; a link to a missing id opens a page and lands nowhere.
  const pages = new Map();
  const read = async (book, name) => {
    const key = `${book.id}/${name}`;
    if (!pages.has(key)) pages.set(key, await page(book, name));
    return pages.get(key);
  };
  for (const book of books) {
    const names = (await readdir(new URL(`${book.id}/`, root))).filter(name => name.endsWith('.html')).map(name => name.slice(0, -5));
    for (const name of names) {
      for (const [, target, id] of (await read(book, name)).matchAll(/href="(juan-\d+)\.html#([^"]+)"/g)) {
        assert.ok(book.volumes.some(volume => volume.file === target), `${book.id}/${name} links to ${target}, which is not a volume of the book`);
        assert.match(id, /^[\w-]+$/, `${book.id}/${name} links to a malformed anchor #${id}`);
        assert.ok((await read(book, target)).includes(`id="${id}"`), `${book.id}/${name} links to missing ${target}.html#${id}`);
      }
    }
  }
});

test('no page keeps the markup of a broken link', async () => {
  // A link whose closing parenthesis is mistyped is not a link after the build: it stays as visible text,
  // so the checks that read href attributes never see it.
  for (const book of books) {
    const names = (await readdir(new URL(`${book.id}/`, root))).filter(name => name.endsWith('.html'));
    for (const name of names) {
      assert.doesNotMatch(await page(book, name.slice(0, -5)), /\]\((?:\.\.\/)*[\w-]+\.html/, `${book.id}/${name} shows the markup of a broken link`);
    }
  }
});

test('no page repeats an id', async () => {
  // Two years of one volume once shared #year-2, one before and one after the era; the menu then could not tell them apart.
  for (const book of books) {
    const names = ['index', book.opening, ...book.volumes.map(volume => volume.file)];
    for (const name of names) {
      const ids = [...(await page(book, name)).matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
      const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
      assert.deepEqual(repeated, [], `${book.id}/${name} repeats the id ${repeated[0]}`);
    }
  }
});

const menuOf = (book, html) => html.match(new RegExp(`<nav aria-label="${book.title}目录">([\\s\\S]*?)</nav>`))?.[1];
const partsOf = book => new Set(book.volumes.map(volume => volume.part)).size;
const toggleOf = volume => `<button type="button" class="chapters-toggle" aria-expanded="false" aria-controls="chapters-${volume.file}" data-volume="${volume.file}" hidden>章节</button><ul class="chapters" id="chapters-${volume.file}" hidden></ul>`;

test('the volume of a page and its features show its chapters in the menu in full; every other volume has a button that opens its chapters', async () => {
  for (const { book, volume } of volumes) {
    const chapter = await page(book, volume.file);
    const menu = menuOf(book, chapter);
    assert.ok(menu, `${volume.title} has the menu of its book`);
    // The chapters are plain lists: nothing folds in the menu but the parts of the book.
    assert.equal(menu.match(/<details\b/g)?.length, 1 + partsOf(book), `${volume.title} does not fold its chapters`);
    assert.match(menu, new RegExp(`<a aria-current="page" href="${volume.file}\\.html">`), `${volume.title} marks the volume of the page`);
    const years = [...menu.matchAll(new RegExp(`href="${volume.file}\\.html#(year-(?:ad-)?\\d+)"`, 'g'))];
    assert.equal(years.length, (chapter.match(/<h4\b/g) || []).length, `${volume.title} lists every year`);
    for (const [, id] of years) assert.ok(chapter.includes(`id="${id}"`), `${volume.title} links to missing #${id}`);
    // The chapters of the other volumes are not in the page: each of them has a button and an empty list to open them into.
    for (const other of book.volumes.filter(other => other !== volume)) {
      assert.ok(menu.includes(toggleOf(other)), `${volume.title} offers the chapters of ${other.title} on demand`);
    }
    assert.doesNotMatch(menu, new RegExp(`href="(?!${volume.file}\\.html)[^"]*#year-`), `${volume.title} carries no chapter of another volume`);
    assert.match(chapter, /<script defer src="\.\.\/chapters\.js"><\/script>/, `${volume.title} loads the script that opens chapters`);
    // A feature of the volume is in the volume's directory and gets the same menu.
    for (const name of (await readdir(new URL(`${book.id}/`, root))).filter(name => new RegExp(`^feature-${volume.file.slice(-3)}-`).test(name))) {
      const featureMenu = menuOf(book, await page(book, name.replace('.html', '')));
      assert.match(featureMenu, new RegExp(`<a aria-current="page" href="${volume.file}\\.html">`), `${name} shows the chapters of ${volume.title}`);
      assert.equal([...featureMenu.matchAll(new RegExp(`href="${volume.file}\\.html#year-`, 'g'))].length, years.length, `${name} lists every year of ${volume.title}`);
    }
  }
  for (const book of books) {
    for (const name of ['index', book.opening]) {
      const html = await page(book, name);
      const menu = menuOf(book, html);
      assert.ok(menu && !/aria-current|#year-/.test(menu), `${name} of ${book.title} leaves the chapters to each volume`);
      for (const volume of book.volumes) assert.ok(menu.includes(toggleOf(volume)), `${name} of ${book.title} offers the chapters of ${volume.title} on demand`);
      assert.match(html, /<script defer src="\.\.\/chapters\.js"><\/script>/, `${name} of ${book.title} loads the script that opens chapters`);
    }
  }
  assert.doesNotMatch(await readFile(new URL('index.html', root), 'utf8'), /href="[^"]*juan-\d+\.html/);
});

test('the stylesheet keeps the chapters flat, marks the button and lets the floating menu fill the screen', async () => {
  const css = await readFile(new URL('style.css', root), 'utf8');
  assert.match(css, /\.layout \.side nav \.reign \{/);
  assert.match(css, /\.chapters-toggle\[aria-expanded="true"\]/);
  // align-self comes from the wide layout; left at start, the fixed menu grew with its content and its lower volumes were out of reach.
  assert.match(css, /\.floating-nav \.side \{[^}]*align-self: auto;/);
});

test('the chapters of every volume are published in a file of their own that holds every year of the volume', async () => {
  for (const { book, volume } of volumes) {
    const file = await readFile(new URL(`${book.id}/chapters-${volume.file}.js`, root), 'utf8');
    const match = file.match(/^\/\/ [^\n]*\nwindow\.readingChapters = window\.readingChapters \|\| \{\};\nwindow\.readingChapters\["([^"]+)"\] = (\{.*\});\n$/);
    assert.ok(match, `chapters-${volume.file}.js registers the chapters of one volume`);
    assert.equal(match[1], volume.file);
    const data = JSON.parse(match[2]);
    assert.equal(data.page, `${volume.file}.html`);
    const ids = [...(await page(book, volume.file)).matchAll(/<h4 id="(year-(?:ad-)?\d+)"/g)].map(([, id]) => id).sort();
    assert.deepEqual(data.reigns.flatMap(reign => reign.years.map(year => year.id)).sort(), ids, `chapters-${volume.file}.js holds every year of ${volume.title}`);
    for (const reign of data.reigns) {
      assert.ok(reign.title && reign.id, `every reign of ${volume.title} has a title and an anchor`);
      for (const year of reign.years) assert.ok(year.label, `every year of ${volume.title} has a label`);
    }
  }
});
