# ARCANA · 古籍塔罗

一个以 React + Three.js（React Three Fiber）构建的 3D 古籍塔罗占卜体验。  
从五套公有领域的权威历史牌组中选择一套，写下问题，经历星盘洗牌、扇面抽牌，获得中文牌阵解读。

**在线体验**：https://arcana-tarot-neon.vercel.app

**源码仓库**：https://github.com/ImaginingMaker/arcana-tarot

## 功能亮点

- **五套历史牌组**：莱德-韦特-史密斯（1909）、马赛塔罗、维维尔塔罗（约 1650）、索拉布斯卡（1491）、维斯康提-斯福尔扎（约 1450–1470，存世 73 张）。
- **完整流程**：选牌组 → 提问与选牌阵（单张指引 / 时间之流 / 凯尔特十字）→ 星环洗牌 → 3D 扇面抽牌（含逆位）→ 中文解读卷轴。
- **线性牌组轮播**：不循环、不交换首尾槽位；带质量的弹簧动画、行进中的卡牌惯性后仰/抬升、镜头后拉与回压，落定有厚重感。
- **3D 渲染**：自定义卡片几何、程序化星盘纹理、金色尘埃、Bloom 后处理、动态镜头与进牌动画。
- **移动端优先**：触摸滑动切换牌组；解读抽屉默认折叠不遮挡牌阵；支持查看逆位牌大图；安全区适配；按设备降级 DPR / 粒子 / 后处理。
- **首屏资源门控与懒加载**：首屏仅加载 5 张必要封面、字体与 3D 星盘，显示真实进度后才淡出；进入牌组只取共享牌背，抽中后按需加载对应正面；大图异步解码，失败可单张重试。
- **移动端清晰度策略**：手机上 3D 画布以最高 2.5x DPR 渲染，开启抗锯齿并关闭 Bloom；所有牌面与封面由 1086×1862 等原始扫描按原图上限输出为最高 1862px 高度的 WebP（q90，低清源片不强行放大），3D 纹理与 HTML 大图共用同一高清源；5 张封面首屏常驻解码复用，其余正面牌图仅在抽中时请求。
- **无 WebGL 降级**：浏览器不支持 3D 时仍可通过 78 张牌背选择、抽牌并阅读完整解读。
- **工程化**：TypeScript 严格模式、Vite 8、Vitest + Testing Library（21 个测试文件 / 142 个用例）、Biome 规范检查、一键 `npm run verify`。

## 技术栈

| 层次 | 选型 |
| --- | --- |
| 构建 | Vite 8 + React 19 + TypeScript 7 |
| 3D | three 0.187 · @react-three/fiber 9 · @react-three/drei 10 · @react-three/postprocessing 3 · postprocessing 6 |
| 状态 | zustand 5 |
| 字体 | @fontsource/cinzel · @fontsource/cormorant-garamond（本地打包 Latin 子集） |
| 样式 | 自建 CSS 设计令牌（tokens / base / overlays） |
| 测试与规范 | Vitest 5 · @testing-library/react · jsdom · @vitest/coverage-v8 · Biome 2 · json5 |

## 目录结构

```text
arcana/
├── public/decks/                 # 生成的 WebP 牌图（cards/、cover、back）
├── scripts/prepare-decks.py      # 牌图与中文牌义生成脚本（Pillow + JSON5 静态解析）
├── src/
│   ├── components/ui/            # 各阶段覆盖层（选牌、提问、洗牌、抽牌、解读）与启动门控
│   ├── data/                     # 牌组元数据、牌阵定义、生成的中文牌义
│   ├── hooks/                    # 首屏资源、按需牌面、媒体查询、手势、渲染分级
│   ├── lib/                      # 数学与加密随机工具
│   ├── store/                    # 占卜状态机（选牌→提问→洗牌→抽牌→解读）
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
npm run prepare:decks  # 重新从 引用/ 素材生成牌图与中文牌义（需本地存在参考仓库）
```

部署到 Vercel 时，项目 **Root Directory** 选择 `arcana`，Framework Preset 为 Vite，构建命令 `npm run build`，输出目录 `dist`。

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

- 78 张牌的正逆位关键词、牌义、建议、象征与学习提示来自开源仓库 [strawberrynine/tarot-archive](https://github.com/strawberrynine/tarot-archive) 的 `tarot-data.js`，经 `scripts/prepare-decks.py` 使用 JSON5 静态解析（不执行第三方 JavaScript）并校验后生成 `arcana/src/data/meanings.zh.json`。
- 该仓库未声明开源许可，本项目仅将其作为非商业参考资料；正式再分发或商用前请自行核实或替换文本。
- 非韦特牌组的牌义按对应原型参照韦特体系，界面会展示对应声明；索拉布斯卡大阿卡纳为独特图像体系，不作牌义映射。

### 英文牌义与调研参考

本项目调研阶段收集的开源塔罗项目（保存在本地 `引用/`，不随仓库提交）：

- [ekelen/tarot-api](https://github.com/ekelen/tarot-api)：Waite《The Pictorial Key to the Tarot》英文牌义参考
- [metabismuth/tarot-json](https://github.com/metabismuth/tarot-json)、[searge/tarot](https://github.com/searge/tarot)：早期 RWS 数据集与图像参考
- [mixvlad/TarotCards](https://github.com/mixvlad/TarotCards)：本项目牌面素材的实际来源（MIT / 牌图公有领域）
- [strawberrynine/tarot-archive](https://github.com/strawberrynine/tarot-archive)：本项目中文牌义的来源
- [daman-ovo-0404/tarot-skill](https://github.com/daman-ovo-0404/tarot-skill)、[nonebot 塔罗插件](https://github.com/MinatoAquaCrews/nonebot_plugin_tarot)：牌阵与中文解读结构参考（未直接复制其受限插画）

### 字体

- **Cinzel** —— Natanael Gama，SIL Open Font License 1.1（`@fontsource/cinzel`）
- **Cormorant Garamond** —— Christian Thalmann，SIL Open Font License 1.1（`@fontsource/cormorant-garamond`）
- 中文回退使用系统宋体 / 衬线字体，不打包中文字体文件。

### 开源依赖

React、React DOM、Vite、TypeScript、three.js、@react-three/fiber、@react-three/drei、@react-three/postprocessing、postprocessing、zustand、@fontsource/*、Vitest、@testing-library/*、jsdom、Biome、json5 等，均遵循各自 MIT / Apache-2.0 / Zlib / OFL 许可。

## 视觉与音频素材说明

- 星盘、金色尘埃、光晕、程序化牌背均由代码实时生成（`src/three/proceduralTextures.ts`、`proceduralTextures.ts` 与 `scripts/prepare-decks.py`），无额外版权素材。
- 本项目未打包音频文件。

## 免责声明

塔罗牌义与解读仅供自省与文化娱乐，不构成医疗、法律、财务或心理治疗建议。历史牌组画面属于公有领域；中文牌义文本版权归原整理者所有。