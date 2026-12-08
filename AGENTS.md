# Repository Guidelines

## Purpose and Layout

This workspace publishes historical readings, beginning with *Zizhi Tongjian* (《資治通鑑》). Manuscripts live under `books/`: each book has its own directory, and each volume a subdirectory holding the complete volume as one Markdown file, such as `books/tongjian/juan-001/juan-001.md` for 卷一, next to that volume's `feature-*.md` articles. Link once to the whole volume from `site/index.md`. Preserve the annals, historical commentary and edition notes, and identify the source revision. The shared layout lives in `site/template.html`, and reading styles live in `site/assets/style.css`. `docs/` holds generated pages only; never edit it by hand.

## Writing and Naming

Follow the [editorial guide](books/README.md) when proposing or drafting end-of-volume features. Its volume-one shortlist records why each topic was chosen and which passages support it.

Use three digits in volume filenames so they sort in reading order. Write notes in the reader’s preferred language and preserve traditional characters in quotations from the printed edition. Identify a passage by volume, reign year, and a few opening words. Include the printed page number when known.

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
