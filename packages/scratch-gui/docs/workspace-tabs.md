# 工作区多标签（Workspace Tabs）

> 目标：一个角色（含舞台）拥有多个工作区，积木画布下方多标签切换（Excel 工作表形态）
> 数据通用，只把顶层脚本分到不同工作区；VM 中的角色数据不拆分。

## 已定规则

- 所有目标都支持：普通角色 + 舞台；工作区数量不设上限
- 切换标签时脚本照常运行（VM 侧 `target.blocks` 不变，只切换编辑器视图）
- 共享数据：变量、列表、广播、造型、声音、克隆、运行时状态；只分顶层脚本与顶层注释的归属
- 每个目标固定有一个**主工作区**：第一个标签，名称固定为「主工作区」，不可改名、**不可删除**，始终在最左
- 增加页：默认名「工作区 N」（N 从 1 起取当前未占用的最小序号），加完切到新页
- 删除空页：直接删除；删除入口只有右键菜单「删除」，任意非主工作区可删（不要求选中），标签上不放删除按钮
- 删除非空页：确认弹窗三选一 —— 取消 / 合并到主页面 / 全部删除
  - 合并到主页面：只改归属（block id 不变，不重建积木，函数调用与引用不断）
  - 全部删除：这些顶层脚本连同子树、相关注释从角色中真正删除
- 只剩主工作区时不能删除
- 改名：双击非主工作区标签，输入框宽度随内容自适应；主工作区不能改名
- 跨页移动：顶层积木右键菜单列出其他工作区，选择即改归属并从当前页消失
- 跨页复制粘贴：沿用 Blockly 剪贴板，复制后切页粘贴归当前页；修复了 editor-devtools 因 tab id 带冒号导致粘贴到鼠标处失效的问题
- 每页记住自己的滚动位置与缩放；切回角色时回到该角色上次停留的页
- 归属存项目 `metadata.custom.workspaceSheets`，原版 Scratch 打开不丢任何脚本
- 文案走 react-intl：id 为 `tw.workspaceTabs.*`，defaultMessage 用英文；翻译源在 `packages/scratch-l10n/editor/tw/{zh-cn,zh-tw}.json`，并登记到 `scripts/tw-all-used-ids.json`，同步更新 `locales/tw-msgs.js` 与 `locales/editor-msgs.js`；主工作区显示名随语言本地化（固定不可改），新增页默认名按创建时语言生成

## 数据模型

VM 侧不变：角色仍只有一份 `target.blocks`，所有脚本都在。

- 归属按**顶层 block id / 顶层 comment id** 记录（sb3 中 id 持久）
- 目标身份：持久化 key 用 `stage` 或 `sprite:<角色名>`（`target.id` 读档后会重新生成）
- 内存按 `target.id` 管理，写回时用当前角色名生成 key（角色改名后自动落到新 key）

```json
{
  "version": 1,
  "targets": {
    "stage": {
      "sheets": [
        { "id": "sheet_xxx", "name": "工作区 1" },
        { "id": "sheet_yyy", "name": "工作区 2" }
      ],
      "active": "sheet_xxx",
      "blocks": { "sheet_xxx": ["blockId1"], "sheet_yyy": ["blockId2"] },
      "comments": { "sheet_xxx": ["commentId1"], "sheet_yyy": [] }
    }
  }
}
```

- 只有用到多工作区（多页、改过主页面名）才写入元数据；未使用时不污染项目
- VM 每次 `emitWorkspaceUpdate` 发整角色 XML：加载 Blockly 前按当前页过滤顶层 `<block>` / `<comment>`，`<variables>` 全量保留
- 切页/增删改名/移动脚本走 `loadActiveSheetWorkspace`：直接从 VM 按当前页顶层 id 用 `blockToXML` 拼当前页 XML，不触发整角色 `emitWorkspaceUpdate`；未知顶层块/注释按顶层 id 归入当前页
- XML 中已被其他页认领的 block id 不会重复归属；未知顶层 id 自动归当前页（外部脚本/Copilot 直接写 VM 的情况）
- 当前页成员跟随 workspace 顶层块与顶层注释实时对齐（切页/加载期间屏蔽对齐）
- 切标签的重载延后两帧执行（先让标签高亮画出来），等待期间锁住对齐、连续切换只加载最后页面、画布上盖一层「加载中」遮罩；同帧内切回仍显示的页直接取消重载
- 切页只换视图，不触发 `PROJECT_CHANGED`；只有真正改 VM（删页内容、合并等）时才标记项目已修改

## 验收清单

- [x] 新增工作区：底部出现新标签并切换过去，画布为空，原页脚本不丢
- [x] 切页：VM 中积木不变（运行中照常执行）；切回来视口（滚动/缩放）与切换前一致
- [x] 切换角色再切回：回到该角色上次停留的页
- [x] workspaceUpdate（切角色、加载项目、refreshWorkspace）不会把其他页脚本铺出来
- [x] 主工作区名称固定为「主工作区」、不可改名、不可删除；任意非主工作区右键菜单有「删除」；空页直接删除；非空页弹出三选一确认；未选中页合并后当前页立即可见
- [x] 合并到主页面：积木 id 不变（脚本仍在原页移除后出现在主页面，调用关系不断）
- [x] 全部删除：脚本与子树、注释从 VM 移除，其他页不受影响
- [x] 顶层脚本右键「移动到工作区」展开二级菜单列出其他页，移动后当前页消失、目标页可见，VM 中未重建积木；工作区多时子菜单限高可滚动且不超出视口
- [ ] 跨页复制粘贴（沿用 Blockly 剪贴板，未专门回归）
- [x] 保存/读档 round-trip：工作区列表、名称、归属、当前页保留
- [ ] 原版 Scratch 打开项目（按设计所有脚本都在 target.blocks 里，未跑原版实测）
- [ ] 顶部编辑器标签、侧边栏、主题切换、播放器模式不回归（只实测了默认编辑布局）
- [ ] 标签栏样式跟随主题，可横向滚动（用了主题变量，未逐主题/多页滚动实测）
- [x] 多语言：文案走 react-intl（`tw.workspaceTabs.*`），简中/繁中/英文实测正确且无 MissingTranslationError；其他语言回退英文 defaultMessage

## 实现清单

- [x] `src/lib/workspace-sheets.js`：目标 key、sheet id、元数据归一化/序列化、XML 顶层 id 提取与过滤
- [x] `src/containers/blocks.jsx`
  - [x] 读取/持久化 `metadata.custom.workspaceSheets`，监听 `PROJECT_LOADED` 重置
  - [x] `onWorkspaceUpdate` 拦截：按当前页过滤 + 未知归属回收 + 恢复该页视口
  - [x] 工作区变化监听：对齐当前页成员、挂右键「移动到工作区」二级菜单（`lib/context-submenu.js` 扩展 Blockly 菜单）
  - [x] 新增 / 切换 / 改名 / 删除（合并 / 全部删除）动作
  - [x] 每页视口记忆、跨角色恢复上次页；`registerSheetBridge` 向插件暴露当前页与切页（`lib/workspace-sheets-bridge.js`）
- [x] `src/components/workspace-tabs/workspace-tabs.jsx`
  - [x] 标签栏（切换、`+`、双击改名、右键菜单删除、横向滚动）
  - [x] 删除确认弹窗：取消 / 合并到主页面 / 全部删除（沿用已有 Modal 的 `modal-content`/`body` 结构与按钮样式）
- [x] 样式与布局：标签栏无底板、绝对定位浮在积木区底部（`left: 3.75rem` 紧贴扩展按钮右缘、`bottom: 0`、`z-index: 41` 盖在 Flyout 上方），仅标签与 `+` 自身有底色并接收点击，空白处可点穿到下方积木/Flyout；扩展按钮回到底部；`gui.module.css`、`blocks.module.css`、`workspace-tabs.module.css`
- [x] 验证：无头浏览器交互 + 持久化 round-trip + 页面无报错（新增功能本身无报错；控制台仍有既有的 addon 报错）

## 已知问题与后续

- 标签拖拽排序、拖脚本到标签上移动、Ctrl+PageUp/Down 快捷键、右键「复制工作区」未做
- 协作 addon 的远端同步按整角色 workspace 处理，切页/归属变更未接入同步协议
- bookmark addon 的书签记录所属工作区（主工作区用固定 `main` 引用），跳转时先切页再恢复视口；工作区被删的旧书签不跳转
- SB3 压缩会重排 block/comment id：`sb3.js` 序列化后用压缩映射同步改写 `custom.workspaceSheets` 成员 id（`tw-compress-sb3` 返回 old→new 映射）；修复前保存的旧项目成员 id 已错位，无法恢复分页归属（脚本都还在，会落到当前页）
- 加载项目时 VM 先发 workspaceUpdate 再发 PROJECT_LOADED：切页状态在 PROJECT_LOADED 里按新元数据重载
- 切页耗时仍由旧页销毁 + 新页重建决定（同步主线程），大页切换仍会顿；后续候选：页 XML 缓存、分帧重建、变量表复用或每页独立 workspace
- Blockly 事件异步派发：切页加载结束前要 `Events.fireNow_()`，否则旧页删除事件会同步给 VM 删掉积木
- 排障顺手修复：`scratch-vm` 适配器改用 htmlparser2 v12 的 `parseDocument`（旧 `parseDOM` 已移除）
