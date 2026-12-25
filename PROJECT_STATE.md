# PROJECT_STATE — MemePet（表情包桌宠游乐场）

> ⚠️ **2026-12-25 操作者指令：本项目已降级为 L1** —— 本白板停止维护，不登记 PROJECTS_INDEX.md，下文仅作历史留档。

> 最后更新：2026-12-24 | 当前状态：**v1.0.0 代码完成、单测全绿、exe 与 MSIX 已产出，待 Partner Center 保留名称并提交审核** | 最近执行 Agent：Coze Agent

## 1. 路径与仓库
- **工作区目录**：`E:\antigravity\MemePet`
- **核心规格文档**：主需求规格：[SPEC.md](./SPEC.md)；动作花活与玩具盒路线图：[ACTIONS_AND_PLAYBOX.md](./ACTIONS_AND_PLAYBOX.md)
- **GitHub 仓库**：`https://github.com/xjl261124-lgtm/MemePet`（已创建并推送）
- **统一商店打包仓**：`E:\antigravity\MicrosoftStore上架包`（`apps.config.json` 已新增 `id: memepet` 条目）
- **总表**：仍登记在 `E:\AgentHub\PENDING.md`，待操作者点头后合入 `PROJECTS_INDEX.md`（本会话未改动总表）

## 2. 已锁定的核心决定（不可违背）
- **应用定位与名字**：`MemePet`（中文：`MemePet 表情包桌宠游乐场`），Microsoft Store 6 号应用，8 国黄金语种默认 `en-US`。
- **视觉体系**：Playdate / Tactile Toy 实体潮流玩具盒风（暖奶油 `#FFFDF5` / 掌机炭黑 `#1C1B22`、`2px` 墨黑描边、`3px 3px 0` 硬偏移阴影、按压下陷按钮）。禁用 M3 与 Liquid Glass；`AboutModal` 不写死版本号。
- **免费与可选 Pro 策略**：v1.0 全量免费（`src/src/core/licenseGate.ts` 中 `FREE_LAUNCH = true`，预留 Pro 特性开关与 `FREE_PET_LIMIT = 3`）。
- **图像大小与形象一致性**：边缘泛洪去底（四边 BFS + 容差滑块 + 1px 羽化，不挖穿内部白色）→ 透明紧致裁剪（GIF/WebP 用 `ImageDecoder` 求多帧并集框）→ 等比视觉面积归一化（`sqrt(w*h) ≈ 76px`，钳制 `max<=96`、`min>=40`，极端长宽比时以 max 优先，避免单只宠物占满屏幕）。
- **版权安全红线**：仅内置 Ferris（CC0）、`vscode-pets` crab/fox/duck（MIT）、Go Gopher（CC BY 4.0）、Tux；`THIRD_PARTY_NOTICES.txt` 已写全并打进 MSIX 根目录。未内置任何商业商标二创图。
- **技术与审核红线**：双窗口（透明穿透桌宠窗 + 首启可见面板）、30Hz `GetCursorPos` 动态放行 `WS_EX_TRANSPARENT`、窗口顶边行走、全屏自动隐身、老板键 `Alt+Shift+M`、单实例、Hook 仅监听 `127.0.0.1:47891` 回环。

## 3. 本轮已完成（v1.0.0）
- **工程**：`src/`（Tauri v2 + React 19 + TS + Vite 6 + Vitest），`src-tauri/`（tauri 2.13.1 + tray-icon + single-instance + dialog，release 开 LTO）。
- **前端核心**：`core/`（i18n 8 语全量字典、state、bus 跨窗口广播、licenseGate、tauri 桥）、`importer/`（floodfill / normalize / library / pipeline）、`pet/`（engine 物理 + 行为插件 ground/aerial/interaction/reactions + renderer + PetWindow + sprites）。
- **Rust 后端**：`win_sense.rs`（窗口矩形/任务栏/全屏检测/点击穿透/热键/DWM 标题栏配色，纯 Win32 FFI 无额外 crate）、`hit_test.rs`（30ms 轮询命中放行 + cursor-pos 事件）、`agent_hook.rs`（127.0.0.1:47891 HTTP + 5 个单测）、`lib.rs`（5 个命令、托盘、几何轮询线程、热键线程、单实例）。
- **UI**：Tactile Toy 风面板 `ui/App.tsx` + `PetsTab` / `WorkshopTab` / `ToyboxTab` / `HookTab` / `SettingsTab` / `AboutModal`，`index.css`（浅色/深色双主题、硬阴影、按压反馈）。
- **图标**：`scripts/gen-icons.mjs` 纯 Node 生成 9 个图标（含 256 内嵌 ICO），产物在 `src/src-tauri/icons/`，`src/public/favicon.png` 同步。
- **测试**：Vitest 4 文件 28 用例全绿（floodfill 不挖穿内部白、normalize 钳制、i18n 8 语键对齐、engine 物理/边界/拖拽）；`cargo test` 5 用例全绿。
- **构建产物**：
  - `src/src-tauri/target/release/memepet.exe`（约 7.2 MB）
  - `out/memepet_1.0.0.0_x64.msix`（约 2.6 MB）
  - `out/screenshots/01_pets.png … 05_settings.png`（5 张 2160×1520 实机截图，从运行中的 WebView2 经 CDP 抓取）
- **上架材料**：`apps.config.json` 新增 `memepet`（`identityName: X-fn.MemePet-DesktopPetPhysicsPlayground`、`capabilities: ["privateNetworkClientServer"]`、8 语）；隐私页已推送到 `app-privacy` 仓（`MemePet/index.html`，hub 索引与 README 已补链接）；`out/STORE_LISTING_ASO.md` 追加第七节 MemePet 中英文案、关键词、审核备注。

## 4. 验证方式（可复现）
- `cd src && npx vitest run`（28 passed）
- `cd src/src-tauri && cargo test`（5 passed，需先 `call vcvars64.bat`）
- 实机运行验证：`$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9222"` 启动 exe → `node tmp/cdp-probe.mjs` 可查两个窗口（`?win=pet` 与主面板），桌宠画布 2880×1920 透明、任务栏位置有绘制像素；`curl http://127.0.0.1:47891/health` 返回 `{"ok":true,...}`，POST `/event` 返回 `{"ok":true}`。
- 截图复现：`node tmp/cdp-shots.mjs`（需先起 exe 并带 CDP 端口）。

## 5. 踩坑记录
- 本机 bash 工具会随调用结束回收子进程：GUI 只能在同一次调用里启动→探测→结束。
- 无 vcvars 时 `cargo` 报 `link.exe not found`：必须先 `call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"`。
- WebView2 的 DevTools 只在 `localhost:9222` 可达，`127.0.0.1:9222` 返回空。
- `scripts/gen-icons.mjs` 早期相对路径少一层（曾输出到 `E:\antigravity\src-tauri`），已修正为 `../src/src-tauri/icons`。
- `index.css` 末尾 `.code` 重复声明 `white-space: pre` 会覆盖前面的 `pre-wrap`，已删除重复项。
- 当前桌面处于锁屏/无 shell 状态，系统级截屏只能拿到蓝底锁屏，因此商店截图改为经 CDP 直接抓 WebView2 画面。

## 6. 下一步（上架操作，非代码）
- [ ] Partner Center 保留名称 `MemePet` 后，用真实 `Package/Identity/Name` 覆盖 `apps.config.json` 里的 `identityName`（当前为按命名规范预填的 `X-fn.MemePet-DesktopPetPhysicsPlayground`），再重跑 `build-msix.ps1 -AppId memepet`。
- [ ] 上传 `out/memepet_1.0.0.0_x64.msix`，填 `out/STORE_LISTING_ASO.md` 第七节文案与 `out/screenshots/` 5 张截图，隐私政策 URL 填 `https://xjl261124-lgtm.github.io/app-privacy/MemePet/`。
- [ ] 若审核问及 `privateNetworkClientServer`：说明仅用于 `127.0.0.1:47891` 本机回环 Hook，已在隐私页第 2 节披露。
- [ ] 后续 v1.1：把 `pet/toys` 从 engine 抽成独立 `behaviors` 同级目录（当前玩具逻辑在 `engine.ts` 内），并在 `licenseGate` 打开 Pro 派对包。
