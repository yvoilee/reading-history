# 史籍共读

历史文献的逐篇阅读与解读，从《资治通鉴》开始。[在线阅读](https://yvoilee.github.io/reading-history/) · [卷一《周纪一》源文稿](books/tongjian/juan-001/juan-001.md)

每节对应《资治通鉴》的一整卷。卷内保留繁体正文、纪年和底本校注，附逐段译文。卷末专题各有独立页面，列出所据史料，并链接回相关原文。

页首可切换简体与繁體，首次打开采用繁體，同一浏览器会记住选择。简体原文为自动转换的阅读文本，繁體模式保留底本用字。转换在浏览器本地完成，使用随站点分发的 [opencc-js 1.4.2](https://github.com/nk2028/opencc-js)，授权文件位于 `site/assets/vendor/opencc/`。

## 目录结构

- `books/`：书目与文稿。`catalogue.json` 登记分类、书名、开卷和卷次。每部书一个目录，开卷介绍放在其中；每卷再各占一个子目录，卷稿与该卷的专题放在一起。
- `site/`：站点源文件。`index.md` 是书目首页，`template.html` 是共用版式，`assets/` 存放样式、脚本和随站点分发的第三方文件。
- `scripts/`、`tests/`：构建脚本与检查。
- `docs/`：`make` 生成的网页，不手工编辑，也不纳入版本管理。

## 增补篇目

开卷简介、逐段译注和卷末专题各有用途。选题方法、史料引用原则与卷一选题记录见[史籍共读编写指南](books/README.md)。

专题与所属卷稿放在同一目录，使用 `feature-卷号-主题.md` 命名，例如 `books/tongjian/juan-001/feature-001-jinyang.md`。构建时会自动生成同名网页；在对应卷的 `{#guide}` 下写入标题链接和一句引题。

书目按分类、书名、开卷、卷次组织，登记在 `books/catalogue.json`。每卷使用独立目录，例如 `books/tongjian/juan-001/`，卷稿为其中的 `juan-001.md`。在正文 `{#original}` 和解读 `{#guide}` 之间，用三级标题标记君王、四级标题标记纪年，为标题设置稳定标识，如 `{#year-403}`。构建时从这些标题生成全站导航。核对整卷后，将卷登记到书目，在 `site/index.md` 添加整卷入口。

网页与源文稿同名，一律平铺生成到 `docs/`，所以文稿之间按文件名链接即可，如 `juan-001.html`。

新增一卷时，可用 `scripts/wikisource.py` 从维基文库的维基文本生成卷稿骨架：`skeleton` 子命令照录原文和校刊记，并在每段旁留下译文位置；逐段补好译文后，用 `merge` 合入。原文不经过手工转写。

## 生成与发布

本地需要 Make、Pandoc 和 Node.js。执行 `make test` 生成网页并检查目录链接及首卷出处。直接用浏览器打开 `docs/index.html` 即可预览。

内容和布局先在本地预览，等读者确认后再推送。推送更新至 `main` 后，GitHub Actions 从 Markdown 重新生成站点，测试通过即发布到 GitHub Pages。构建和发布记录见仓库 Actions 页的 “Publish reading site”。
