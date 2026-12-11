# Repository Guidelines

## Purpose and Layout

This workspace publishes historical readings of China's dynastic histories, beginning with *Zizhi Tongjian* (《資治通鑑》) and extending to the Twenty-Four Histories. Manuscripts live under `books/<book>/`: each book has its own directory holding an opening page, a `README.md` with the book's conventions, base-text notes and topic shortlists, and one subdirectory per volume, such as `books/tongjian/juan-001/`, with the complete volume as one Markdown file next to that volume's `feature-*.md` articles. Register every volume in `books/catalogue.json` with its part and a one-line blurb; the home page, each book's table of contents and the menus are generated from it, so never write them by hand. The home page shows the catalogue of all books; inside a book the side column shows that book's menu alone, with the current volume's chapters expanded. Pages are published as `docs/<book>/<file>.html`, so a page name only has to be unique within its book. Preserve the annals, historical commentary and edition notes, and identify the source revision. The shared layout lives in `site/template.html`, and reading styles live in `site/assets/style.css`. `docs/` holds generated pages only; never edit it by hand.

## Base Text

Follow [SOURCES.md](SOURCES.md) when adding a volume or settling a reading. The main text is transcribed from a fixed Wikisource revision. Before translating a new volume, run `scripts/crosscheck.py` against two reference texts of independent origin, then settle every unexplained difference against the annotated edition named in the book's `README.md` before changing anything. For the Zizhi Tongjian that edition is the Zhonghua Book Company printing of the Hu Sanxing annotated text; checking page images of an early printed edition is not required. Record a settled correction as `〔改字〕(原字)` with a collation note stating the evidence, and say in the source note that the site corrected it. Never copy text from a modern edition or from a file obtained through a shadow library.

## Writing and Naming

Follow the [editorial guide](books/README.md) when proposing or drafting end-of-volume features. Each book's `README.md` keeps its shortlist, which records why each topic was chosen and which passages support it.

Use three digits in volume filenames so they sort in reading order. Put checks that hold for one book only in that book's test file, such as `tests/tongjian.test.mjs`, and keep `tests/site.test.mjs` for checks that hold for every book. Write notes in the reader’s preferred language and preserve traditional characters in quotations from the printed edition. Identify a passage by volume, reign year, and a few opening words. Include the printed page number when known.

Use a dated heading for each session, for example:

```markdown
## 2026-12-07 · 周紀一 · 威烈王二十三年

> 初命晉大夫魏斯、趙籍、韓虔為諸侯。
```

Keep the reader’s observations in their own words. Attribute commentary introduced by 「臣光曰」 to Sima Guang. If the reader changes their mind, append a dated follow-up so both stages of the interpretation remain visible.

## Local Review

Run `make test` to build the site with Pandoc and run the Node.js link and content checks. Open `docs/index.html` to preview. Check quotations against the edition used. Run `rg -n '初命' books` to locate references to the opening passage.

## Commits and Pull Requests

Use focused commits with descriptive subjects such as `Add reading notes on 周紀一`. In a pull request, identify the volume and passage covered and flag any transcription that needs a second reading. Pushing to `main` triggers a fresh build and publishes the tested pages.
