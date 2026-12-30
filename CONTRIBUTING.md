# 内容贡献指南

修正或增加一道菜时，请提供能打开到具体配方的文章链接、原题和署名。个人试做记录可以作为补充。请勿提交私人健康信息、账号凭据、原站图片或转载全文。

## 整理配方

1. 参考[番茄炒蛋](content/dishes/r01.json)和[土豆炒蛋](content/dishes/r02.json)。新菜使用未占用的编号，文件名与 `id` 一致。纠错保留原编号。变更步骤顺序、计时或用量时增加菜谱自身的 `revision`，以免误接旧版跟做进度。
2. `source` 写明 `site`、`title`、`author`、`url`。HowToCook 条目另附提交号、原始路径和 Git blob 编号。美食天下条目请链接有作者和步骤的文章页。用 `source.note` 交代换算、来源差异或重要取舍。接入新来源时同步更新构建检查、Android 外链规则及测试。
3. `portion` 写清原配方份量。原文只给一组材料，未交代人数的，标为「原配方」。`minutes` 为可据原文合理采用的总耗时。仅有区间时用上限筛选，另在 `timeLabel` 写出区间。无法确定总时长时填 `null`，另写简短提示。不要用单个计时器代替总用时。
4. `ingredients` 列出实际采用的全部主辅料和调料。每个对象只含标准食材名 `name` 和含单位的用量字符串 `quantity`。保留「少许」「适量」和范围，未给用量则写「未注明」。分次用料列总量，并在步骤里说明。水不参与库存匹配。
5. 每步提供 `title`、`text` 和 `uses`。原文有明确计时且步骤中写出该时长时，才可加正整数 `seconds`。时间范围、火候描述或等待程序结束，不主动补出精确秒数。不要拿计时结束作为食物熟透的依据。
6. `tools` 列出可选的主厨具。还需另一件厨具时用 `alsoNeeds` 并在文中说明。`level` 取 1、2、3，依次对应简单、中等、困难。按实际切配、火候和工序判断，另填 `levelReason` 说明这道菜的具体难点，不含句末标点。少切配、基本无需控火的归简单，分步处理和常规煎炒归中等，复杂刀工、炒糖色、复炸、包馅整形等归困难。单纯等待时间不提高难度。分类和口味与页面筛选项保持一致。
7. 扩充原料时同步维护 `content/ingredients.json`、`web/rules.js` 的忌口和过敏映射、插画与别名。部位和干鲜品不能随意互换。现有成品图对应 1 至 200 号。`plates-i` 的最后四格是厨具。新增菜需补充图集、`plate()` 的映射与构建范围。发版时还要检查 `本次上新` 的筛选范围。
8. 逐项核对文章、用量、转换依据与步骤后，更新 [references.json](content/references.json) 和[文字做法参考索引](docs/文字做法参考.md)。校验文件只能帮助发现未经同步的修改。请勿在构建时用菜谱自动覆盖核对表。

## 视频与来源

每条视频填写 BV 号、可辨识的标题、UP 主、秒数、核对日期、至少三个递增的抽查时间点，以及自己写的做法提示。按视频详情对照菜名和原料，再到播放器查看制作过程。不要用试吃、带货、成品混剪或其他菜来凑数量。明显的配料、厨具或做法变化要加 `variant: true` 并标明差异。每道菜收录 2 至 3 条不同 UP 主的教程，全库 BV 号去重。只核对题材时用 `scope: "topic"`，不凭印象声明配料。有公开简介可核对时才能用 `"description"`，并列明额外用料 `extras`。若提供起始位置，请核对视频时长。原片和封面不随项目打包。完成核查后执行 `node tools/videos.mjs --write` 同步[视频索引](docs/视频索引.md)。

## 提交前检查

```sh
node tools/verify-sources.mjs
node tools/videos.mjs
node --test tests/rules.test.mjs
node tools/build.mjs
```

解压对应提交的 [HowToCook 源文件](https://github.com/Anduin2017/HowToCook/tree/7263e6ed9a0defd0227151532afbd09a5cffa458)，保留原始换行，执行 `node tools/verify-sources.mjs <目录>` 可以复核本地原文件的 Git 编号。网页类来源要另行打开文章核对。任何自动检查都不能代替内容审阅。

修改界面后运行 `node tests/browser.cjs`、`node tests/modes.cjs`、`node tests/feedback.cjs` 和 `node tests/catalog-browser.cjs`。菜库数量变化时，请一并核对新版分类、视频覆盖和来源计数断言。测试环境见 [README](README.md)。
