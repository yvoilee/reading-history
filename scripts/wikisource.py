#!/usr/bin/env python3
"""Turn a Wikisource 《資治通鑑》 volume into this site's Markdown.

    python3 scripts/wikisource.py skeleton volume.wiki --volume 2 --title 周纪二 \
        --kicker '资治通鉴 · 卷二' --reign 顯王=xianwang --paragraphs paragraphs.md > skeleton.md
    python3 scripts/wikisource.py skeleton volume.wiki --book shiji --volume 1 --title 五帝本纪 \
        --kicker '史记 · 卷一' --paragraphs paragraphs.md > skeleton.md
    python3 scripts/wikisource.py merge skeleton.md translations.md > juan-002.md

`skeleton` copies the annals and the collation notes exactly as the revision has them and
leaves a %%T<n>%% placeholder beside every paragraph. Write each translation under its
`@@ <n>` heading in translations.md, then `merge` them in. The intro, guide and source
note stay as %%INTRO%%, %%GUIDE%% and %%SOURCE%% for the editor to fill in.
"""
import argparse
import re
import sys

DIGITS = str.maketrans('〇零一二三四五六七八九', '00123456789')
NUMERALS = str.maketrans('0123456789', '〇一二三四五六七八九')
TRANSLATION = '''<details class="translation">
<summary aria-label="本段译文">译</summary>

%%T{n}%%

</details>
'''
YEAR_WITH_NOTE = re.compile(r'^==\s*(.+?)\{\{\*\|(.+?)\}\}\s*==\s*$')
YEAR_PLAIN = re.compile(r'^===\s*(.+?)\s*===\s*$')
YEAR_LEVEL_TWO = re.compile(r'^==\s*(.+?[元一二三四五六七八九十]+年)（(.+?)）\s*==\s*$')
REIGN = re.compile(r'^==\s*(.+?)\s*==\s*$')
NUMBERED = re.compile(r"^'''(\d+)'''\s*　?\s*(.*)$")
YEAR_IN_LABEL = re.compile(r'^(.+?)((?:[一二三四五六七八九十]+|元)年)$')


def unmark(text):
    """Drop MediaWiki language-conversion markers such as -{于}-."""
    return re.sub(r'-\{([^{}]*)\}-', r'\1', text)


def year_heading(label, note):
    """顯王元年 + 癸丑，西元前三六八年 -> a heading anchored to the BC year, #year-368;
    建武元年 + 乙酉，公元二五年 -> a heading anchored to the year 25, #year-ad-25."""
    # 一九零年 writes the zero as 零 and 公元三○年 as a circle; the anchor of 190 and 30 must not read year-19.
    note = note.replace('○', '〇')
    year = re.search(r'前([〇零一二三四五六七八九十\d]+)年?', note)
    era = ''
    if not year:
        year = re.search(r'公元([〇零一二三四五六七八九十\d]+)年?', note)
        # 卷三十五 has both 公元前二年 and 公元二年: the two years need two anchors.
        era = 'ad-'
    if not year:
        raise SystemExit(f'No 西元前 or 西元 year in heading: {label}')
    # The raw volumes write 公元前199年; it becomes 西元前, not 公元西元前.
    note = re.sub(r'(?<!西元)前', '西元前', unmark(note).replace('公元', '西元')).translate(NUMERALS)
    if not note.endswith('年'):
        note += '年'
    return f'#### {label}（{note}） {{#year-{era}{year_number(year.group(1))}}}'


def year_number(numeral):
    """三六八 -> 368; 十 -> 10 and 二三 -> 23 for the years of the common era."""
    if '十' not in numeral:
        return numeral.translate(DIGITS)
    tens, ones = numeral.split('十')
    return str((1 if tens in ('', '一') else int(tens.translate(DIGITS))) * 10 + (int(ones.translate(DIGITS)) if ones else 0))


def skeleton(wikitext, args):
    body = re.sub(r'^\{\{Textquality\|[^}]*\}\}\s*', '', wikitext).split('}}', 1)[1]
    body = re.split(r'^={1,2}\s*校[刊改]?記\s*={1,2}\s*$', body, flags=re.M)[0]
    # A volume without collation notes ends in the navigation footer.
    body = re.split(r'^\{\{footer\b', body, flags=re.M)[0]
    out = ['---', f'title: {args.title}', f'kicker: {args.kicker}', '---', '', '%%INTRO%%', '',
           '## 全卷原文 {#original}', '', '::: {lang="zh-Hant"}', '']
    paragraphs, notes, reign, pending = [], [], None, None

    def note(match):
        notes.append(unmark(match.group(1)))
        return f'[^v{args.volume}-{len(notes)}]'

    def paragraph(text):
        text = unmark(re.sub(r'<ref>(.*?)</ref>', note, text))
        paragraphs.append(text)
        out.extend([text, '', TRANSLATION.format(n=len(paragraphs) - 1)])

    def start_reign(name):
        nonlocal reign, pending
        # 赧王中 / 赧王下 and 秦昭襄王 / 昭襄王 all name one reign; keep the first form.
        name = re.sub(r'[上中下之]+$', '', name)
        # A bare reign label above the year headings, as 世祖光武皇帝上之上, names the reign
        # where the headings carry the era alone, as 建武元年.
        if pending and args.reign[pending] == args.reign[name]:
            name, pending = pending, None
        # A year heading may name 太祖高皇帝 as 高帝; the reign arguments give both one anchor.
        if reign and (args.reign[name] == args.reign[reign] or name in reign or reign in name):
            return
        reign = name
        out.extend([f'### {name} {{#{args.reign[name]}}}', ''])

    def year_heading_line(label, note_text):
        # Some headings read 王四十年, having lost the ruler's name; borrow the reigning one.
        ruler, year = YEAR_IN_LABEL.match(label).groups()
        # Others carry the reign before the era, as 孝成皇帝上之上陽朔三年; the heading keeps the era alone.
        # The part between the reign and the era is 上, 中, 下 or 之; the era 中元 begins with one of them,
        # so the shortest run of markers that leaves a known era is taken.
        for name in sorted(args.reign, key=len, reverse=True):
            tail = ruler[len(name):] if ruler.startswith(name) else None
            era = next((tail[k:] for k in range(len(tail) + 1) if set(tail[:k]) <= set('上中下之') and tail[k:] in args.reign), None) if tail is not None else None
            if re.sub(r'[上中下之]+$', '', name) == name and era:
                start_reign(name)
                label = era + year
                out.extend([year_heading(label, note_text), ''])
                return
        # 文帝前二年 / 文帝後元年 name one reign; the 前 and 後 belong to the year.
        start_reign(re.sub(r'[前後]$', '', ruler) if ruler != '王' or not reign else reign)
        if ruler == '王' and reign:
            label = reign + year
        out.extend([year_heading(label, note_text), ''])

    for line in body.split('\n'):
        line = line.strip()
        # A line that holds only a <BR> tag, as the raw volumes 52 to 55 put between paragraphs, is not text.
        if not line or re.fullmatch(r'=[^=].*[^=]=', line) or re.fullmatch(r'-{4,}', line) or re.fullmatch(r'<br\s*/?>', line, flags=re.I):
            continue
        # __TOC__ and the page label that some volumes carry, as [[資治通鑑]] 第032卷, are not text.
        if re.fullmatch(r'__[A-Z]+_+|\[\[[Cc]ategory:[^\]]*\]\]|\[\[[^\]]+\]\]\s*第[〇零一二三四五六七八九\d]+卷|資治通鑑\s*第[〇零一二三四五六七八九\d]+卷', line):
            continue
        # The bare reign label that stands above a year heading, as 孝哀皇帝上, is not text either;
        # it is kept for the first year heading of that reign.
        bare = next((name for name in args.reign if re.fullmatch(re.escape(name) + r'[上中下之]*', line)), None)
        if bare:
            pending = re.sub(r'[上中下之]+$', '', bare)
            continue
        # The span line is bold in the wikitext; a few volumes add a full stop or the label 【漢紀二十四】.
        if line.startswith("'''起"):
            paragraph(re.sub(r"^'''(.*?)'''。?$", r'**\1**', line))
        elif line.startswith('【漢紀') and '起' in line:
            paragraph(re.sub(r'^【漢紀[^】]*】\s*(起.*)$', r'**\1**', line))
        elif YEAR_WITH_NOTE.match(line):
            label, note_text = YEAR_WITH_NOTE.match(line).groups()
            year_heading_line(label, note_text)
        elif YEAR_LEVEL_TWO.match(line):
            label, note_text = YEAR_LEVEL_TWO.match(line).groups()
            year_heading_line(label, note_text)
        elif YEAR_PLAIN.match(line):
            label = YEAR_PLAIN.match(line).group(1)
            name, note_text = label.split('（', 1)
            year_heading_line(name, note_text.rstrip('）'))
        elif REIGN.match(line):
            start_reign(REIGN.match(line).group(1))
        elif NUMBERED.match(line):
            number, text = NUMBERED.match(line).groups()
            paragraph(f'**{number}**　{text}')
        elif line.startswith(':'):
            # A line indented with wikitext colons, as the historians' comments are.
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


def shiji_skeleton(wikitext, args):
    """The proofread Shiji on Wikisource: the editors' section headings, {{專|…}} style templates,
    and collation notes as <ref>. The notes section at the end is later work, not the text."""
    body = re.sub(r'\{\{header2.*?\}\}', '', wikitext, count=1, flags=re.S)
    body = re.split(r'^==\s*校勘記\s*==\s*$', body, flags=re.M)[0]
    body = re.sub(r'<div style="user-select: none;">.*?</div>', '', body, flags=re.S)
    body = re.sub(r'\{\{(?:textquality|wikipedia|reflist|注意)\|?[^{}]*\}\}', '', body, flags=re.S)

    template = r'\{\{(?:專|書|標|!)\|([^{}|]*)[^{}]*\}\}'

    def variant(match):
        # -{zh:筴;zh-hans:策;zh-hant:筴}- keeps the traditional form, as the site does.
        found = re.search(r'zh-hant:([^;}]*)', match.group(1)) or re.match(r'(?:zh:)?([^;}]*)', match.group(1))
        return found.group(1)

    def clean(text):
        # Templates nest inside one another, so keep resolving the innermost until none is left.
        while True:
            text, variants = re.subn(r'-\{([^{}]*)\}-', variant, text)
            text, templates = re.subn(template, r'\1', text)
            if not variants and not templates:
                return text

    body = clean(body)
    out = ['---', f'title: {args.title}', f'kicker: {args.kicker}', '---', '', '%%INTRO%%', '',
           '## 全卷原文 {#original}', '', '::: {lang="zh-Hant"}', '']
    paragraphs, notes, sections = [], [], 0

    def note(match):
        notes.append(clean(match.group(1)))
        return f'[^v{args.volume}-{len(notes)}]'

    def plain(text):
        text = re.sub(r'\[\[[^]|]*\|([^\]]*)\]\]', r'\1', text)
        text = re.sub(r'\[\[([^\]]*)\]\]', r'\1', text).replace("'''", '**')
        return re.sub(r'\s+', '', text)

    for block in re.split(r'\n\s*\n', body):
        block = block.strip()
        while block:
            # A heading may share its line with the paragraph that follows it.
            heading = re.match(r'=+\s*(.+?)\s*=+\s*', block)
            if heading:
                sections += 1
                out.extend([f'### {heading.group(1)} {{#section-{sections}}}', ''])
                block = block[heading.end():]
                continue
            rest = re.search(r'\n=+[^=\n]+=+', block)
            text, block = (block, '') if not rest else (block[:rest.start()], block[rest.start():])
            text = plain(re.sub(r'<ref>(.*?)</ref>', note, text))
            if text:
                paragraphs.append(text)
                out.extend([text, '', TRANSLATION.format(n=len(paragraphs) - 1)])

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
    build.add_argument('--book', choices=['tongjian', 'shiji'], default='tongjian')
    build.add_argument('--reign', action='append', default=[], metavar='顯王=xianwang')
    build.add_argument('--paragraphs')
    fill = commands.add_parser('merge')
    fill.add_argument('skeleton', type=argparse.FileType('r'))
    fill.add_argument('translations', type=argparse.FileType('r'))
    args = parser.parse_args()
    if args.command == 'skeleton':
        args.reign = dict(item.split('=') for item in args.reign)
        write = shiji_skeleton if args.book == 'shiji' else skeleton
        text, paragraphs, notes = write(args.wikitext.read(), args)
        sys.stdout.write(text)
        print(f'{paragraphs} paragraphs, {notes} collation notes', file=sys.stderr)
    else:
        sys.stdout.write(merge(args.skeleton.read(), args.translations.read()))


if __name__ == '__main__':
    main()
