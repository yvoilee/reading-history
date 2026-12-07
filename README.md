# 史籍共读

历史文献的逐篇阅读与解读，从《资治通鉴》开始。[在线阅读](https://yvoilee.github.io/reading-history/) · [卷一《周纪一》源文稿](juan-001.md)

每篇保留一段繁体原文，附断句提示、白话解读和一个可以记进读书笔记的问题。引文出处列在卷末。

## 增补篇目

编辑对应的 `juan-001.md` 等卷文件，给新章节设置稳定的标识，例如 `{#appointment}`，并在 `index.md` 增加目录链接。书目中的网页链接采用相对路径，适用于 GitHub 项目站点。

## 生成与发布

本地需要 Make、Pandoc 和 Node.js。执行 `make test` 生成网页并检查目录链接及首卷出处。直接用浏览器打开 `docs/index.html` 即可预览。

推送更新至 `main` 后，GitHub Actions 从 Markdown 重新生成站点，测试通过即发布到 GitHub Pages。构建和发布记录见仓库 Actions 页的 “Publish reading site”。
