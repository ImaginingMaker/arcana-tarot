# ARCANA · 古籍塔罗

一个以 React + Three.js（React Three Fiber）构建的 3D 古籍塔罗占卜体验。  
从五套公有领域的权威历史牌组中选择一套，写下问题，经历星盘洗牌、扇面抽牌，获得中文牌阵解读。

**在线体验**：https://tarot.nanoc.work（备用：https://arcana-tarot-neon.vercel.app）

**源码仓库**：https://github.com/ImaginingMaker/arcana-tarot

## 功能亮点

- **五套历史牌组**：莱德-韦特-史密斯（1909）、马赛塔罗、维维尔塔罗（约 1650）、索拉布斯卡（1491）、维斯康提-斯福尔扎（约 1450–1470，存世 73 张）。
- **完整流程**：选牌组 → 提问与选牌阵（单张指引 / 时间之流 / 凯尔特十字）→ 星环洗牌 → 3D 扇面抽牌（含逆位）→ 中文解读卷轴。
- **设置中心**：右上角设置入口提供四种 3D 洗牌动画风格（星盘双环 / 双流瀑布 / 银河旋涡 / 古典展扇），选择即时保存在当前浏览器，并于下一次洗牌生效。
- **抽牌悬停提示**：抽牌后可把鼠标移到 3D 牌面上，牌面会抬升发光并动画放大，底部浮出牌位、牌名与正逆位提示。
- **抽牌反馈与牌阵放大**：每次抽牌（点击、随机代抽或手势）底部即时显示「第 N 张 · 牌位」、牌名与正逆位；解读阶段点击牌阵中的牌会显示序号并推近镜头放大整个牌阵，再点一次、点击空白处或按 Esc 还原，也可通过「放大牌阵」按钮切换。
- **可选摄像头手势**：首次访问默认关闭，之后沿用当前浏览器保存的开关状态。页面可见后才申请摄像头权限；开启后显示分场景引导，主动展开预览后可在左下角看到画面。左右挥动切换牌组、捏合确认/洗牌、握拳随机抽牌；多帧确认与释放重武装避免连发，MediaPipe 在专用 Worker 中本地推理，不录音、不保存、不上传。
- **好读的解读**：解读面板先给出整体结论（牌位叙事、正逆位、大牌比例、元素分布与经典牌对），每张牌默认只显示一句日常化简读；点击「查看详细解读」再展开画面象征、牌意展开、可执行的一小步与留给自己的问题。
- **线性牌组轮播**：不循环、不交换首尾槽位；带质量的弹簧动画、行进中的卡牌惯性后仰/抬升、镜头后拉与回压，落定有厚重感。
- **3D 渲染**：自定义卡片几何、程序化星盘纹理、金色尘埃、Bloom 后处理、动态镜头与进牌动画。
- **移动端优先**：触摸滑动切换牌组；解读抽屉默认折叠不遮挡牌阵；支持查看逆位牌大图；安全区与可视视口适配（软键盘弹出时保持输入面板可操作）；按设备降级 DPR / 粒子 / 后处理。
- **首屏资源门控与懒加载**：首屏仅加载 5 张必要封面、字体与 3D 星盘，显示真实进度后才淡出；进入牌组只取共享牌背，抽中后按需加载对应正面；大图异步解码，失败可单张重试。
- **移动端清晰度策略**：手机上 3D 画布以最高 2.5x DPR 渲染，开启抗锯齿并关闭 Bloom；所有牌面与封面由 1086×1862 等原始扫描按原图上限输出为最高 1862px 高度的 WebP（q90，低清源片不强行放大），3D 纹理与 HTML 大图共用同一高清源；5 张封面首屏常驻解码复用，其余正面牌图仅在抽中时请求。
- **无 WebGL 降级**：浏览器不支持 3D 时仍可通过 78 张牌背选择、抽牌并阅读完整解读。
- **工程化**：TypeScript 严格模式、Vite 8、Vitest + Testing Library（35 个测试文件 / 212 个用例）、Biome 规范检查、一键 `npm run verify`。

## 技术栈

| 层次 | 选型 |
| --- | --- |
| 构建 | Vite 8 + React 19 + TypeScript 7 |
| 3D | three 0.187 · @react-three/fiber 9 · @react-three/drei 10 · @react-three/postprocessing 3 · postprocessing 6 |
| 状态 | zustand 5 |
| 字体 | @fontsource/cinzel · @fontsource/cormorant-garamond（本地打包 Latin 子集） |
| 样式 | 自建 CSS 设计令牌（tokens / base / overlays） |
| 本地手势识别 | @mediapipe/tasks-vision 1.5.0 · Hand Landmarker（21 点，同源 wasm / 模型） |
| 测试与规范 | Vitest 5 · @testing-library/react · jsdom · @vitest/coverage-v8 · Biome 2 · json5 |

## 目录结构

```text
arcana/
├── public/decks/                 # 生成的 WebP 牌图（cards/、cover、back）
├── public/mediapipe/             # 本地 MediaPipe wasm 与 Apache-2.0 许可证
├── public/models/                # Hand Landmarker 本地模型
├── scripts/prepare-decks.py      # 牌图与牌组元数据生成脚本（Pillow + JSON5 静态解析）
├── src/
│   ├── components/ui/            # 各阶段覆盖层（选牌、提问、洗牌、抽牌、解读）与启动门控
│   ├── data/                     # 牌组元数据、牌阵、洗牌风格定义、中文简读 / 详解数据
│   ├── gestures/                 # 21 点手势状态机、动作映射、Worker 推理与帧转让
│   ├── hooks/                    # 首屏资源、按需牌面、摄像头生命周期、媒体查询、触控
│   ├── lib/                      # 数学、加密随机与牌阵总论生成
│   ├── store/                    # 占卜状态机与持久化设置（选牌→提问→洗牌→抽牌→解读）
│   ├── styles/                   # 设计令牌与样式
│   ├── three/                    # Canvas、场景、牌面网格、镜头、程序化纹理、连续轮播弹簧
│   └── test/                     # Vitest 环境与辅助
└── vitest.config.ts
```

## 本地运行

```bash
cd arcana
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # 生产构建（tsc -b + vite build）
npm run preview    # 预览生产构建
npm run verify     # lint + format + typecheck + test + build
npm run prepare:decks  # 重新从 引用/ 素材生成牌图与元数据（需本地存在参考仓库）
```

部署到 Vercel 时，项目 **Root Directory** 选择 `arcana`，Framework Preset 为 Vite，构建命令 `npm run build`，输出目录 `dist`。`vercel.json` 为带哈希的静态资源设置一年 immutable 缓存，为 `/decks/` 牌图及 `/models/`、`/mediapipe/` 手势资源设置一天浏览器缓存与七天 CDN 缓存（含 stale-while-revalidate）。摄像头 API 仅在 HTTPS 或 localhost 下可用；模型和 wasm 在开启手势后按需加载。

## 素材与资源来源

### 塔罗牌面（Public Domain）

牌面原始扫描均来自公有领域馆藏 / Wikimedia Commons，通过开源整理仓库 [mixvlad/TarotCards](https://github.com/mixvlad/TarotCards) 获取，并由 `scripts/prepare-decks.py` 从原始扫描转换为最高 1862px 高度的 WebP（q90；低清源片保留原始尺寸，不强行放大）。

| 牌组 | 目录 | 张数 | 历史来源 | 原始采集 | 许可 |
| --- | --- | --- | --- | --- | --- |
| 莱德-韦特-史密斯塔罗 Rider–Waite–Smith（1909） | `public/decks/rider-waite` | 78 + 2 牌背 | 伦敦 Rider & Company；Pamela Colman Smith 绘，Arthur Edward Waite 构思 | Wikimedia Commons · Geldard RWS scans | Public Domain · PD-old-70 |
| 马赛塔罗 Tarot de Marseille | `public/decks/marseille` | 78 | 17–18 世纪法国马赛传统 | Wikimedia Commons · Tarot de Marseille | Public Domain |
| 维维尔塔罗 Tarot de Viéville（约 1650） | `public/decks/vieville` | 78 + 牌背 | 巴黎 Jacques Viéville | Bibliothèque nationale de France · Gallica | Public Domain |
| 索拉布斯卡塔罗 Sola Busca（1491） | `public/decks/sola-busca` | 78 | 文艺复兴意大利 | Wikimedia Commons · Sola Busca | Public Domain |
| 维斯康提-斯福尔扎塔罗 Visconti-Sforza（约 1450–1470） | `public/decks/visconti-sforza` | 73（存世缺 5 张：恶魔、高塔、星币骑士、宝剑三、圣杯国王） | 米兰 Bembo 工坊 | Wikimedia Commons · Visconti-Sforza（D. Madore scans） | Public Domain |

- 牌背：莱德-韦特与维维尔使用原牌扫描牌背（`Cover_Rare.jpg` / `Cover.jpg`）；马赛、索拉布斯卡、维斯康提-斯福尔扎因无原版牌背扫描，由 `scripts/prepare-decks.py` 程序化绘制暗金占星纹样。
- 牌组元数据集中定义在 `arcana/src/data/decks.ts`，运行时展示的典藏来源与许可也来自该文件。

### 中文牌义

- 运行时展示的全部中文文案均由本项目重新编写：78 张牌正逆位的「简读 / 牌意展开 / 可以怎么做 / 留给自己的问题」保存在 `arcana/src/data/readingNotes/`，78 张牌的「画面与象征」保存在 `arcana/src/data/cardImagery.zh.json`，牌阵总论由 `arcana/src/lib/readingSummary.ts` 依据实际抽牌结果按固定规则生成，不调用外部 AI 服务。
- 编写时参考了 A. E. Waite《The Pictorial Key to the Tarot》（公有领域，`引用/tarot-api` 收录）的经典图像与牌义框架、`引用/tarot-waite.skill` 的牌阵解读与组合逻辑，以及 `引用/tarot-skill` 的日常化表达结构；未在运行时复制或打包上述参考仓库的牌义正文。`scripts/prepare-decks.py` 仅在素材准备阶段读取本地参考牌名与编号。
- 非韦特牌组的牌义按对应原型参照韦特体系，界面会展示对应声明；索拉布斯卡大阿卡纳为独特图像体系，不作牌义映射。

### 英文牌义与调研参考

本项目调研阶段收集的开源塔罗项目（保存在本地 `引用/`，不随仓库提交）：

- [ekelen/tarot-api](https://github.com/ekelen/tarot-api)：Waite《The Pictorial Key to the Tarot》英文牌义参考
- [metabismuth/tarot-json](https://github.com/metabismuth/tarot-json)、[searge/tarot](https://github.com/searge/tarot)：早期 RWS 数据集与图像参考
- [mixvlad/TarotCards](https://github.com/mixvlad/TarotCards)：本项目牌面素材的实际来源（MIT / 牌图公有领域）
- [strawberrynine/tarot-archive](https://github.com/strawberrynine/tarot-archive)：早期中文牌义结构调研参考（运行时不再使用其文本）
- [daman-ovo-0404/tarot-skill](https://github.com/daman-ovo-0404/tarot-skill)、[nonebot 塔罗插件](https://github.com/MinatoAquaCrews/nonebot_plugin_tarot)：牌阵结构、日常化简读语气与反思问题设计参考（未直接复制其受限插画）

### 摄像头手势推理

- **MediaPipe Tasks Vision 1.5.0** 与 **Hand Landmarker Full（float16）**：均使用 Apache-2.0 许可证。运行时库通过 npm 安装，wasm 与许可证固化在 `public/mediapipe/`，[官方模型](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full) 固化在 `public/models/hand_landmarker.task`，运行时不访问 CDN。
- 镜像摄像头画面**默认收起**，只在用户主动展开后显示；视频只在内存中用于本地推理，不录音、不保存画面或 landmarks，也不上传。关闭开关、离开页面或卸载时会停止媒体轨道并释放推理器。
- MediaPipe 在专用 Worker 中执行，主线程只捕获并转让 VideoFrame，采用单路在途请求，Worker 始终在 finally 中关闭帧；同源 WASM 通过 Blob ESM 加载以兼容 Vite / 生产构建，GPU 不可用时自动回退 CPU。
- 挥动方向按镜像坐标计算，捏合和握拳由 21 点相对位置识别，需连续多帧确认；每次动作后要求释放或回到中性姿态。设置、文字输入、洗牌和解读阶段不会触发业务动作。

### 字体

- **Cinzel** —— Natanael Gama，SIL Open Font License 1.1（`@fontsource/cinzel`）
- **Cormorant Garamond** —— Christian Thalmann，SIL Open Font License 1.1（`@fontsource/cormorant-garamond`）
- 中文回退使用系统宋体 / 衬线字体，不打包中文字体文件。

### 开源依赖

React、React DOM、Vite、TypeScript、three.js、@react-three/fiber、@react-three/drei、@react-three/postprocessing、postprocessing、zustand、@mediapipe/tasks-vision、@fontsource/*、Vitest、@testing-library/*、jsdom、Biome、json5 等，均遵循各自 MIT / Apache-2.0 / Zlib / OFL 许可。

## 视觉与音频素材说明

- 星盘、金色尘埃、光晕、程序化牌背均由代码实时生成（`src/three/proceduralTextures.ts`、`proceduralTextures.ts` 与 `scripts/prepare-decks.py`），无额外版权素材。
- 本项目未打包音频文件。

## 免责声明

塔罗牌义与解读仅供自省与文化娱乐，不构成医疗、法律、财务或心理治疗建议。历史牌组画面属于公有领域；中文解读为本项目在经典图像与牌义框架基础上重新编写。
