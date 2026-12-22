# Astra Copilot 路线图与任务清单

> 文档索引：[ARCHITECTURE.md](./ARCHITECTURE.md)（模块与工具参考） · [scrathon.md](./scrathon.md)（语言规范；改后运行 `node packages/scratch-gui/scripts/build-scrathon-doc.mjs` 生成 `scrathon-doc.js`，单测会校验两者字节一致）
>
> 现状：22 个工具（13 读 / 9 写），17 个测试套件 / 243 个用例。

---

## 待办

### 优先

- [ ] **2.4 新脚本落位（回退重开）**
  - 现象：Agent 用 `apply_scripts` 生成的新脚本没有落在安全区域，仍可能压住已有积木或落到视口外
  - 排查方向（先不动代码）：
    - `Blockly.Xml.domToWorkspace` 是否总返回顶层块 id 数组；不是时调用处的 `Array.isArray(ids)` 会把 `packNewBlocks` 整段跳过
    - 生成的 XML 自带坐标（`block-xml.js`：`x = 60 + index*40`、`y = 60 + index*360`），需确认与 `packNewBlocks` 读到的坐标是同一参照系
    - 重新定义「安全区域」：避开积木面板并落在当前视口内，不能只用 `(40,40)` 和最右边界；需要按 `workspace.scrollCenter()` / `getBoundingClientRect()` 换算
    - 其它新增路径（`create_sprite`、`create_variable`）是否也要落位
  - 现有 `agent/layout.js` 的纯函数单测不能代表真实工作区，验收必须用真实 Blockly 工作区

- [ ] **估算口径对齐**：`estimateContextUsage` 仍向 `buildSystemPrompt` 传 `currentTarget`，而真实请求已改为把 `[editor] ...` 附在最新 user 消息；另外 `prompt.js` 的 `currentTarget` 分支 loop 已不传，决定保留还是删除后，同步单测与文档

- [ ] **清理**：`agent.css` 中已无引用的 `.sa-agent-session-*` 规则；未再使用的 `MAX_CONTEXT_MESSAGES` 导出；废弃 l10n 键（如 `conversation-options`）

### 阶段二：转换与编辑

- [ ] **2.1 反编译元数据导出**
  - 根积木导出 `@pos(x, y)`、`@id("block_id")`
  - 普通积木行尾导出 `# id:b_xxx`
- [ ] **2.2 词法/语法解析器支持元数据**
  - `lexer.js` 保留行尾注释元数据
  - `parser.js` 把 ID 挂到 AST 节点
- [ ] **2.3 升级：稳定 ID 匹配**（依赖 2.1 / 2.2）
  - 目的：中间插入不再重建后续块；当前靠结构签名对齐
  - 已知限制：hat 类型变化、`procedures_definition` mutation 变化时仍需替换根块（用 `moveBy` 保坐标）

### 阶段三：扩展兼容与资产

- [ ] **3.1 剩余**
  - 按扩展注册事件增量更新，而不是每次调用现扫 `runtime._blockInfo`
  - 对没有 `menuInfo` 的扩展做菜单项兜底
- [ ] **3.2 逃逸通用语法 `ext(...)`**
  - `ext("ext_opcode", arg1=${t:v}, field2=${m:opt})`
  - 没有元数据的奇异积木也能双向无损
- [ ] **影子块类型自动读取**（搁置）
  - `INPUT_SHADOW` / `OPCODE_INPUT_SHADOW` 是手写映射，`control_wait` 曾因写成 `math_number` 而让影子脱离子块
  - 改为从 block 定义读取默认 shadow 类型，一次性消灭同类错配
- [ ] **造型资产编辑**
  - 旋转中心目前只读：改字段不影响已创建的 renderer skin，必须拿图像数据重建 skin（`createSVGSkin` / `createBitmapSkin`）
  - 图片导入（角色 / 造型）走同一条 asset 管线，一起做
- [ ] **MAX_TOKENS 错误文案本地化**，并在设置页给一句提高上限的引导

### 阶段四：源码映射

- [ ] **4.1 AST 源码映射表**：`Map<blockId, { line, col, endLine, endCol }>`
- [ ] **4.2 双向联动**
  - 点 Scrathon 某行 → 工作区居中并高亮对应积木
  - 工作区选中积木 → Scrathon 光标跳转并高亮对应行

### 暂缓决议

- **MCP 接入（暂缓）**
  - 浏览器环境没有 stdio，只能走 Streamable HTTP / SSE；本仓库也无 Electron 壳
  - 最大阻碍是 CORS：本地 MCP 服务基本不带 `Access-Control-Allow-Origin`，实际只能远程或自备代理
  - 工具 schema 会挤占上下文；MCP 工具不可 diff、不可 Ctrl+Z，必须逐次审批
  - 第一版只做 `tools/list` + `tools/call`，命名空间 `mcp__<server>__<tool>`，server 级「本会话始终允许」，Plan 模式默认不暴露

---

## 已完成

### 转换引擎（Scrathon）

- [x] 双向编译 / 反编译、`${t:v}` 强类型标签、独立转换窗口、差量对比
- [x] 类型校验单向宽松：数值槽收数字与布尔（拒字符串）；文本槽收文本、数字、布尔；调用处同表
- [x] 自定义积木形参照常往返（`argument_reporter_*`），调用处允许布尔进数值/文本形参
- [x] 输入影子块类型修正（`control_wait` 的 DURATION → `math_positive_number`）；反编译器静默跳过孤儿 shadow
- [x] 编译器 / 反编译器的 XML→块树→源码→再编译链路有端到端测试

### 增量编辑与写入

- [x] 整项目 Scrathon 读取（`get_project_scrathon`，按 `### <scriptId> · <hat>` 分节）
- [x] `apply_scrathon_edits` 按 scriptId 原位修补（`agent/script-patcher.js`）：hat 与未变积木保留 id、坐标、注释；只有结构分叉点重建尾巴
- [x] 写入前校验 `projectId` 与 `targetId`；删除数量不符直接拒绝
- [x] 整批单 undo group；造型 / 角色操作排在 Blockly 操作之后（不在积木撤销栈）
- [x] 造型与角色工具：`list_costumes`、`update_costume`、`delete_costume`、`create_sprite`、`delete_sprite`
- [x] 非积木写操作的审批预览（`describePendingChange` → `entry.change`）

### Agent 内核 · 成本与稳定性

- [x] 重试策略：408/425/429/5xx 退避重试；应用错误与用户中止不重试
- [x] 捕获 `finish_reason`；`length` 截断与空回复不再重试
- [x] 空闲超时 30s → 90s；回传 `reasoning_content` 已去掉；请求 `stream_options.include_usage`
- [x] 历史改按预算裁剪（`trimConversation`，超预算才切、切在 user 边界），不再每轮按 24 条滑动，保住前缀缓存
- [x] 当前角色提示从 system prompt 移到最新 user 消息，system prompt 字节级稳定
- [x] 跨轮工具摘要（`buildTraceDigest`）持久化在 assistant 消息的 `digest` 字段，随请求追加
- [x] 圆盘弹层显示前缀缓存命中率（兼容 `prompt_cache_hit_tokens` 与 `prompt_tokens_details.cached_tokens`）
- [x] 裁剪发生时在消息下方提示「已省略较早的 N 条消息」
- [x] `maxTokens` 改下拉（不限制 / 1k…64k）；0 表示不限制，请求里不下发该字段
- [x] `maxSteps` 可配置（默认 24，上限 200）

### UI

- [x] 设置面板按「连接 / 模型 / 请求 / 对话 / 调试」分组；思考力度移到圆盘弹层
- [x] 工具栏顺序 `[当前角色 chip] [圆盘] [停止] [发送]`；chip 由 `targetsUpdate` 驱动
- [x] 圆盘：纯圆环、弹层用量分段（分母为窗口）、思考力度四档滑块（胶囊轨道 + 吸附 + 定位点 + 颜色递进）
- [x] 弹层关闭行为：切停靠位置 / 关面板时收起；焦点在弹层内时交还输入框
- [x] 压缩上下文入口移入圆盘弹层
- [x] 删除失效的「对话设置」三点菜单及其状态；自动批准开关移入设置「对话」区
- [x] 当前编辑角色注入系统提示词

### 状态与存储

- [x] 配置迁移旧键后删除（不留第二份明文 key）
- [x] 会话按项目 id 分组，兼容 v1 平铺与 v0 单历史
- [x] 项目热切换校验；`contextWindow` 按模型族给建议值（手改值不覆盖）
- [x] 插件禁用时解绑 window/document 监听、`vm` 的 `targetsUpdate` 与 `runtime` 的 `PROJECT_LOADED`

### 测试

- [x] 17 个套件 / 243 个用例；`settings.test.js` 的 `CustomEvent` 缺失已用 shim 修好
- [x] 覆盖：retry / stream / config / conversations / project-scrathon / script-patcher / layouts / context-dial / scrathon / XML 往返 / request

---

## 已知限制

- 原位 patch 只做结构对齐；`procedures_definition` 或 hat 变化时替换根
- 造型/角色操作不在积木撤销栈，且不能导入图片
- 老项目若 sb3 里没有 `projectID`，首次加载生成新 UUID，保存一次后会话归属才稳定
- 跨轮记忆只有一行工具摘要（最近一轮），没有完整工具历史
- 输出上限依赖服务端；`max_tokens` 不限制时由服务端决定
