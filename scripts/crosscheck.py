#!/usr/bin/env python3
"""Find readings in a volume skeleton that every reference text reads differently.

    python3 scripts/crosscheck.py /tmp/skel-003.md hu-003.txt zhonghua-003.txt > candidates.md

The skeleton is the Markdown that `wikisource.py skeleton` writes. Each reference is the
main text of the same volume, without notes or headings, in any script; only Han
characters are compared. A reading is reported when all references agree with each other
and differ from the skeleton, and no collation note of the skeleton explains it. The
report is a starting point: settle each listed reading against a page image before
changing the manuscript. See SOURCES.md.
"""
import argparse
import difflib
import re
import subprocess
import sys
from pathlib import Path

HAN = re.compile(r'[^\u4e00-\u9fff]')
OPENCC = Path(__file__).resolve().parent.parent / 'site/assets/vendor/opencc/full.js'


def to_simplified(text):
    """Convert with the OpenCC build the site itself ships, so both sides compare alike."""
    script = """
const fs = require('fs'), vm = require('vm');
const ctx = { console }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx); vm.runInContext(fs.readFileSync(process.argv[1], 'utf8'), ctx);
const convert = ctx.OpenCC.Converter({ from: 't', to: 'cn' });
let data = ''; process.stdin.on('data', d => data += d).on('end', () => process.stdout.write(convert(data)));
"""
    return subprocess.run(['node', '-e', script, str(OPENCC)], input=text, capture_output=True, text=True).stdout


def han(text):
    return HAN.sub('', text)


def skeleton_text(path):
    """Return the skeleton's reading and a flag per character marking emended characters.

    〔補〕(原) keeps 補 and drops 原; footnote references and anchors are removed.
    """
    body = Path(path).read_text(encoding='utf-8').split('::: {lang="zh-Hant"}')[1].split('\n:::')[0]
    plain, emended = [], []
    for line in body.split('\n'):
        if not line.strip() or line.startswith(('<', '#', '%')):
            continue
        line = re.sub(r'\[\^[^\]]+\]', '', line)
        line = re.sub(r'\[([^\]]*)\]\{#[\w-]+\}', r'\1', line).replace('**', '')
        pieces, i = [], 0
        while i < len(line):
            if line[i] == '〔':
                end = line.index('〕', i)
                pieces.append(line[i + 1:end])
                emended.append(line[i + 1:end])
                i = end + 1
                if i < len(line) and line[i] == '(':
                    i = line.index(')', i) + 1
            else:
                pieces.append(line[i])
                i += 1
        plain.append(''.join(pieces))
    text = han(to_simplified(''.join(plain)))
    flags = [False] * len(text)
    for piece in emended:
        piece = han(to_simplified(piece))
        start = 0
        while piece and (at := text.find(piece, start)) >= 0:
            flags[at:at + len(piece)] = [True] * len(piece)
            start = at + 1
    return text, flags


def differing(text, flags, reference):
    """Yield (offset, skeleton reading, reference reading) for unexplained substitutions."""
    matcher = difflib.SequenceMatcher(None, text, reference, autojunk=False)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == 'equal' or not text[i1:i2] or not reference[j1:j2]:
            continue
        if any(flags[max(0, i1 - 2):min(len(text), i2 + 2)]):
            continue
        yield i1, text[i1:i2], reference[j1:j2]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('skeleton')
    parser.add_argument('references', nargs='+')
    args = parser.parse_args()
    text, flags = skeleton_text(args.skeleton)
    readings = {}
    for path in args.references:
        reference = han(to_simplified(Path(path).read_text(encoding='utf-8')))
        for offset, ours, theirs in differing(text, flags, reference):
            readings.setdefault((offset, ours), []).append(theirs)
    print('| 上文 | 底本 | 参照本 |')
    print('| --- | --- | --- |')
    for (offset, ours), theirs in sorted(readings.items()):
        if len(theirs) == len(args.references) and len(set(theirs)) == 1:
            print(f'| …{text[max(0, offset - 10):offset]} | {ours} | {theirs[0]} |')


if __name__ == '__main__':
    sys.exit(main())
