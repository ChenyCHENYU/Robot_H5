# Robot_H5 构建、环境与产物身份证

本文面向使用 Robot_H5 创建业务子应用的开发、CI/CD 和发布人员。模板只有 H5 一个构建目标，所有企业环境的标准流水线统一执行 `pnpm build:h5`。

## 1. 核心约定

- `dev / sit / uat / pre / main` 分支分别映射 DEV、SIT、UAT、PRE、PRD。
- 企业环境默认预设由 `build/app-profiles.json` 的 `defaultDeployment` 决定。可用 `--profile standalone` 或 `--profile integrated` 按应用选择。DEV 默认 `demo`，Vercel 仅允许 `demo`。
- 企业 H5 环境只由标准发布分支决定，生产构建只允许从 `main` 分支发起。
- 每个子应用产物只生成一个自己的 `dist/env.json`。它用于诊断版本和部署环境，不参与运行时切换。
- 旧命令仍保留为兼容别名，但只能校验、不能覆盖当前分支环境；新流水线只使用 `pnpm build:h5`。
- Vercel DEMO 是模板演示站专用例外，继续通过 `pnpm build:vercel` 显式构建，不参与企业环境分支映射。

## 2. 配置文件

环境配置唯一来源是 `build/environments.json`：`shared` 保存跨环境共享默认值，各环境条目的 `values` 只声明差异，不再使用按环境拆分的 `.env.*` 文件。

| 环境条目 | 环境 | 模板默认预设 | 说明 |
| --- | --- | --- | --- |
| `development` | DEV | `demo` | 本地 Mock 与 HMR，也可显式选择两套正式预设 |
| `sit` | SIT | `integrated` | SIT mbase 子应用 |
| `uat` | UAT | `integrated` | UAT mbase 子应用 |
| `pre` | PRE | `integrated` | PRE mbase 子应用 |
| `production` | PRD | `integrated` | PRD mbase 子应用 |
| `vercel` | DEMO | `demo` | 静态演示站 |

环境名称、别名、Vite mode、分支映射及标题、应用 ID、部署路径、API 地址都在这张表维护。`VITE_APP_MODE` 与 `VITE_USE_MOCK` 由预设派生。`project.config.json` 保存初始化时各环境的网关与 API 前缀，`pnpm setup` 一次性更新环境配置。

独立和集成预设使用各环境配置的 API 地址与前缀。`demo` 预设沿用同源 `/api`，与内置 Mock 路由一致。可为真实开发环境配置其他前缀，通过 `ROBOT_H5_PROFILE=standalone pnpm dev` 访问。

`build/app-profiles.json` 配置各预设的首页、Tab 顺序和可选模块。构建前从 `src/router/modules.mjs` 校验 `home` 和 `tabs`，禁用模块中的页面、未注册路径均会触发配置错误。服务端菜单仍决定当前账号能访问的业务入口。

历史上已删除 `.env.test` 和 `.env.integrated`：`test` 只是 SIT 的旧名字；`integrated` 是运行模式，不是部署环境。按环境拆分的 `.env.*` 文件也已全部并入上表。

## 3. 构建命令

### 标准流水线

```bash
pnpm install --frozen-lockfile
pnpm template:validate
pnpm build:h5 --profile integrated
```

企业 H5 环境只有一个真源：当前 Git 标准发布分支。

- `dev → development`
- `sit → sit`
- `uat → uat`
- `pre → pre`
- `main → production`

CI 不需要设置 `DEPLOY_ENV`。若旧流水线仍传入 `DEPLOY_ENV` 或 `--env`，它们只作为一致性断言：例如 `sit` 分支声明 `uat` 会立即失败，无法覆盖成 UAT。`prd` 只保留为生产环境参数别名，不是 Git 分支；`prd` 和其他非标准分支不能构建企业 H5。

独立 H5 使用 `pnpm build:h5 --profile standalone`。预设也可通过 `ROBOT_H5_PROFILE` 选择。`--profile` 优先于环境变量。预览正式产物时使用相同预设，例如 `ROBOT_H5_PROFILE=standalone pnpm preview:dist --mode production`。

### 旧流水线兼容

| 旧命令 | 当前等价环境 | 状态 |
| --- | --- | --- |
| `pnpm build` | 当前分支 | 保留为 `build:h5` 兼容别名 |
| `pnpm build:sit` | SIT | 保留；仅在 `sit` 分支通过 |
| `pnpm build:pre` | PRE | 保留；仅在 `pre` 分支通过 |
| `pnpm build:test` | SIT | 保留；仅在 `sit` 分支通过 |
| `pnpm build:uat` | UAT | 保留；仅在 `uat` 分支通过 |
| `pnpm build:prod` | PRD | 保留；仅在 `main` 分支通过 |
| `pnpm build:integrated` | PRD integrated | 保留，仅在 `main` 分支通过 |
| `pnpm build:vercel` | DEMO | Vercel 演示站专用显式入口 |

企业环境兼容命令会打印迁移提示，但不会改变分支决定的构建结果。运维可按计划把它们统一替换为 `pnpm build:h5`。

## 4. `env.json` 的边界

构建完成后，应用根目录会生成：

```text
dist/env.json
```

它记录：

- 应用 ID、标题和版本；
- 环境、H5 目标、Vite mode、分支和 Commit；
- 是否基于脏工作区构建、构建时间和流水线编号；
- public path、API、上传地址、应用预设 `runtime.profile`、运行模式和可信 mbase origin。

`env.json` 只能包含公开诊断信息，不得放 Token、密码、OAuth secret 或私钥。`builtAt` 使用 `YYYY-MM-DD HH:mm:ss` 格式的中国标准时间，例如 `2026-08-05 15:44:32`；它是产物构建时间，实际部署时间应由发布平台记录。

### 基座与子应用会不会加载多个文件

不会。每个部署单元只负责自己的一个文件：

```text
/mbase/env.json             # wl-mbase 自己的产物身份证
/mbase/zl/env.json          # 品质子应用自己的产物身份证
/mbase/sb/env.json          # 设备子应用自己的产物身份证
```

正式产物在页面可见时每 30 秒检查自己的 `env.json`，应用 ID 相同且构建标识变化时提示一次。页面离开时暂停，从浏览器的前进后退缓存恢复时继续检查。嵌入 iframe 或 App WebView 后仍使用子应用自己的部署前缀，版本检查在首屏之后进行。用户选择刷新时，应用会先确认是否丢弃已有输入。

子应用不能把基座 `env.json` 当运行时配置源。API、public path 和可信 origin 必须在子应用构建时固化；否则基座升级或缓存变化会造成不可控的跨环境行为。

## 5. 初始化新项目

执行：

```bash
pnpm setup
```

初始化脚本会同步更新 DEV/SIT/UAT/PRE/PRD 的：

- `VITE_GLOB_APP_TITLE`；
- `VITE_GLOB_APP_ID`；
- `VITE_PUBLIC_PATH=/mbase/{应用缩写}/`；
- API Origin、API 前缀和上传地址；
- `VITE_MBASE_ORIGIN`。

Vercel 环境只同步应用标题和 ID，保持根路径与空后端地址。`demo` 预设启用 Mock。

初始化后逐环境复核 `build/environments.json` 的各环境 `values`，尤其是应用缩写、HTTPS 域名和 API 前缀。修改开发代理地址时更新 `project.config.json` 的 `localBackendUrl`，或通过 `--local-backend` 显式设置。输入配置中的 `environments.dev.webUrl` 也可用作开发代理地址。门户与 API 使用不同 Origin 时，初始化会保留已配置的独立 `VITE_MBASE_ORIGIN`。门户与原 API 同源时，它会随 API 地址更新。

## 6. 发布校验

```bash
pnpm template:validate
pnpm type-check
pnpm build:h5
pnpm test:compat
```

发布前确认：

1. 构建日志中的环境、分支、应用 ID 和 API 正确；
2. `dist/env.json` 与目标环境一致；
3. `dist/env.json` 不包含敏感字段；
4. 线上访问 `/{应用部署路径}/env.json` 返回 JSON 而不是 SPA `index.html`；
5. 从 mbase 进入时单头部、动态标题、Token、公司上下文和能力桥正常；
6. 独立打开开发或演示环境时仍走 standalone 行为；
7. PDA 构建产物不包含 `@layer` 和不兼容的桥接代码。

## 7. 常见阻断

| 提示 | 处理方式 |
| --- | --- |
| 无法从分支识别环境 | 切换到 `dev / sit / uat / pre / main` 标准发布分支 |
| 构建环境与分支冲突 | 切换到对应分支，不要绕过环境锁 |
| 禁止绕过统一构建入口 | 使用 `pnpm build:h5` 或仍受支持的 `build:*` 兼容命令 |
| 环境标识错误 | 检查 `build/environments.json` 对应环境条目 `values.VITE_ENV` |
| 集成预设或 HTTPS 校验失败 | 检查预设、API 和 `VITE_MBASE_ORIGIN`。本地集成允许完整 HTTP 回环 Origin |
| 产物缺少/不匹配 `env.json` | 停止部署，清理 `dist` 后重新构建 |
