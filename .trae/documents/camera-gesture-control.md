# Context

当前 ARCANA 已具备完整的选牌、提问、洗牌、抽牌和中文解读流程。用户希望新增可选的摄像头手势控制，在设置中提供开关和分场景教学，并通过左右挥动切换牌组、捏合确认、握拳抽牌。功能必须默认关闭，不上传画面，且不破坏现有鼠标、触控、键盘及无 WebGL 降级路径。

方案采用 Google MediaPipe Hand Landmarker 的 21 点本地推理，通过动态加载 `@mediapipe/tasks-vision`、同源 wasm 和模型实现；不使用运行时 CDN。官方文档说明 VIDEO 模式的 `detectForVideo()` 适合视频帧，模型输出归一化 landmarks。浏览器摄像头仅在用户开启后通过 `getUserMedia` 申请权限。

## 手势与场景约束

- 画面镜像显示，朝画面左挥：下一牌组；朝画面右挥：上一牌组。
- 拇指与食指捏合：选牌页确认进入；提问页开始洗牌（问题仍可留空）。
- 张开到手握成拳：抽牌页调用已有 `drawRandom()`，随机抽下一张，3D 与静态模式一致。
- 洗牌、解读、设置弹窗和首屏未就绪时不触发动作；问题输入框聚焦时不触发。
- 候选动作需多帧确认，识别后锁存，要求释放或回到中性姿态，并设置冷却；阶段变化时清空运动轨迹，避免跨场景连发。

## 实现步骤

1. **资源与持久化**
   - 安装并锁定 `@mediapipe/tasks-vision`，将同版本 wasm 和 `hand_landmarker.task` 放入本地静态资源目录，记录来源与许可证。
   - 扩展 `src/store/useSettingsStore.ts`：`gestureEnabled` 默认 `false`，完整保存 shuffle 与 gesture 字段，恢复默认时同时关闭手势；兼容旧持久化数据。

2. **纯手势与业务映射**
   - 新增 `src/gestures/handGestures.ts`：从归一化 landmarks 计算捏合距离、伸指/握拳、镜像掌心和短时位移，提供可测试的多帧状态机，输出 `swipe-left / swipe-right / pinch / grip`。
   - 新增 `src/gestures/gestureActions.ts`：定义当前场景教学文案及动作门控，复用 `useReadingStore` 的 `setActiveDeck / requestEnterDeck / beginShuffle / drawRandom`，不重写业务规则。

3. **摄像头生命周期**
   - 新增 `src/hooks/useGestureController.ts`：动态加载推理器，单摄像头、无音轨、640×480 理想分辨率；以约 12–15fps 调用 `detectForVideo()`，跳过重复帧并限制 UI 状态更新频率。
   - 用递增 session 和 disposed 标记处理快速开关、重试、卸载及异步模型/权限迟到；清理 RAF、暂停 video、解绑 `srcObject`、停止所有 tracks、关闭 landmarker。
   - 最新回调和暂停条件放 ref，初始化仅由开关和重试驱动，避免 App 重渲染不断重启摄像头。

4. **设置与 HUD**
   - 扩展 `SettingsCenter.tsx`：增加手势控制开关、权限/模型/设备状态、重试、隐私说明及选牌/提问/抽牌图示教学；沿用现有焦点圈、Esc 和遮罩行为。
   - 新增可折叠 `GestureHUD`：显示镜像视频预览、识别状态、当前场景手势提示和动作反馈；不遮挡牌面、不抢焦点，错误时仍保留常规操作。
   - 在 `App.tsx` 统一连接设置、控制器、启动门、`settingsOpen`、`previousDeck/nextDeck` 和当前阶段；补充响应式及减少动态效果样式。

5. **测试与验证**
   - 单元测试覆盖 landmarks 姿态、左右方向、连续帧、释放重武装、冷却、无手恢复和阶段映射。
   - 覆盖设置保存/旧数据迁移/恢复默认；控制器快速开关、权限拒绝、异步迟到流、卸载清理和重试。
   - 浏览器验证摄像头授权、同源 wasm/model 请求、设置教学、完整手势流程、无摄像头及无权限时降级；检查控制台、横向溢出和桌面/移动布局。
   - 运行 `npm run verify`，确认原有测试和构建全部通过。本轮不自动提交或推送。
