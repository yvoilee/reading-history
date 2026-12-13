import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// Reads books/catalogue.json and writes into .build/: the menu of the home page, the home page
// itself, each book's table of contents, each book's own menu, and the chapters of every volume.
// Inside a book the side column shows that book alone; the home page alone lists every book.
// Nothing here is edited by hand.
const catalogue = JSON.parse(readFileSync('books/catalogue.json', 'utf8'));

function escape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function link(href, title) {
  return `<a href="${escape(href)}">${escape(title)}</a>`;
}

function group(title, items, open = false) {
  const list = items.map(item => `<li>${item}</li>`).join('\n');
  return `<details${open ? ' open' : ''}><summary>${escape(title)}</summary><ul>${list}</ul></details>`;
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

// The home page names categories and books only; volumes belong to each book's own menu.
function menu(prefix) {
  const categories = catalogue.map(({ category, books }) =>
    group(category, books.map(book => link(`${prefix}${book.id}/index.html`, book.title)), true));
  return '<nav aria-label="书目分类"><details class="bookcase" open><summary>书目分类</summary>\n'
    + categories.join('\n') + '\n</details></nav>';
}
write('.build/menu-root.html', menu(''));

// A volume's chapters come from the ### and #### headings between its original text and its guide.
function chapters(book, volume) {
  const markdown = readFileSync(`books/${book.id}/${volume.file}/${volume.file}.md`, 'utf8');
  const original = markdown.match(/^## .*?\{#original\}$([\s\S]*?)^## .*?\{#guide\}$/m);
  if (!original) throw new Error(`Missing original or guide heading in ${volume.file}.md`);
  const reigns = [];
  for (const [, level, label, id] of original[1].matchAll(/^(#{3,4}) (.+?) \{#([\w-]+)\}$/gm)) {
    if (level === '###') {
      reigns.push({ title: label, id, years: [] });
    } else {
      if (!reigns.length) throw new Error(`Year before reign in ${volume.file}.md: ${label}`);
      reigns.at(-1).years.push({ label: label.split('（')[0], id });
    }
  }
  return reigns;
}

// The chapters are plain lists: the reigns and their years are all in view, nothing folds.
// A section with no dated chapters, as in the Shiji, is linked by its own title.
function chapterList(page, reigns) {
  const list = reigns.map(reign => reign.years.length
    ? `<li><span class="reign">${escape(reign.title)}</span><ul>${reign.years.map(year => `<li>${link(`${page}#${year.id}`, year.label)}</li>`).join('')}</ul></li>`
    : `<li>${link(`${page}#${reign.id}`, reign.title)}</li>`);
  // The volume's own entry in the menu already leads to its text, so the list holds only its chapters.
  return `<ul class="chapters">\n${list.join('\n')}\n<li>${link(`${page}#guide`, '专题解读')}</li></ul>`;
}

// The chapters of every volume are published beside its page. A page carries the chapters of its own
// volume only; the chapters of another volume are loaded from this file when a reader opens them.
function chapterFile(book, volume) {
  const data = { page: `${volume.file}.html`, reigns: chapters(book, volume) };
  write(`.build/${book.id}/chapters-${volume.file}.js`,
    `// The chapters of ${volume.title}, loaded when a reader opens them from the menu of another page.\n`
    + `window.readingChapters = window.readingChapters || {};\n`
    + `window.readingChapters[${JSON.stringify(volume.file)}] = ${JSON.stringify(data)};\n`);
}

// The menu of one book lists its volumes by part. The volume of the page shows its chapters in full;
// every other volume has a button that opens its chapters in place, apart from the link into the volume.
function bookMenu(book, current) {
  const parts = [...new Set(book.volumes.map(volume => volume.part))];
  const entry = volume => {
    const title = link(`${volume.file}.html`, volume.title);
    if (volume.file === current) {
      return title.replace('<a ', '<a aria-current="page" ') + chapterList(`${volume.file}.html`, chapters(book, volume));
    }
    const id = `chapters-${volume.file}`;
    return `${title}<button type="button" class="chapters-toggle" aria-expanded="false" aria-controls="${id}" `
      + `data-volume="${volume.file}" hidden>章节</button><ul class="chapters" id="${id}" hidden></ul>`;
  };
  const items = parts.map(part => group(part, book.volumes.filter(volume => volume.part === part).map(entry), true));
  return `<nav aria-label="${escape(book.title)}目录"><details class="bookcase" open><summary>${escape(book.title)}</summary><ul><li>${link(`${book.opening}.html`, '开卷')}</li>\n`
    + items.join('\n') + '\n</ul></details></nav>';
}

let home = '---\ntitle: 史籍共读\nhome: true\nkicker: 历史文献阅读书目\n---\n\n';
for (const { category, books } of catalogue) {
  home += `## ${category}\n\n`;
  for (const book of books) {
    home += `### ${book.title}\n\n${book.author}　[开卷](${book.id}/${book.opening}.html) · [全部卷次](${book.id}/index.html)\n\n${book.blurb}\n\n`;
    const parts = [...new Set(book.volumes.map(volume => volume.part))];
    let contents = `---\ntitle: ${book.title} · 目录\nkicker: ${category}\n---\n\n[开卷](${book.opening}.html)\n\n`;
    for (const part of parts) {
      contents += `## ${part}\n\n`;
      for (const volume of book.volumes.filter(volume => volume.part === part)) {
        contents += `**[${volume.title}](${volume.file}.html)**\n\n${volume.blurb}\n\n`;
        write(`.build/${book.id}/menu-${volume.file}.html`, bookMenu(book, volume.file));
        chapterFile(book, volume);
      }
    }
    write(`.build/${book.id}/index.md`, contents);
    write(`.build/${book.id}/menu.html`, bookMenu(book));
  }
}
write('.build/index.md', home);
