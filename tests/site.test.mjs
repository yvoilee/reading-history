import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const catalogue = new URL('../docs/index.html', import.meta.url);
const volume = new URL('juan-001.html', catalogue);

test('each catalogue entry leads to a section of the volume', async () => {
  const index = await readFile(catalogue, 'utf8');
  const chapter = await readFile(volume, 'utf8');
  for (const section of ['appointment', 'names', 'succession']) {
    assert.ok(index.includes(`href="juan-001.html#${section}"`));
    assert.ok(chapter.includes(`id="${section}"`));
  }
});

test('the volume cites its source and can return to the catalogue', async () => {
  const chapter = await readFile(volume, 'utf8');
  assert.match(chapter, /href="https:\/\/zh\.wikisource\.org\/[^"]+"/);
  assert.match(chapter, /href="index.html"/);
  assert.match(chapter, /初命晉大夫魏斯、趙籍、韓虔為諸侯/);
});
