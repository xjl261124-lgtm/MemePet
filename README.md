# MemePet — 桌面宠物物理乐园 & 本地 AI Agent 提醒器

> Microsoft Store 应用 · Tactile Toy 实体潮流玩具盒风 · v1.0.0 **完全免费**（预留 `licenseGate` 开关）

> **状态：L1（2026-12-25 按操作者指令降级）** — 一次性交付产物，做完即止，不再跨对话迭代维护，不登记项目总表。

MemePet 是一个 Windows 桌面宠物应用：宠物在任务栏和真实窗口顶部行走、爬墙、跳伞、堆叠；拖入任意表情包图片几秒就能做成自己的桌宠；四种物理玩具；还能接入本地 AI 编程助手，让宠物根据 Agent 状态（思考 / 完成 / 出错）做出反应。**100% 本地、无账号、无上传、无遥测。**

---

## 功能一览

| 模块 | 说明 |
| --- | --- |
| 桌宠 | 任务栏行走、窗口顶跳跃、爬墙、打盹 Zzz、跟随鼠标、追球/追激光、被拖拽抛掷、互相碰撞、叠罗汉 |
| 空降行为 | 降落伞、气球（点破）、螺旋桨、弹力球、贴玻璃 |
| 性格 | Troublemaker（捣蛋鬼）/ Lazy（懒洋洋）/ Clingy（黏人精），各自带权重与专属行为 |
| 自定义台词 | 每只宠物可写多行台词，玩耍时随机说出 |
| 表情工坊 | 拖放 / 粘贴 / 选文件；边缘泛洪去底（可调容差，不挖穿内部白色）、紧致裁剪、视觉面积归一化；GIF 保留动画；保存到本地库 |
| 玩具盒 | 弹力球、激光点、地震、全体召回 |
| AI Hook | 本地 `http://127.0.0.1:47891/event`，`{"state":"thinking|done|error|idle","message":"..."}`，附 Claude Code hooks / PowerShell / VS Code 模板 |
| 桌面友好 | 点击穿透（仅在宠物身上可点）、老板键 `Alt+Shift+M`、全屏自动隐藏、打字避让、可调尺寸、浅色/深色主题 |
| 多语言 | 8 语：English / 简体中文 / 繁體中文 / 日本語 / 한국어 / Deutsch / Français / Español |

---

## 技术栈

- **Tauri v2** + **React 19** + **TypeScript** + **Vite 6** + **Vitest**
- Rust 后端零额外 crate：Win32 FFI（窗口矩形 / 任务栏 / 全屏检测 / 点击穿透 / 热键 / DWM 标题栏配色）、本地 HTTP Hook 服务、托盘、单实例
- 前端引擎为纯 TS（`src/src/pet/engine.ts`），行为以插件形式注册（`src/src/pet/behaviors/*`），可单测

## 目录结构

```
MemePet/
├─ README.md / SPEC.md / ACTIONS_AND_PLAYBOX.md / PROJECT_STATE.md / THIRD_PARTY_NOTICES.txt
├─ scripts/gen-icons.mjs          生成全部商店图标（纯 Node，无依赖）
├─ src/                           前端 + Tauri 工程
│  ├─ src/core/                   i18n(8 语) / state / bus / licenseGate / tauri 桥 / types
│  ├─ src/importer/               泛洪去底 / 归一化 / 本地库 / 导入管线
│  ├─ src/pet/                    引擎、渲染器、PetWindow、sprites、behaviors/*
│  ├─ src/ui/                     控制面板 App + 5 个 Tab + 关于弹窗
│  ├─ src/assets/mascots/         开源角色素材（见 THIRD_PARTY_NOTICES.txt）
│  └─ src-tauri/                  Rust 后端（win_sense / hit_test / agent_hook / lib）
└─ out/                           打包产物（MSIX、截图等）
```

## 开发

```powershell
cd E:\antigravity\MemePet\src
npm install
npm run dev            # 仅前端（浏览器里看面板 UI，桌宠窗口需 Tauri）
npm run test           # Vitest 单元测试
npm run build          # tsc + vite 产物 → dist/

cd src-tauri
cargo test             # Rust 单元测试（agent_hook 解析等）
npx tauri dev          # 启动完整桌面应用（需 VS Build Tools 的 link.exe）
npx tauri build        # 打包 release exe
```

> 本机若未把 MSVC 加入 PATH，先在「x64 Native Tools Command Prompt」或先 `call vcvars64.bat` 再执行 cargo。

## 打包上架（Microsoft Store）

配置集中在 `E:\antigravity\MicrosoftStore上架包\src\apps.config.json`（`id: memepet`），隐私页在 `out/privacy/MemePet/index.html`，商店文案在 `out/STORE_LISTING_ASO.md`。

```powershell
powershell -ExecutionPolicy Bypass -File "E:\antigravity\MicrosoftStore上架包\src\build-msix.ps1"
```

## AI Hook 用法

```powershell
$body = @{ state = 'thinking'; message = 'Reading files' } | ConvertTo-Json
Invoke-RestMethod -Uri http://127.0.0.1:47891/event -Method Post -ContentType 'application/json' -Body $body
```

状态：`thinking`（思考气泡）、`done`（彩带）、`error`（烟雾）、`idle`（回到平常）。

## 许可与素材

- 应用本体：免费使用（v1.0 全功能免费，`src/src/core/licenseGate.ts` 预留 Pro 开关）
- 第三方素材：见 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)

## 隐私

应用不联网、无遥测。唯一网络行为是本地回环 `127.0.0.1:47891` 的 Hook 监听，供你自己运行的工具发送状态。隐私政策：https://xjl261124-lgtm.github.io/app-privacy/MemePet/
