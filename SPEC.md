# MemePet — 产品与工程需求规格书（SPEC）

> 版本：v1.0 立项定稿 | 更新：2026-12-24
> 定位：**Windows 桌面表情包物理游乐场 & AI 报信搭子** — 把任意一张梗图/表情包/动图丢上桌面，它就活过来，大小比例统一、能爬墙整活玩玩具、说梗语，还能当 AI Agent 完工报信搭子。
> 动作与玩法扩展规划单独维护在：[ACTIONS_AND_PLAYBOX.md](./ACTIONS_AND_PLAYBOX.md)

## 1. 目标、平台与语言策略
- **正式名称**：**`MemePet`**（中文：`MemePet 表情包桌宠游乐场`）
- **主平台**：Microsoft Store（全球 240 市场），Tauri v2 + Rust 轻量桌面端（体积目标 ~5–7 MB）；配套可开源 Agent Hook 接入脚本用于极客社区传播。
- **不走微信小程序 / 纯网页独立站的原因**：透明置顶、30Hz 精准鼠标穿透、真实窗口顶边感知、全屏游戏自动隐身都是 **Windows 桌面端独占能力**。
- **语言体系**：默认主语言 `en-US`，全套支持 8 国黄金语种（`en-US / zh-CN / zh-TW / ja-JP / ko-KR / de-DE / fr-FR / es-ES`）。
- **ASO 关键词方向**：
  - 英文：`desktop pet`, `meme pet`, `custom pet`, `screen mate`, `shimeji`, `gif pet`, `ai agent notifier`, `virtual pet`
  - 中文：`表情包桌宠`, `桌面宠物`, `自定义桌宠`, `物理桌宠`, `梗图桌宠`, `ai提醒`, `claude提醒`, `摸鱼桌宠`

## 2. 视觉设计规范（已锁定：Playdate / Tactile Toy 实体潮流玩具盒风）
- **明确放弃 Material Design 3 与 Liquid Glass 液态玻璃**，控制面板、角色工坊与玩具盒统一锁定 **Playdate / Tactile Toy 实体潮流玩具盒风**：
  - **浅色底**：暖奶油 `#FFFDF5`；**深色底**：复古掌机炭黑 `#1C1B22`（支持 Auto / Light / Dark 三态并同步 Windows DWM 标题栏颜色）。
  - **边框与阴影**：`2px` 墨黑细描边（浅色 `#1E1E24` / 深色 `#3B3948`）+ 硬边小偏移阴影（`3px 3px 0`）。
  - **按压反馈**：按钮 `:active` 实体下陷（`translate(2px, 2px)` + 阴影收至 `1px 1px 0`）。
  - **糖果点缀色**：柠檬黄 `#FFD43B`、珊瑚橙 `#FF6B4A`、薄荷绿 `#38D9A9`。
  - **全应用统一**：所有弹窗、滑块、开关、角色卡片均严格遵循该风格；`AboutModal` **禁止写死版本号**（避免发版漏改）。

## 3. 免费与可选 Pro 边界（「v1.0 全免费，后续小范围收费」已锁定）
> **已锁定节奏**：**v1.0 全量免费发布**（界面零付费墙、不挂内购弹窗、先吃口碑与自然流量）；代码内预留干净的 `licenseGate` 特性开关（默认 `FREE_LAUNCH = true`），**v1.1+ 开启小范围可选 Pro 派对包**（建议 `$1.99 / ¥12` 永久买断，仍保留约 90% 核心体验永久免费）。

| 分层 | 包含能力 |
| --- | --- |
| **v1.0 永久免费（约 90% 核心体验，零打扰）** | • 全部内置开源角色（Ferris / `vscode-pets` / Go Gopher / Tux）<br>• 不限次数拖入/粘贴 `PNG / GIF / WebP` + 一键边缘泛洪去底 + 统一大小归一化<br>• 同屏群养（含碰撞、叠罗汉、窗口顶边行走、爬墙、全部 v1.0 动作花活、自定义梗语气泡）<br>• 核心玩具盒：弹力球、激光笔、地震晃屏 / 一键召回<br>• 全屏游戏自动隐身、打字避让、老板键 `Alt+Shift+M`、基础单通道 `127.0.0.1:47891` AI Agent 报信 |
| **v1.1+ 小范围可选 Pro 派对包（锦上添花）** | 1. **无限同屏群养**（后续对新老用户可按 3 只免费 / 无限群养切开，具体策略 v1.1 再定）<br>2. **`.memepet.zip` 多帧包导出分享**（把多动作图 + 台词 + 性格一键打包分享给朋友）<br>3. **v1.1+ 进阶玩具与听歌蹦迪模式**（系统音频律动蹦迪、零食/蹦床/电风扇等扩展道具）<br>4. **多 Agent 专属路由规则**（把不同本地 AI 工具绑定给不同宠物 + 自定义气泡样式与提示音） |

## 4. 角色系统、形象一致性与版权红线
### 4.1 内置合法开源角色包（全部免费）
| 角色 | 来源 / 协议 | 备注 |
| --- | --- | --- |
| **Ferris（Rust 小螃蟹）** | Rust 社区吉祥物 / **CC0 公有领域** | 零署名限制，与 Tauri/Rust 绝配 ⭐ |
| **`vscode-pets` 像素萌宠包** | `tonybaloney/vscode-pets` / **MIT** | 像素猫 / 狐狸 / 柴犬 / 小黄鸭 / 螃蟹等多帧动作表；须写入 `THIRD_PARTY_NOTICES.txt` ⭐ |
| **Go Gopher（Go 地鼠）** | Renee French / **CC-BY 4.0** | 须在 `THIRD_PARTY_NOTICES.txt` 与关于页署名 `Renee French` |
| **Tux（Linux 企鹅）** | Larry Ewing 宽松许可 | 经典开源吉祥物，跨圈辨识度高 |

### 4.2 微软商店版权安全红线（严禁触碰）
- **严禁**将任何商业商标/品牌二创角色打包进 MSIX 安装包、官方截图或商店文案（包括：奶龙/奶娃、DeepSeek 大肥鱼、美团袋鼠、GitHub Octocat/Mona、Microsoft Clippy、Anthropic 官方 Clawd、任天堂/动漫角色等），防止拒审或连累 `X-fn` 开发者账号。
- 玩家想养任何热门梗图/二创表情包，**一律通过第 4.3 节本地导入引擎自由拖入或 `Ctrl+V` 粘贴**。

### 4.3 图像导入、去底与大小形象统一规范（硬指标！）
> 目标：**无论用户拖入 `120px` 微信白底表情还是 `2048px` 高清透明 PNG，上屏后「大小、清晰度、形象完整度」都大差不差，绝不出现一只巨无霸挡全屏、一只蚂蚁看不见、或把角色白眼仁/白肚皮挖穿。**

1. **三种导入入口**：拖拽文件（`PNG / JPG / GIF / WebP`）、`Ctrl+V` 直接粘贴剪贴板图片、选择本地文件。
2. **边缘泛洪智能去底（Border Flood-Fill，禁用全局色块替换）**：
   - 从图像 **4 条外边缘像素**出发做 BFS 泛洪，仅擦除与背景色欧氏距离 ≤ `tolerance`（默认 `28`，可滑块 `5–80` 微调）的**外围连通区域**。
   - **保护内部白/浅色**：角色眼睛高光、白肚皮、白T恤、熊猫头脸部等封闭区域**绝对不会被挖穿**。
   - 边缘做 **1px 柔和抗锯齿羽化**，并在导入弹窗内提供**棋盘格透明预览 + 原图/抠图一键对比 + 容差滑块**（可选关闭去底保留原图）。
3. **透明紧致裁剪（Tight Bounding Box Trim）**：
   - 自动扫描 `alpha > 15` 的有效像素外接矩形并裁剪掉四周多余留白（多帧 GIF/WebP 取**全帧并集外接框**，防止帧间跳动抖动）。
4. **等比视觉面积归一化（绝不拉伸变形！）**：
   - **严禁**强制拉成正方形导致扁猫变胖猫。
   - 统一按**视觉等面积**缩放所有内置开源角色与用户导入图片：
     - 目标视觉边长：`targetArea = 76 × 76`（即缩放使 `sqrt(w * h) ≈ 76px`）；
     - 极限钳制：`max(w, h) <= 96px` 且 `min(w, h) >= 40px`（极细长或极扁图片不至于过大或过小）；
     - 再统一乘以用户全局大小滑块（`0.6× ~ 1.8×`，默认 `1.0×`）。
   - **物理碰撞盒联动**：统一基于归一化后的可见包围盒（略收 10% 做宽容判定），确保不同宠物**踩窗口边严丝合缝、彼此互撞不穿模也不隔空弹飞**。
5. **清晰度与性能保护**：
   - 存储本地缩略缓存时保留 `2×`（最高长边 `256px`）锐利源图（像素风 `vscode-pets` 开启 `imageSmoothingEnabled = false` 保持锐利像素块），高 DPI 屏幕不糊。

## 5. 技术架构与核心系统
```text
E:\antigravity\MemePet\
├── README.md
├── PROJECT_STATE.md
├── SPEC.md
├── ACTIONS_AND_PLAYBOX.md      # 独立维护的动作花活与玩具盒扩展路线图
├── src/                        # Tauri v2 + React 19 + TS + Vitest
│   ├── src/
│   │   ├── pet/
│   │   │   ├── engine.ts       # 60fps 物理核心、碰撞叠罗汉、地形吸附
│   │   │   ├── behaviors/      # 可插拔动作插件目录（下落花活/爬墙/互动/性格）
│   │   │   ├── toys/           # 可插拔桌面玩具盒目录（弹力球/激光笔/地震等）
│   │   │   └── renderer.ts     # Canvas 渲染、气泡、降落伞/气球/竹蜻蜓挂件
│   │   ├── importer/           # 边缘泛洪去底、GIF/WebP 解码、视觉面积归一化、本地库
│   │   ├── assets/mascots/     # 合法开源卡通包（Ferris / vscode-pets / Gopher / Tux）
│   │   ├── ui/                 # Tactile Toy 玩具盒风控制面板、角色工坊、Hook 页
│   │   └── core/i18n.ts        # 8 国语言
│   └── src-tauri/              # Rust Win32 后端
│       └── src/
│           ├── win_sense.rs    # EnumWindows + DWM 顶边、SHQueryUserNotificationState 全屏检测
│           ├── hit_test.rs     # 30Hz GetCursorPos + 动态 WS_EX_TRANSPARENT 穿透
│           ├── agent_hook.rs   # 127.0.0.1:47891 回环 HTTP 监听
│           └── lib.rs          # 双窗口、托盘、单实例、全局热键 Alt+Shift+M、DWM 标题栏
└── out/                        # 图标、截图、MSIX 输出目录（二进制不入 Git）
```
- **双窗口架构**：透明穿透桌宠窗（覆盖主屏工作区、`always_on_top: true`、`skip_taskbar: true`）+ **首启必须可见**的控制与玩具盒面板（防微软审核员误判无界面闪退），关闭后常驻系统托盘。
- **智能零打扰**：30Hz `GetCursorPos` 动态放行点击拖拽、全屏游戏/视频自动隐身、打字避让开关、**全局老板键 `Alt+Shift+M`** 一键全部隐身/恢复、单实例 `tauri-plugin-single-instance = "2"`。
- **本机 AI Agent 接口**：仅绑定 `127.0.0.1:47891`（不弹防火墙、无需局域网能力），`POST /event` 载荷 `{"state": "thinking" | "done" | "error" | "idle", "message": "..."}`，控制面板内置 Claude Code Hooks / PowerShell / VS Code 一键复制模板与测试按钮。

## 6. 微软商店上架与合规要点
- **统一打包流水线**：写入 `E:\antigravity\MicrosoftStore上架包\src\apps.config.json`，统一用 `build-msix.ps1` 出包（`makepri.exe` 生成 `resources.pri`，消除 Win11 任务栏紫框）。
- **Manifest 能力**：仅 `runFullTrust`。
- **合规文件**：随包附带 `THIRD_PARTY_NOTICES.txt`（写明 `vscode-pets` MIT、Go Gopher CC-BY 4.0 等全部开源来源与作者）。
- **隐私政策**：纯英文独立页 `https://xjl261124-lgtm.github.io/app-privacy/MemePet/`（严禁删除；声明 100% 本地离线 + 仅 `127.0.0.1` 回环，零上传零遥测）。
- **GitHub 仓库**：待新建 `https://github.com/xjl261124-lgtm/MemePet`。
