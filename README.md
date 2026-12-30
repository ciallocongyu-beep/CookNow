# 有啥吃啥

一款不用登录的离线家常菜工具。从手边的原料里选一道菜，按用料表备菜，边看步骤边做饭。

**0.3.0 体验版** · 简体中文 · Android 和单文件网页 · 无大模型、无后端、无广告

<p>
  <img src="docs/screens/home.png" width="24%" alt="打开首页">
  <img src="docs/screens/new.png" width="24%" alt="浏览新增菜谱">
  <img src="docs/screens/dish.png" width="24%" alt="抽到番茄炒蛋">
  <img src="docs/screens/source.png" width="24%" alt="核对文字做法来源">
</p>

[下载 Android 体验包](https://github.com/ciallocongyu-beep/CookNow/releases/download/v0.3.0/CookNow-0.3.0.apk) · [下载电脑离线网页](https://github.com/ciallocongyu-beep/CookNow/releases/download/v0.3.0/CookNow-0.3.0.html) · [版本说明和校验值](https://github.com/ciallocongyu-beep/CookNow/releases/tag/v0.3.0)

## 看文字，也能跟着视频做

129 道菜都有 2～3 位不同 UP 主的做法，共 [264 条 B 站视频](docs/视频索引.md)。在菜谱中点「就吃它」，步骤下方可见视频标题、UP 主、时长和做法提示。点卡片右下角的「···」能查看抽查时间点、复制链接或隐藏视频。

<p>
  <img src="docs/screens/steps.png" width="30%" alt="有文字来源的做法步骤">
  <img src="docs/screens/guide.png" width="30%" alt="对照两位 UP 主的做法">
  <img src="docs/screens/segments.png" width="30%" alt="跳转到抽查过的片段">
</p>

本版按视频详情和播放器画面抽查了每条教程，记录了 792 个时间点。标为「变体」的卡片会提示用料或做法差别，例如金针菇汤的视频分别以鸡蛋、番茄搭配。请按实际需要选择。若有过敏设置，所有视频都会隐藏。选择忌口后，只显示能用简介初步核对的条目。

## 每道菜都能追溯到原配方

共收录 129 道菜。原有 54 道重新核对，新增 75 道。打开[文字做法参考索引](docs/文字做法参考.md)，可逐道查找文章、作者和参考位置。应用内点击「参考资料」或「文字做法参考」，可查看整理说明、复制链接或打开原文。

- 81 道参考固定版本的 HowToCook，48 道参考美食天下作者公开发布的配方。用量和步骤按来源重新整理。原文出现范围或模糊量时保留，缺少用量的写「未注明」。部分配方省略可选配料，并标明关键调整。
- 116 个步骤支持倒计时。原文只写时间范围时不取中值。限时筛选不包含总时间无法可靠估计的 18 道菜。
- 在「全部菜谱」里切换「本次上新」「有视频」或按菜类浏览。搜索支持食材别名、菜名、原文标题、来源和作者。外部视频独立收录，和文字配方可能有差异。

## 试做一道菜

1. 选「番茄」「鸡蛋」「土豆」，或输入「西红柿 鸡蛋 洋芋」按回车。食材数量不参与匹配。
2. 点已选的「番茄」名称可设为必用。在「忌口与偏好」选葱，然后点确定。油、盐默认常备，可以取消。
3. 点「今天吃什么？」抽一道菜，或点可做数量自己选。只有一道符合时不会悄悄放宽限制。
4. 点「就吃它」，向下看做法与视频。点步骤或「开始跟做」进入大字模式，按需要启动倒计时。
5. 点「做完了」确认后才记入历史。跟做途中可以退出再继续。换一道只影响本轮，不会写入历史。

没有输入食材时可以浏览全部、看 15 分钟快手菜或确认后随缘抽取。「顺路买点」列出只差一两样的菜，点已经买到的食材可加入现有清单。

## 数据与隐私

- 内置 129 道菜、150 种食材与调料、464 个步骤。全库有 264 条独立的 B 站视频链接。菜谱、插画和操作逻辑都在本地。浏览器和 Android 各自保存数据，彼此不自动同步。
- 忌口、过敏原、厨具、口味、耗时和难度会影响结果。常备材料不会绕过忌口。「仅这顿」的限制在做完或重新启动时清除，需要长期保留请选「以后都避开」。本机的收藏、历史等可在设置里分别清除。
- 算法按原料种类过滤，不知道真实份量、品牌配方、过敏原污染或设备情况。过敏设置采用保守排除并隐藏站外视频，不能保证安全。实际操作请核对每件产品的配料和交叉接触风险。
- 点原文或视频时才会尝试由外部应用打开。部分视频标题已精简，缩略图为自制示意，链接可能失效。未逐条看完整视频，未逐道烹饪验证。计时结束后需检查熟度，切换后台或关屏时不保证响铃。
- 与 0.1.0、0.2.0 共用本机存储键。旧版收藏、隐藏、历史与长期偏好按原编号保留。从 0.1.0 升级时，因配方版本变化，未完的跟做会从该菜第一步开始并取消旧计时。0.2.0 的菜谱版本未变。
- 目前不做库存扣减、多人套餐、自动营养分析或云端同步。无自建服务器，不上传个人数据。清除应用数据、卸载或切换浏览器及文件路径可能使本地记录不可用。

## 本地构建

推荐 Node.js 22 或 24，普通构建仅使用 Node 内置模块，无需安装 npm 依赖。以下命令均在仓库根目录运行。

```sh
node tools/verify-sources.mjs
node tools/videos.mjs
node --test tests/rules.test.mjs
node tools/build.mjs
```

双击生成的 `dist/CookNow.html` 即可离线使用。也可以将整个 `dist/site` 放在静态站点目录。不要单独打开模板 `web/index.html`。手机上建议使用 APK，系统文件预览器可能不执行 JavaScript。

### Android

Windows 需有 JDK 17、Node.js、Android SDK 平台 36 和 Build Tools 35.0.0。把 Java 和 Node 加入当前终端的 PATH，设置 ANDROID_HOME，或显式提供工具目录。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/android.ps1
```

输出为 `dist/CookNow.apk`。自定义路径可用参数 `-BuildTools` 和 `-AndroidJar`。默认构建在 `.local` 生成仅用于调试的预览签名并复用，不能拿默认测试密钥作正式发布。正式发布需要自己保管的独立密钥，通过 `-KeyStore` 和环境变量 `COOK_KEY_PASSWORD` 指定。不同签名无法直接覆盖安装，请事先考虑本地记录。

支持的最低平台声明为 Android 8.0，界面需要近期的 Android System WebView。应用通过本地 HTTPS 地址拦截读取 APK 内资源，未申请联网权限。参考原文和外部视频使用系统应用打开。

## 目录与验证

| 路径 | 内容 |
| --- | --- |
| web/app.js 和 web/style.css | 页面、输入、弹窗、计时器与本地状态 |
| web/rules.js | 无副作用的匹配逻辑和抽取权重 |
| content/dishes | 一道菜一个 JSON 文件，编号不随名称改变 |
| content/ingredients.json | 食材词典、别名、歧义和插画索引 |
| content/references.json | 复核用的来源、份量、用量与计时清单 |
| content/videos.json | 按菜谱编号分组的外部视频 |
| tools/build.mjs | 校验并生成离线网页和安卓本地资源 |
| android | 本地 WebView 外壳、返回键、常亮和外部链接 |
| tests | 数据规则、浏览器流程、Robolectric 模拟测试 |

可选浏览器测试需要已安装的 Edge 和可由 Node 解析的 Playwright。先运行构建，再运行 `node tests/browser.cjs` 和 `node tests/catalog-browser.cjs`。详情见[验证记录](docs/验证记录.md)。

## 贡献与许可

欢迎通过 [Issues](https://github.com/ciallocongyu-beep/CookNow/issues) 推荐教程或提交纠错。请先阅读[内容贡献指南](CONTRIBUTING.md)，附上对应菜名、来源链接和关键时间点。

程序代码使用 [MIT 许可](LICENSE)。菜谱文字、数据、插画、界面截图和第三方素材不包含在代码许可内。详见[内容与第三方许可说明](CONTENT.md)和[来源与发布说明](docs/来源与发布.md)。
