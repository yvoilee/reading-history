#!/usr/bin/env python3
"""Turn a Wikisource 《資治通鑑》 volume into this site's Markdown.

    python3 scripts/wikisource.py skeleton volume.wiki --volume 2 --title 周纪二 \
        --kicker '资治通鉴 · 卷二' --reign 顯王=xianwang --paragraphs paragraphs.md > skeleton.md
    python3 scripts/wikisource.py merge skeleton.md translations.md > juan-002.md

`skeleton` copies the annals and the collation notes exactly as the revision has them and
leaves a %%T<n>%% placeholder beside every paragraph. Write each translation under its
`@@ <n>` heading in translations.md, then `merge` them in. The intro, guide and source
note stay as %%INTRO%%, %%GUIDE%% and %%SOURCE%% for the editor to fill in.
"""
import argparse
import re
import sys

DIGITS = str.maketrans('〇一二三四五六七八九', '0123456789')
TRANSLATION = '''<details class="translation">
<summary aria-label="本段译文">译</summary>

%%T{n}%%

</details>
'''
YEAR_WITH_NOTE = re.compile(r'^==\s*(.+?)\{\{\*\|(.+?)\}\}\s*==\s*$')
YEAR_PLAIN = re.compile(r'^===\s*(.+?)\s*===\s*$')
REIGN = re.compile(r'^==\s*(.+?)\s*==\s*$')
NUMBERED = re.compile(r"^'''(\d+)'''　(.*)$")
YEAR_IN_LABEL = re.compile(r'^(.+?)(?:[一二三四五六七八九十]+|元)年$')


def unmark(text):
    """Drop MediaWiki language-conversion markers such as -{于}-."""
    return re.sub(r'-\{([^{}]*)\}-', r'\1', text)


def year_heading(label, note):
    """顯王元年 + 癸丑，西元前三六八年 -> a heading anchored to the BC year."""
    year = re.search(r'前([〇一二三四五六七八九]+)年', note)
    if not year:
        raise SystemExit(f'No 西元前 year in heading: {label}')
    note = re.sub(r'(?<!西元)前', '西元前', unmark(note))
    return f'#### {label}（{note}） {{#year-{year.group(1).translate(DIGITS)}}}'


def skeleton(wikitext, args):
    body = wikitext.split('}}', 1)[1]
    body = re.split(r'^={1,2}\s*校刊記\s*={1,2}\s*$', body, flags=re.M)[0]
    out = ['---', f'title: {args.title}', f'kicker: {args.kicker}', '---', '', '%%INTRO%%', '',
           '## 全卷原文 {#original}', '', '::: {lang="zh-Hant"}', '']
    paragraphs, notes, reign = [], [], None

    def note(match):
        notes.append(unmark(match.group(1)))
        return f'[^v{args.volume}-{len(notes)}]'

    def paragraph(text):
        text = unmark(re.sub(r'<ref>(.*?)</ref>', note, text))
        paragraphs.append(text)
        out.extend([text, '', TRANSLATION.format(n=len(paragraphs) - 1)])

    def start_reign(name):
        nonlocal reign
        if name != reign:
            reign = name
            out.extend([f'### {name} {{#{args.reign[name]}}}', ''])

    for line in body.split('\n'):
        line = line.strip()
        if not line or re.fullmatch(r'=[^=].*[^=]=', line):
            continue
        if line.startswith("'''起"):
            paragraph(re.sub(r"^'''(.*)'''$", r'**\1**', line))
        elif YEAR_WITH_NOTE.match(line):
            label, note_text = YEAR_WITH_NOTE.match(line).groups()
            start_reign(YEAR_IN_LABEL.match(label).group(1))
            out.extend([year_heading(label, note_text), ''])
        elif YEAR_PLAIN.match(line):
            label = YEAR_PLAIN.match(line).group(1)
            name, note_text = label.split('（', 1)
            out.extend([year_heading(name, note_text.rstrip('）')), ''])
        elif REIGN.match(line):
            start_reign(REIGN.match(line).group(1))
        elif NUMBERED.match(line):
            number, text = NUMBERED.match(line).groups()
            paragraph(f'**{number}**　{text}')
        elif line.startswith('::'):
            paragraph(line.lstrip(':').strip())
        else:
            paragraph(line)

    out.extend([':::', '', '## 专题解读 {#guide}', '', '%%GUIDE%%', '',
                '## 底本说明 {#source}', '', '%%SOURCE%%', ''])
    out.extend(f'[^v{args.volume}-{n}]: {text}' for n, text in enumerate(notes, 1))
    if args.paragraphs:
        with open(args.paragraphs, 'w') as dump:
            dump.write(''.join(f'@@ {n}\n{text}\n\n' for n, text in enumerate(paragraphs)))
    return '\n'.join(out) + '\n', len(paragraphs), len(notes)


def merge(skeleton_text, translations):
    blocks = {int(n): body.strip() for n, body in
              re.findall(r'^@@ (\d+)\n(.*?)(?=^@@ \d+\n|\Z)', translations, flags=re.M | re.S)}
    missing = [n for n in re.findall(r'%%T(\d+)%%', skeleton_text) if int(n) not in blocks]
    if missing:
        raise SystemExit(f'No translation for paragraph(s): {", ".join(missing)}')
    return re.sub(r'%%T(\d+)%%', lambda match: blocks[int(match.group(1))], skeleton_text)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    build = commands.add_parser('skeleton')
    build.add_argument('wikitext', type=argparse.FileType('r'))
    build.add_argument('--volume', type=int, required=True)
    build.add_argument('--title', required=True)
    build.add_argument('--kicker', required=True)
    build.add_argument('--reign', action='append', default=[], metavar='顯王=xianwang')
    build.add_argument('--paragraphs')
    fill = commands.add_parser('merge')
    fill.add_argument('skeleton', type=argparse.FileType('r'))
    fill.add_argument('translations', type=argparse.FileType('r'))
    args = parser.parse_args()
    if args.command == 'skeleton':
        args.reign = dict(item.split('=') for item in args.reign)
        text, paragraphs, notes = skeleton(args.wikitext.read(), args)
        sys.stdout.write(text)
        print(f'{paragraphs} paragraphs, {notes} collation notes', file=sys.stderr)
    else:
        sys.stdout.write(merge(args.skeleton.read(), args.translations.read()))


if __name__ == '__main__':
    main()
