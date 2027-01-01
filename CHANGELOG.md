# Changelog

All notable changes to this project will be documented in this file. See [release-please](https://github.com/googleapis/release-please) for commit guidelines.

## [1.8.0]

### ✨ 新功能

- 通过 `src/brand.config.json` 统一配置启动页和登录页的品牌标题、Logo 和文案。
- 闭环 wl-mbase 公司上下文：入口优先完成服务端公司切换，再加载用户、菜单、权限和业务页面。
- 新增 `server/explicit` 双模式、显式公司参数工具与按公司隔离的业务缓存键。
- 新增公司上下文失败诊断页，缺参或同步失败时阻断业务请求并支持现场重试。

### 🛡️ 稳定性

- 门户交接后清理查询串和深链中的会话参数，避免路由返回时重新写入地址栏。
- 客户档案检查详情与保存回执中的记录标识，防止错配。
- 头像和封面上传失败时不重复提交，图片地址为空时不更新资料。
- integrated 请求统一使用 Bearer Token，并兼容平台 `2000/4001` 成功与登录失效状态码。
- 普通 standalone 构建不包含公司切换接口，保持原登录、请求和产物行为。
- 模板门禁覆盖公司同步顺序、权限请求上下文、诊断路由和集成产物。

## [1.7.1] - 2026-08-13

### ♻️ 架构优化

- 升级 `@robot-h5/core` 至 `^1.1.4`，宿主识别、严格 origin、安全回传校验、App SDK 按需加载和扩展能力调用统一下沉 Core，并校验公共子路径真实运行时导出。
- 删除模板重复的 `transport.ts`、`capability.ts`；官方 SDK 仅作为自托管静态资源保留，不再由 HTML 注入，路由标题、返回栈和宿主样式策略继续留在模板。

### 🛡️ 稳定性

- Core 初始化提前到首路由导航上报之前，确保可信门户 origin 已配置。
- 普通第三方 iframe 不再误判为基座；普通 H5、微信、钉钉顶层页不执行 App/PDA 专属加载路径。
- 集成文档补充扩展能力、诊断字段、稳定错误码和排查步骤。

## [1.7.0] - 2026-08-13

### ✨ 新功能

- 内置 wl-mbase 宿主识别、各宿主单头部/动态标题、App/PDA 双向返回导航与通用能力调用入口。
- 自托管官方 `uni.webview.1.5.8.js`，App/PDA 导航不再依赖首次业务能力调用。
- 门户新 token 会覆盖并清理子应用旧账号状态，退出时同步清除本地用户、公司与权限缓存。

### 🐛 兼容修复

- 移除 CSS Cascade Layers，构建目标调整为 ES2018 / Chrome 61 CSS，视口适配改用媒体查询。
- 为 `dvh`、`color-mix()` 和加载壳定位补充旧 WebView 回退值。
- 删除已废弃的 `window.android/window.webkit` 猜测式返回桥。

## [1.6.1](https://github.com/ChenyCHENYU/Robot_H5/compare/v1.6.0...v1.6.1) (2026-07-14)


### 🐛 Bug 修复

* **release:** 修正变更日志配置字段 ([933d32f](https://github.com/ChenyCHENYU/Robot_H5/commit/933d32f988103763b4d1db37a9bc71f663e280db))
* **release:** 修正模板自动发版版本轨道 ([9a12423](https://github.com/ChenyCHENYU/Robot_H5/commit/9a12423da84ddcf3f4f48209829285bc59f5a142))
* **release:** 固定1.6.0发版起点 ([5a36e9c](https://github.com/ChenyCHENYU/Robot_H5/commit/5a36e9c78ff64351b633e9c480c9f2872e10caea))
* **release:** 延续v版本标签格式 ([33e36b6](https://github.com/ChenyCHENYU/Robot_H5/commit/33e36b6f1a07d44ccb558b216b80c64275fd1b91))
* **release:** 迁移版本清单至根目录 ([0c19267](https://github.com/ChenyCHENYU/Robot_H5/commit/0c192677fafbe995e2f30f9a0bb27ddf71863c72))


### 📦 依赖更新

* **core:** 升级至1.1.1并完善更新机制 ([d980133](https://github.com/ChenyCHENYU/Robot_H5/commit/d98013388576a6eaa6c780dd3ea34d25925bcc7a))

### [1.3.9](https://git.yourcompany.com/robot/robot-h5/compare/v1.3.8...v1.3.9) (2026-04-20)


### 🐛 Bug 修复

* **pwa:** restore index.html in globPatterns and add navigateFallback ([84c67c9](https://git.yourcompany.com/robot/robot-h5/commit/84c67c98168f1b1cafd9f8212b7ce44c94e3cb42))

### [1.3.8](https://git.yourcompany.com/robot/robot-h5/compare/v1.3.7...v1.3.8) (2026-04-20)


### 🐛 Bug 修复

* **pwa:** exclude index.html from SW precache to prevent MIME error on SW update ([1f33045](https://git.yourcompany.com/robot/robot-h5/commit/1f33045a2489b2987380e68029dd2543b1c50591))

### [1.3.7](https://git.yourcompany.com/robot/robot-h5/compare/v1.3.6...v1.3.7) (2026-04-20)


### 🐛 Bug 修复

* **deploy:** set VITE_PUBLIC_PATH=/ for Vercel root deployment ([e299325](https://git.yourcompany.com/robot/robot-h5/commit/e299325f6360c923546309fdcdb84b3ec6d740ac))

### [1.3.6](https://git.yourcompany.com/robot/robot-h5/compare/v1.3.5...v1.3.6) (2026-04-20)

### [1.3.5](https://git.yourcompany.com/robot/robot-h5/compare/v1.3.4...v1.3.5) (2026-04-20)


### 🐛 Bug 修复

* **deploy:** fix vercel base path and add auto deploy workflow ([7952b1b](https://git.yourcompany.com/robot/robot-h5/commit/7952b1b703f34df4676f2ffd4755d5e6db348bf8))

### [1.3.4](https://git.yourcompany.com/robot/robot-h5/compare/v1.3.3...v1.3.4) (2026-04-20)


### 🐛 Bug 修复

* **deploy:** add vercel.json to fix static asset 404 under /robot-h5/ base path ([27d9bce](https://git.yourcompany.com/robot/robot-h5/commit/27d9bcef92b78e0a25c58e0c26ffcaf683aa7d37))

### [1.3.3](https://git.yourcompany.com/robot/robot-h5/compare/v1.3.2...v1.3.3) (2026-04-19)


### ⚡ 性能优化

* **build:** SASS 循环依赖修复 + 构建优化 + legacy 插件移除 ([d4b6461](https://git.yourcompany.com/robot/robot-h5/commit/d4b646160b2f08c5c82812ca5117f2c08c675747))

### [1.3.2](https://git.yourcompany.com/robot/robot-h5/compare/v1.3.1...v1.3.2) (2026-04-19)

### [1.3.1](https://git.yourcompany.com/robot/robot-h5/compare/v1.3.0...v1.3.1) (2026-04-19)


### ♻️ 重构

* **auth:** 简化单网关架构 + 集成 @robot-h5/core ([3321b8e](https://git.yourcompany.com/robot/robot-h5/commit/3321b8e4b45c23a5e19d714dc6279bff932d0e3f))

## [1.3.0](https://git.yourcompany.com/robot/robot-h5/compare/v1.2.0...v1.3.0) (2026-04-19)


### ✨ 新功能

* **auth:** 集成双网关服务隔离与权限体系 ([934ca28](https://git.yourcompany.com/robot/robot-h5/commit/934ca28a2938f43ad38b529e5a203466014bd939))

## [1.2.0](https://git.yourcompany.com/robot/robot-h5/compare/v1.1.1...v1.2.0) (2026-04-19)


### ♻️ 重构

* **api:** 扁平化 API 目录结构，补充接口规范文档 ([d94dd74](https://git.yourcompany.com/robot/robot-h5/commit/d94dd74cbbf3ae9f5bd6d5bf2739e5d486669eb0))


### ✨ 新功能

* **convention-audit:** 改为工作流自动终结步骤，代码变更后自动审计修复 ([e812f7c](https://git.yourcompany.com/robot/robot-h5/commit/e812f7cb1ebe570494cc4f08996294240d212ff2))
* **convention-audit:** 新增 AI 可执行审计 prompt，补充 radius-full 令牌 ([206aaa2](https://git.yourcompany.com/robot/robot-h5/commit/206aaa27794594bb7f3e09920018ebada397f157))
* **convention-audit:** 补充运行时安全+原型精细度审计，同步多 AI 编辑器规则 ([c8010a8](https://git.yourcompany.com/robot/robot-h5/commit/c8010a862492d9ec508a1479350d0d536aec693b))
* **skills:** 新增 api-spec 技能，增强 mock-gen 端点模板，更新工作流 ([021f522](https://git.yourcompany.com/robot/robot-h5/commit/021f522424fd5f833e19650323a970c1cb273b33))
* **skills:** 新增 Kiro/Trae/Claude/AGENTS 编辑器支持，同步 Skills 调度注册表 ([c967d47](https://git.yourcompany.com/robot/robot-h5/commit/c967d47e62a0d6719315d2f6ee7171193aff9997))

### [1.1.1](https://git.yourcompany.com/robot/robot-h5/compare/v1.1.0...v1.1.1) (2026-04-16)


### ♻️ 重构

* **core:** 全面清理工程配置与类型安全 ([66221c4](https://git.yourcompany.com/robot/robot-h5/commit/66221c4e085531a90eec997a9ad8e78e45430a3e))

## 1.1.0 (2026-04-16)


### ♻️ 重构

* **login:** 组件文件夹3文件结构 + 修复注册页可滚动 + UnoCSS important双重保障 ([e876245](https://git.yourcompany.com/robot/robot-h5/commit/e8762454f102fa2a5ecd09fefe5fa9b291ea466b))
* 重构项目结构、组件体系与性能优化 ([b37a97a](https://git.yourcompany.com/robot/robot-h5/commit/b37a97ac0568e1939f697636d3f932dba977dde5))


### ⚡ 性能优化

* **ui:** 页面过渡动画接入+滚动修复+体验增强 ([21fdcb9](https://git.yourcompany.com/robot/robot-h5/commit/21fdcb93bacb20a33f60939c09e865bce37851e4))


### 🐛 Bug 修复

* **components:** 统一组件模板引用格式为 C_ 前缀 ([f3a95ed](https://git.yourcompany.com/robot/robot-h5/commit/f3a95edf29d7a075a521e38bee296da0a41a28ee))
* **css:** 根治 [@layer](https://git.yourcompany.com/layer) 优先级体系 + 清理冗余代码 ([0cc4856](https://git.yourcompany.com/robot/robot-h5/commit/0cc4856a6d63bd2279470f7cdd34997275706f3d))
* **login:** 修复 SCSS 括号不匹配语法错误 ([f9324ac](https://git.yourcompany.com/robot/robot-h5/commit/f9324acc4bb720d7f85615b34df071b77527712c))
* **login:** 修复内容靠右偏移 - 恢复 row flex 居中 ([9126988](https://git.yourcompany.com/robot/robot-h5/commit/9126988ec279b3cbd5357050ba9a9eb9d2e0bc13))
* **login:** 修复登录页内容水平偏移 ([d5594ec](https://git.yourcompany.com/robot/robot-h5/commit/d5594ec842c60d2fecd3a6ec633a0b8564c0b5dd))
* **login:** 回退到已验证可用的居中布局参数 ([b6bbc46](https://git.yourcompany.com/robot/robot-h5/commit/b6bbc463bd3f80e3630b4b9d22b1903a35a7a6ca))
* **login:** 根治登录页右偏与右侧裁切 ([68f4bb7](https://git.yourcompany.com/robot/robot-h5/commit/68f4bb78835f8ce38476e7cee951a3b771c80570))
* **login:** 间距优化 + 记住我/忘记密码精简 ([044d947](https://git.yourcompany.com/robot/robot-h5/commit/044d947453957a330f49e1332b71d77340370dda))
* **perf+ui:** 修复页面导航刷新bug、精简图标集、重设计表单表格组件 ([6927c70](https://git.yourcompany.com/robot/robot-h5/commit/6927c70033a8aaa5668c53d811d2af15ab31849b))
* **ui:** 修复样式穿透与 TypeScript 类型错误 ([47a53a7](https://git.yourcompany.com/robot/robot-h5/commit/47a53a747045eb24fc44bf77d4cc9c805436bef8))
* **ui:** 修复虚拟状态栏在桌面预览时不显示的问题 ([8060693](https://git.yourcompany.com/robot/robot-h5/commit/80606930eb277589c9ac7ab16a475b703b330f24))
* **ui:** 完善外壳状态栏组件名称及文档迁移 ([648f368](https://git.yourcompany.com/robot/robot-h5/commit/648f3684dcc3d70e33238890469a0d616beeaf50))
* **ui:** 彻底修复虚拟状态栏不显示 ([634d67c](https://git.yourcompany.com/robot/robot-h5/commit/634d67c186713244fcc0738f7857cfe74487144f))
* **unocss:** 启用 outputToCssLayers 修复工具类被组件SCSS覆盖问题 ([8be88bd](https://git.yourcompany.com/robot/robot-h5/commit/8be88bd33620c52dedc941057c6af99c768d464e))
* **unocss:** 用 [@layer](https://git.yourcompany.com/layer) 彻底解决工具类被组件SCSS覆盖 ([9009852](https://git.yourcompany.com/robot/robot-h5/commit/90098528f0aa436aaf7ce7b18af9adbf71381688))
* 修复代理配置断裂 + API快捷方法封装 ([aaca9bb](https://git.yourcompany.com/robot/robot-h5/commit/aaca9bba09da242c75c028f0c938cac50e1ef03c))
* 修复多项 UI 交互问题及优化体验 ([70e6591](https://git.yourcompany.com/robot/robot-h5/commit/70e6591ef2a55e912d49d1974b22dc36658b31b2))
* 修复桌面预览状态栏不显示及导入路径错误 ([509f3af](https://git.yourcompany.com/robot/robot-h5/commit/509f3af8607cf722905e8c89f61edfdb5cfb12f1))
* 修复注册/找回密码页截断无法滚动 & 提取表单到data.ts ([f7de023](https://git.yourcompany.com/robot/robot-h5/commit/f7de023380c52eaeebf1e3a8c7685cc54a90fd32))
* 修复登录/注册页无法滚动的根本原因 ([2aa13f3](https://git.yourcompany.com/robot/robot-h5/commit/2aa13f39ff540405c2bfcbd5895da7a9f69fc90d))
* 修复虚拟状态栏不显示及首次加载刷新问题 ([3c799e6](https://git.yourcompany.com/robot/robot-h5/commit/3c799e688f006483b085711ac61d08ad93630477))
* 彻底还原虚拟状态栏原始实现方案 ([9b02abe](https://git.yourcompany.com/robot/robot-h5/commit/9b02abe3cb115cb33fa837ea9edbc446753cf194))


### ✨ 新功能

* **demo+docs:** 重写设备报修表单布局 + 移动端Skills方案文档 ([0f644b8](https://git.yourcompany.com/robot/robot-h5/commit/0f644b8000063d6aa6de48efd246bfb089251fc7))
* **demo:** 修复表单校验重复 + 新增客户档案列表/详情/表单demo ([eb1edb0](https://git.yourcompany.com/robot/robot-h5/commit/eb1edb082e8ad75ecb7de46cef06f36e21e5dc4f))
* **demo:** 新增弹出层/手势/骨架屏/表单/缓存 5 个示例页 ([cc4d6e1](https://git.yourcompany.com/robot/robot-h5/commit/cc4d6e10b33a6f277e9de2e4f0faf4a94a6eeb7d))
* **demo:** 设备报修表单 Liquid Glass 质感重设计 ([60c803a](https://git.yourcompany.com/robot/robot-h5/commit/60c803af48c308105257f8fd0d0e752020f806c1))
* **login:** iOS液态玻璃登录页 + 圆形品牌Logo设计 ([560e252](https://git.yourcompany.com/robot/robot-h5/commit/560e252c7cf6c72ad4e676b6e45128d179d4fb87))
* **logo:** 圆角方块高质感品牌Logo设计 ([7ae9fb5](https://git.yourcompany.com/robot/robot-h5/commit/7ae9fb50258e261fdea3f3b761a0c05ac285a198))
* **perf+ui:** 优化首屏性能、重设导航栏返回按钮、新增 C_Form/C_Table 组件 ([d79bda6](https://git.yourcompany.com/robot/robot-h5/commit/d79bda6a9444339df5a42b93b0f9f9279d326de0))
* **skills:** 类型迁移 + Skills 指令集 + 自动发版 ([89d9f52](https://git.yourcompany.com/robot/robot-h5/commit/89d9f52f036ebbf2f9fae080bb5a93c634eb11fb))
* 新增 C_Icon 通用图标组件 ([37e3769](https://git.yourcompany.com/robot/robot-h5/commit/37e376913bb21bc9c1b3dee68296b9062bf2f262))

## 1.0.0 (2026-04-16)


### ♻️ 重构

* 重构项目结构、组件体系与性能优化 ([b37a97a](https://git.yourcompany.com/robot/robot-h5/commit/b37a97ac0568e1939f697636d3f932dba977dde5))
* **login:** 组件文件夹3文件结构 + 修复注册页可滚动 + UnoCSS important双重保障 ([e876245](https://git.yourcompany.com/robot/robot-h5/commit/e8762454f102fa2a5ecd09fefe5fa9b291ea466b))


### ⚡ 性能优化

* **ui:** 页面过渡动画接入+滚动修复+体验增强 ([21fdcb9](https://git.yourcompany.com/robot/robot-h5/commit/21fdcb93bacb20a33f60939c09e865bce37851e4))


### 🐛 Bug 修复

* 彻底还原虚拟状态栏原始实现方案 ([9b02abe](https://git.yourcompany.com/robot/robot-h5/commit/9b02abe3cb115cb33fa837ea9edbc446753cf194))
* 修复代理配置断裂 + API快捷方法封装 ([aaca9bb](https://git.yourcompany.com/robot/robot-h5/commit/aaca9bba09da242c75c028f0c938cac50e1ef03c))
* 修复登录/注册页无法滚动的根本原因 ([2aa13f3](https://git.yourcompany.com/robot/robot-h5/commit/2aa13f39ff540405c2bfcbd5895da7a9f69fc90d))
* 修复多项 UI 交互问题及优化体验 ([70e6591](https://git.yourcompany.com/robot/robot-h5/commit/70e6591ef2a55e912d49d1974b22dc36658b31b2))
* 修复虚拟状态栏不显示及首次加载刷新问题 ([3c799e6](https://git.yourcompany.com/robot/robot-h5/commit/3c799e688f006483b085711ac61d08ad93630477))
* 修复注册/找回密码页截断无法滚动 & 提取表单到data.ts ([f7de023](https://git.yourcompany.com/robot/robot-h5/commit/f7de023380c52eaeebf1e3a8c7685cc54a90fd32))
* 修复桌面预览状态栏不显示及导入路径错误 ([509f3af](https://git.yourcompany.com/robot/robot-h5/commit/509f3af8607cf722905e8c89f61edfdb5cfb12f1))
* **components:** 统一组件模板引用格式为 C_ 前缀 ([f3a95ed](https://git.yourcompany.com/robot/robot-h5/commit/f3a95edf29d7a075a521e38bee296da0a41a28ee))
* **css:** 根治 [@layer](https://git.yourcompany.com/layer) 优先级体系 + 清理冗余代码 ([0cc4856](https://git.yourcompany.com/robot/robot-h5/commit/0cc4856a6d63bd2279470f7cdd34997275706f3d))
* **login:** 根治登录页右偏与右侧裁切 ([68f4bb7](https://git.yourcompany.com/robot/robot-h5/commit/68f4bb78835f8ce38476e7cee951a3b771c80570))
* **login:** 回退到已验证可用的居中布局参数 ([b6bbc46](https://git.yourcompany.com/robot/robot-h5/commit/b6bbc463bd3f80e3630b4b9d22b1903a35a7a6ca))
* **login:** 间距优化 + 记住我/忘记密码精简 ([044d947](https://git.yourcompany.com/robot/robot-h5/commit/044d947453957a330f49e1332b71d77340370dda))
* **login:** 修复 SCSS 括号不匹配语法错误 ([f9324ac](https://git.yourcompany.com/robot/robot-h5/commit/f9324acc4bb720d7f85615b34df071b77527712c))
* **login:** 修复登录页内容水平偏移 ([d5594ec](https://git.yourcompany.com/robot/robot-h5/commit/d5594ec842c60d2fecd3a6ec633a0b8564c0b5dd))
* **login:** 修复内容靠右偏移 - 恢复 row flex 居中 ([9126988](https://git.yourcompany.com/robot/robot-h5/commit/9126988ec279b3cbd5357050ba9a9eb9d2e0bc13))
* **perf+ui:** 修复页面导航刷新bug、精简图标集、重设计表单表格组件 ([6927c70](https://git.yourcompany.com/robot/robot-h5/commit/6927c70033a8aaa5668c53d811d2af15ab31849b))
* **ui:** 彻底修复虚拟状态栏不显示 ([634d67c](https://git.yourcompany.com/robot/robot-h5/commit/634d67c186713244fcc0738f7857cfe74487144f))
* **ui:** 完善外壳状态栏组件名称及文档迁移 ([648f368](https://git.yourcompany.com/robot/robot-h5/commit/648f3684dcc3d70e33238890469a0d616beeaf50))
* **ui:** 修复虚拟状态栏在桌面预览时不显示的问题 ([8060693](https://git.yourcompany.com/robot/robot-h5/commit/80606930eb277589c9ac7ab16a475b703b330f24))
* **ui:** 修复样式穿透与 TypeScript 类型错误 ([47a53a7](https://git.yourcompany.com/robot/robot-h5/commit/47a53a747045eb24fc44bf77d4cc9c805436bef8))
* **unocss:** 启用 outputToCssLayers 修复工具类被组件SCSS覆盖问题 ([8be88bd](https://git.yourcompany.com/robot/robot-h5/commit/8be88bd33620c52dedc941057c6af99c768d464e))
* **unocss:** 用 [@layer](https://git.yourcompany.com/layer) 彻底解决工具类被组件SCSS覆盖 ([9009852](https://git.yourcompany.com/robot/robot-h5/commit/90098528f0aa436aaf7ce7b18af9adbf71381688))


### ✨ 新功能

* 新增 C_Icon 通用图标组件 ([37e3769](https://git.yourcompany.com/robot/robot-h5/commit/37e376913bb21bc9c1b3dee68296b9062bf2f262))
* **demo+docs:** 重写设备报修表单布局 + 移动端Skills方案文档 ([0f644b8](https://git.yourcompany.com/robot/robot-h5/commit/0f644b8000063d6aa6de48efd246bfb089251fc7))
* **demo:** 设备报修表单 Liquid Glass 质感重设计 ([60c803a](https://git.yourcompany.com/robot/robot-h5/commit/60c803af48c308105257f8fd0d0e752020f806c1))
* **demo:** 新增弹出层/手势/骨架屏/表单/缓存 5 个示例页 ([cc4d6e1](https://git.yourcompany.com/robot/robot-h5/commit/cc4d6e10b33a6f277e9de2e4f0faf4a94a6eeb7d))
* **demo:** 修复表单校验重复 + 新增客户档案列表/详情/表单demo ([eb1edb0](https://git.yourcompany.com/robot/robot-h5/commit/eb1edb082e8ad75ecb7de46cef06f36e21e5dc4f))
* **login:** iOS液态玻璃登录页 + 圆形品牌Logo设计 ([560e252](https://git.yourcompany.com/robot/robot-h5/commit/560e252c7cf6c72ad4e676b6e45128d179d4fb87))
* **logo:** 圆角方块高质感品牌Logo设计 ([7ae9fb5](https://git.yourcompany.com/robot/robot-h5/commit/7ae9fb50258e261fdea3f3b761a0c05ac285a198))
* **perf+ui:** 优化首屏性能、重设导航栏返回按钮、新增 C_Form/C_Table 组件 ([d79bda6](https://git.yourcompany.com/robot/robot-h5/commit/d79bda6a9444339df5a42b93b0f9f9279d326de0))
