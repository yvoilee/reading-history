import { readFileSync, readdirSync } from 'node:fs';

const catalogue = JSON.parse(readFileSync('books/catalogue.json', 'utf8'));

// Volume manuscripts are found by filename wherever they sit under books/.
function find(name, dir = 'books') {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = `${dir}/${entry.name}`;
    return entry.isDirectory() ? find(name, path) : path.endsWith(`/${name}`) ? [path] : [];
  });
}

function manuscript(name) {
  const found = find(name);
  if (found.length !== 1) throw new Error(`Expected one ${name} under books/, found ${found.length}`);
  return found[0];
}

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

function volumeMenu({ title, file }) {
  const page = file + '.html';
  const markdown = readFileSync(manuscript(file + '.md'), 'utf8');
  const original = markdown.match(/^## .*?\{#original\}$([\s\S]*?)^## .*?\{#guide\}$/m);
  if (!original) throw new Error(`Missing original or guide heading in ${file}.md`);
  const reigns = [];
  for (const [, level, label, id] of original[1].matchAll(/^(#{3,4}) (.+?) \{#([\w-]+)\}$/gm)) {
    if (level === '###') {
      reigns.push({ title: label, years: [] });
    } else {
      if (!reigns.length) throw new Error(`Year before reign in ${file}.md: ${label}`);
      reigns.at(-1).years.push(link(page + '#' + id, label.split('（')[0]));
    }
  }
  const chapters = reigns.map(reign => group(reign.title, reign.years));
  return group(title, [link(page, '全卷原文'), ...chapters, link(page + '#guide', '专题解读')], true);
}

console.log('<nav aria-label="书目分类"><details class="bookcase" open><summary>书目分类</summary>');
for (const { category, books } of catalogue) {
  const entries = books.map(book => group(book.title, [
    link(book.opening + '.html', '开卷'), ...book.volumes.map(volumeMenu),
  ], true));
  console.log(group(category, entries, true));
}
console.log('</details></nav>');
