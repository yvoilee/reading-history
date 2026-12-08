# 史籍共读

历史文献的逐篇阅读与解读，从《资治通鉴》开始，逐步扩展到二十四史。[在线阅读](https://yvoilee.github.io/reading-history/) · [《资治通鉴》卷一源文稿](books/tongjian/juan-001/juan-001.md)

每部史书按其自然单位逐篇阅读：《资治通鉴》以一卷为一节，《史记》以一篇为一节。篇内保留繁体正文和底本校注，附逐段译文。篇末专题各有独立页面，列出所据史料，并链接回相关原文。

页首可切换简体与繁體，首次打开采用繁體，同一浏览器会记住选择。简体原文为自动转换的阅读文本，繁體模式保留底本用字。转换在浏览器本地完成，使用随站点分发的 [opencc-js 1.4.2](https://github.com/nk2028/opencc-js)，授权文件位于 `site/assets/vendor/opencc/`。

## 目录结构

- `books/`：各史书的文稿。`catalogue.json` 是全站书目；每部书一个目录，例如 `books/tongjian/`，其中放着开卷介绍、本书的 `README.md`（体例、底本和选题记录），以及每卷各占的一个子目录，卷稿与该卷的专题放在一起。
- `site/`：站点源文件。`template.html` 是共用版式，`assets/` 存放样式、脚本和随站点分发的第三方文件。首页不在这里，它由书目生成。
- `scripts/`：转换、生成目录和核对底本的脚本。
- `tests/`：`site.test.mjs` 是对书目里每一部书都适用的检查；每部书另有自己的检查文件，如 `tongjian.test.mjs`。
- `reviews/`：底本核对的清单，记录哪些读法待核对、依据是什么。
- `docs/`：`make` 生成的网页，不手工编辑，也不纳入版本管理。

正文取自哪里、遇到异文怎样判断，见[底本与核对](SOURCES.md)。

## 增补篇目

开卷简介、逐段译注和篇末专题各有用途。选题方法和史料引用原则见[编写指南](books/README.md)，各书的体例和选题记录见各书目录下的 `README.md`。

专题与所属卷稿放在同一目录，使用 `feature-卷号-主题.md` 命名，例如 `books/tongjian/juan-001/feature-001-jinyang.md`。构建时会自动生成同名网页；在对应卷的 `{#guide}` 下写入标题链接和一句引题。

书目按分类、史书、部分、卷次组织，登记在 `books/catalogue.json`。每部书有 `id`（目录名）、书名、作者、开卷页和一句简介；每卷有所属的 `part`（如《通鉴》的「周纪」、《史记》的「本纪」）和一句简介。构建时据此生成首页、各书的目录页和各书的侧栏菜单，这些都不必手工维护。首页的侧栏列出书目分类；进入某一部书以后，侧栏只显示这部书的目录，在某一卷的页面上，这一卷的章节会在目录里展开。

每卷使用独立目录，例如 `books/tongjian/juan-001/`，卷稿为其中的 `juan-001.md`。在正文 `{#original}` 和解读 `{#guide}` 之间，用三级标题标记较大的分段、四级标题标记纪年，为标题设置稳定标识，如 `{#year-403}`。侧栏菜单里展开的章节就从这些标题生成。核对整卷后，把这一卷登记到书目里即可。

网页生成在 `docs/` 下按书分目录的位置：`books/tongjian/juan-001/juan-001.md` 生成 `docs/tongjian/juan-001.html`。同一部书内的文稿按文件名链接即可，如 `juan-001.html`；链接到另一部书或首页时，要加上目录，如 `../shiji/juan-001.html`、`../index.html`。

新增一卷时，可用 `scripts/wikisource.py` 从维基文库的维基文本生成卷稿骨架：`skeleton` 子命令照录原文和校刊记，并在每段旁留下译文位置；逐段补好译文后，用 `merge` 合入。原文不经过手工转写。《史记》的维基文本格式不同，转换时加上 `--book shiji`。生成骨架后，先用 `scripts/crosscheck.py` 与两个参照本比对，再按[底本与核对](SOURCES.md)的流程处理差异。

## 生成与发布

本地需要 Make、Pandoc 和 Node.js。执行 `make test` 生成网页，并运行全部检查。直接用浏览器打开 `docs/index.html` 即可预览。

内容和布局先在本地预览，等读者确认后再推送。推送更新至 `main` 后，GitHub Actions 从 Markdown 重新生成站点，测试通过即发布到 GitHub Pages。构建和发布记录见仓库 Actions 页的 “Publish reading site”。
