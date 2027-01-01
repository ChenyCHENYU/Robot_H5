<!-- 封面由 SVG 原图导出：node scripts/render-readme-banner.mjs -->
![Robot H5 — 企业移动应用，从浏览器到 App 与 PDA](docs/assets/robot-h5-banner.png)

<div align="center">
  <p><strong>一套移动应用底座，连接页面、业务与设备能力。</strong></p>
  <p>Vue 3 · TypeScript · Vite · Vant · UnoCSS · Pinia</p>
  <p>
    <a href="https://www.roboth5.top/">在线演示</a> ·
    <a href="#快速开始">快速开始</a> ·
    <a href="#选择使用场景">运行方式</a> ·
    <a href="#你能做什么">能力地图</a> ·
    <a href="#项目品牌">项目品牌</a> ·
    <a href="#接入业务">接入业务</a> ·
    <a href="#开发与发布">验证与发布</a> ·
    <a href="#文档导航">文档导航</a>
  </p>
</div>

## 项目定位

Robot H5 是企业移动端 Vue 应用模板。它提供登录、路由、权限、表单和业务示例，可独立运行，也可嵌入 wl-mbase、App 或 PDA 的 WebView。拍照、扫码和定位交由 [Robot H5 Core](https://github.com/ChenyCHENYU/Robot_H5_Core) 适配。此模板构建 H5，原生 App 和小程序的打包由对应宿主负责。

## 快速开始

推荐 **Node.js 24.x** 和 **pnpm 11.8.0**。也支持 Node 22.13 以上的 22.x，详见 [.nvmrc](./.nvmrc) 和 [package.json](./package.json)。

### 新建业务工程

```bash
npx --yes @agile-team/jh4j-cloud-cli@latest create my-h5 -t mobile.robot-h5 --yes --skip-install
cd my-h5
pnpm install --no-frozen-lockfile
pnpm dev
```

打开终端显示的地址。第一次安装可能同步团队依赖，审阅后将 `package.json` 和 `pnpm-lock.yaml` 一起提交。后续安装采用冻结锁文件。脚手架已执行初始化，无需重复运行 setup。

### 运行当前源码

```bash
pnpm install --frozen-lockfile
pnpm dev
```

未经初始化的完整源码默认打开[本地演示](http://localhost:8888/robot-h5/login)。演示登录采用预填账号，按图片输入验证码即可。短信演示码为 `123456`，发送后 5 分钟有效。正式预设关闭 Mock 和演示密码预填。

### 如何确认用到了哪个版本

| 你想核对 | 去哪里看 | 判断依据 |
| --- | --- | --- |
| JH4J 创建的模板 | 生成工程的 `.jhlc/project.json` | `template.id` 应为 `mobile.robot-h5`，`template.version` 是创建时使用的版本，`createdBy` 是脚手架版本 |
| npm 当前分发版本 | `npm view @agile-team/h5-template version --registry=https://registry.npmjs.org/` | JH4J 默认从这个独立包获取模板，更新 CLI 不会替换已有业务工程 |
| 克隆的源码 | `git rev-parse HEAD` 和 [template.manifest.json](./template.manifest.json) | 用提交与清单一起判断。开发分支、main 和 npm 同版本号也可能含不同文件 |
| 线上演示或部署包 | [演示站 env.json](https://www.roboth5.top/env.json) 或部署目录的 `env.json` | 看 `application.version`、`build.commitSha`、`build.dirty` 和 `runtime.profile`。演示使用 Mock，不能证明业务接口已接通 |
| 设备能力包 | `pnpm list @robot-h5/core --depth 0` | Core 独立发布，按消费工程的锁文件验收 |

**看到旧内网地址时**，先核对项目来源和运行预设。再检查 [build/environments.json](./build/environments.json) 里的目标环境、代理和可信门户地址。npm registry 只控制依赖下载。公开模板刻意使用本机或示例地址，接入前需要替换部署配置。

## 选择使用场景

|  | 独立 H5 `standalone` | wl-mbase 子应用 `integrated` | 本地演示 `demo` |
| --- | --- | --- | --- |
| 入口 | 应用首页，有本地登录 | 默认进入客户档案，由宿主交接会话 | 全部示例、登录和设备能力 |
| 导航 | 应用提供导航和 Tab | 宿主提供标题和返回，业务按钮留在页面内 | 应用提供导航和五个 Tab |
| 默认模块 | 首页、客户档案、个人中心 | 客户档案，默认无 Tab、账号页或演示页 | 完整演示 |
| 数据与权限 | 真实后端、必需权限配置 | 真实后端、公司上下文、必需权限配置 | Mock，可演示空权限兜底 |

[应用预设](./build/app-profiles.json)决定首页、Tab 和模块。[部署环境](./build/environments.json)决定 API、URL 前缀、部署路径和可信门户 Origin。两套正式预设都可以部署到 SIT、UAT、PRE 或生产。模板企业环境默认使用 `integrated`，已有项目从其他入口迁移时请先确认首页、Tab 和服务端菜单路径。

### 手动初始化新副本

新建项目时，先检查 [初始化配置](./project.config.json)，再预览和执行初始化。

```bash
pnpm run setup --yes --dry-run
pnpm run setup --yes
```

也可以直接运行 `pnpm run setup` 交互填写参数。初始化会先验证所有配置，再更新应用 ID、标题、各环境 API 和部署地址。新生成且尚未建立 Git 工作区的项目可加 `--no-standards`，保留 ESLint、类型检查与锁文件，关闭提交工具的启用配置。

开发 API 和 Vite 代理使用同一个有效地址。正式环境已配置独立的门户 Origin 时，调整 API 地址会保留该门户地址。`demo` 预设固定使用同源 `/api` 的内置 Mock，正式预设使用目标环境配置的 API 前缀。

### 独立 H5 对接真实服务

1. 在 [部署环境](./build/environments.json) 配置 API 地址、API 前缀和发布路径。开发环境同源请求可通过 `VITE_PROXY` 转发至本地 API。
2. 接通登录、验证码、用户信息与权限接口。注册、找回密码和个人中心按启用页面补齐对应接口。
3. 配置 [standalone 预设](./build/app-profiles.json) 的首页、Tab 和 `account`。`account: false` 关闭个人中心路由，保留本地登录。
4. 本地验证后，在对应的发布分支构建。

```bash
ROBOT_H5_PROFILE=standalone pnpm dev
pnpm build:h5 --profile standalone
```

### wl-mbase 子应用接入

1. 在目标环境配置 API 地址、部署路径和 `VITE_MBASE_ORIGIN`，并选择服务端同步公司或显式公司参数模式。
2. 将预设首页指向业务入口。默认无 Tab，需要时在 `tabs` 中明确列出启用的路由。示例业务的权限菜单路径是 `/customerArchive`。
3. 在宿主配置实际子应用 URL，从门户打开验证免登、换号、切公司和离页返回。直接打开缺少会话的集成页面时，会提示从门户重新打开。

```bash
pnpm dev:integrated
pnpm build:h5 --profile integrated
```

`pnpm dev:integrated` 使用 SIT 配置。需要本地宿主联调时，可运行 `ROBOT_H5_PROFILE=integrated pnpm dev`，并把开发环境的可信 Origin 和代理指向测试宿主及接口。接入步骤、协议状态与验收场景见 [wl-mbase 子应用集成](./docs/mbase-integration.md)。

例如，子应用内确实需要「客户档案」和「我的」两个 Tab 时，调整 `profiles.integrated`。`home` 和 `tabs` 填已启用路由的完整路径，`tabs` 最多五项。`pnpm template:validate` 和正式构建都会检查这些路径，遇到拼写错误或已关闭的模块时会列出问题项。启用个人中心前请确认宿主允许这类账号操作。

```json
{
  "home": "/customerArchive",
  "tabs": ["/customerArchive", "/mine"],
  "account": true,
  "demos": false
}
```

## 你能做什么

| 模块 | 当前能力 | 状态 |
| --- | --- | --- |
| 账号 | 登录、图形验证码、注册、短信演示、找回密码、修改密码 | 可验证的 Mock 流程；上线需接真实账号服务 |
| 客户档案 | 列表搜索与筛选、详情、新增、编辑、转化、公海、作废 | 接口驱动的完整演示 |
| 个人中心 | 昵称、签名、性别、行业、头像和封面 | 保存后同步用户状态；图片支持演示持久化 |
| 外观 | 浅色/深色、跟随系统、主题色、字体大小、减少动态效果 | 全局同步与持久化，主按钮文字随底色保持可读 |
| 公共组件 | 表单、移动列表、弹层、导航、图标、头像等 | 分页支持刷新与失败重试 |
| 设备能力 | 拍照、定位、扫码、NFC、文件、签名、录音、蓝牙等 15 个 Hook | Core 统一适配；可用性取决于设备、权限和宿主 |
| wl-mbase | 免登、公司上下文、动态标题、原生返回、单头部 | 已集成；发布前需验证真实宿主 |
| 领域模板 | 设备、物流、计量等领域入口 | **规划中**，入口明确标注状态 |

> 开发 Mock 数据在服务运行期间保存在内存；演示构建在浏览器保存到 `robot-demo:*`。客户数据按账号与公司隔离。演示数据不代表真实后端接口已对接。

Eruda 在打开「调试工具」时加载，OpenInstall 在进入其演示页面时加载。每个 SDK 的相同脚本地址共用一次加载，网络失败或超时后可通过开关或页面重试。正式预设默认关闭演示模块。

### 页面预览

| 登录 | 首页 | 客户档案 |
| :---: | :---: | :---: |
| [![Robot H5 登录页面](docs/assets/login.png)](docs/assets/login.png) | [![Robot H5 首页](docs/assets/dashboard.png)](docs/assets/dashboard.png) | [![客户档案页面](docs/assets/customer.png)](docs/assets/customer.png) |

## 项目结构

```text
Robot_H5/
├── src/
│   ├── api/              # 类型化接口，一业务模块一文件
│   ├── components/       # C_* 公共移动组件
│   ├── hooks/            # 分页、缓存、主题等组合函数
│   ├── platform/mbase/   # 宿主导航与公司上下文
│   ├── router/           # TabBar 与独立页面路由
│   ├── store/            # 用户、权限、主题、路由状态
│   ├── styles/           # 全局设计令牌与纯 Sass 工具
│   └── views/            # 首页、示例、账号、个人中心
├── mock/                 # 演示接口及独立数据仓库
├── types/                # 业务与组件类型
├── build/                # 环境配置和 Vite 插件
├── tests/                # 浏览器回归测试
├── scripts/              # 初始化、构建、契约与兼容性校验
└── docs/                 # 构建、宿主接入、设计与维护文档
```

```mermaid
flowchart LR
    Page[移动页面] --> UI[Vant / C_* 组件]
    Page --> API[类型化 API]
    API --> HTTP[响应校验 / 安全重试 / 会话处理]
    HTTP --> Backend[真实服务或演示 Mock]
    Page --> Core[Robot H5 Core]
    Core --> Browser[浏览器能力]
    Core --> Host[App / PDA / wl-mbase]
```

## 项目品牌

移动端直接读取 [品牌配置](./src/brand.config.json)。源码默认标题为 **Robot H5**。用 JH4J 创建时会写入所选标题，后续调整品牌只需修改这份配置和本地图片。

| 字段 | 用途 |
| --- | --- |
| `title` | 加载页、登录页产品名。业务页面标题仍由路由和宿主管理 |
| `subtitle` | 登录页副标题 |
| `logo` | 本地图片。将文件放入 `public/brand/logo.svg` 后填 `brand/logo.svg` |
| `copyright` | 页脚文字 |

标题必填。其余字段留空沿用原有文案和图案。修改后重启开发服务，部署前重新构建。Logo 路径无需填写域名或部署前缀。

## 接入业务

### Core 与移动端样式各自负责什么

| 需要处理的事 | 对应入口 | 验收重点 |
| --- | --- | --- |
| 应用启动与宿主 | [main.ts](./src/main.ts)、[平台层](./src/platform/mbase/) | 独立浏览器保留导航。门户只显示一个导航头，切换业务页同步标题和返回状态 |
| 扫码、定位、相机、上传 | [h5.config.ts](./src/h5.config.ts) 与 [Core](https://www.npmjs.com/package/@robot-h5/core) | 页面调用 Hook。设备权限、超时和取消都要有反馈，避免在业务页复制平台判断 |
| 主题和组件 | [设计令牌](./src/styles/variables.scss)、[主题运行时](./src/hooks/useTheme/runtime.ts) | 默认独立主题支持个人颜色。若接入[统一移动样式包](https://github.com/ChenyCHENYU/wl-skills-mobile-ui)，按已发布版本的说明核对全局 CSS、首屏缓存、Vant 提供器和用户选色入口 |
| 跨文档样式 | wl-mbase 和嵌入的 H5 分别接入 | iframe 与 WebView 不会继承另一份文档的 CSS。两端锁定同一套移动主题，分别检查明暗色、按钮高度和安全区 |

门户交接后，检查地址栏与返回路径中的会话参数是否已清除。反馈故障时请勿粘贴带会话信息的完整链接。客户档案编辑要核对返回记录的 ID，保存未确认时保留编辑内容。头像和封面上传失败后由用户重试，收到有效图片地址才更新资料。

### 页面与路由

页面目录使用 `index.vue`、`index.scss`、`data.ts`：模板与交互、页面样式、类型与静态配置分开维护。公共类型放在 `types/`，通过 `#/*` 导入。

- 在 [src/router/modules.mjs](./src/router/modules.mjs) 注册页面。`businessRoutes` 用于通用业务，`standaloneRoutes` 用于本地认证模式专属页面，`accountRoutes` 和 `demoRoutes` 分别由预设的 `account` 和 `demos` 控制。首页和 Tab 顺序统一配置在 [build/app-profiles.json](./build/app-profiles.json)，直接引用已注册的路径。
- 路由 `name` 与 `defineOptions({ name })` 一致，配置 `meta.title`。
- 需要缓存的页面配置 `meta.keepAlive`。App 和 Layout 各自管理其滚动容器，新页面实例从顶部进入，返回缓存页时恢复原位置。页面动画开关同时作用于 Tab 和普通页面。
- 自定义滚动区域标记 `data-page-scroll`，再把它的元素或 ref 传给 `useScrollCache`，也可以绑定该 Hook 返回的 `page` ref。路由出口的滚动由 App 和 Layout 管理。
- 同组件内仅 query/hash 变化、缓存页清空数据后重新加载、虚拟列表的定位需要页面定义恢复策略，不由上述默认行为推断。
- 404 和会话、权限、公司异常共用 `C_StatusPage`。业务异常优先给出下一步操作，故障码放在可展开的详情中。启动或分包失败的恢复界面内置于 `index.html`。
- 详情和编辑页在同一路径切换 `id` 时会取消旧读取。编辑提交绑定已加载的记录和表单快照，切到新增时恢复默认值。其他复用页面实例的业务页可参考 [客户记录加载](./src/views/demo/customer/useCustomerRecord.ts)。
- App/PDA 业务根页配置 `meta.mbaseRoot`，标题由路由完成事件统一上报。

### 接口与数据

```ts
import { get, post } from '@/utils/http';
import type { Customer, CustomerInput } from '#/Customer/type';

export const getCustomerList = () => get<Customer[]>('/customer/list');
export const addCustomer = (data: CustomerInput) => post<Customer>('/customer', data);
```

默认返回响应中的 `data`；成功码兼容 `200` 和 `2000`，业务失败抛出 `ApiError`。完整业务响应通过 `returnEnvelope` 显式获取，原生响应通过 `isReturnNativeResponse` 获取。GET/HEAD 的临时网络故障等待重试结果；POST/PUT/DELETE 不自动重试。

认证会话失效统一处理。业务页面可以通过 `useRouteAccessRecovery` 处理当前页面收到的 403，调用时传入请求发起时的 `router.currentRoute.value`。已离开的页面的响应不会接管新页面。权限重查会保留独立 H5 的用户资料。

列表可通过 [C_PullRefreshList](./src/components/C_PullRefreshList/README.md) 或 [C_Table](./src/components/C_Table/README.md) 的 `loadPage` 返回当前页数据，组件以该次调用的结果推进页码和刷新状态。表单的字段值和校验契约见 [C_Form](./src/components/C_Form/README.md)。

真实业务应使用服务端约定的路径和字段替换演示接口。集成模式的公司相关请求使用 `withMbaseCompanyContext`，持久化业务缓存使用 `getMbaseCompanyScopedKey`。

### 样式与图标

- 颜色、圆角、阴影使用 `--ds-*` 令牌，见 [设计系统](./DESIGN_SYSTEM.md)。
- 默认色盘在 [主题配置](./src/utils/const/theme.ts) 中维护。升级后立即使用新版色盘，保留旧用户已选的颜色。下次保存设置时，旧记录会更新为只包含主题模式、选中的主题色、字体比例、跟随系统和动画设置的格式。
- 全局 CSS 只加载一次；页面注入的 `styles/tools.scss` 只包含 Sass 工具。
- 外置 SCSS 使用 BEM 父级限定组件样式，不使用 SFC 的 `:deep()` 语法。
- 图标从源码收集为本地集合，支持离线。动态菜单新增图标加入 [iconify-extra.json](./src/plugins/iconify-extra.json)，未知图标显示本地兜底。
- 普通移动设备铺满屏幕；桌面使用手机预览容器；基座托管时遵循宿主尺寸和导航。

## 开发与发布

| 命令 | 检查内容 |
| --- | --- |
| `pnpm type-check` / `pnpm lint:check` | Vue / TypeScript 和 ESLint |
| `pnpm template:validate` | 模板约定、环境、预设与兼容约束 |
| `pnpm test:setup` | 在临时副本验证初始化、预检和关闭 Git 工具 |
| `pnpm test:e2e` | 本地演示的登录、滚动、主题、HTTP、权限操作和业务回归 |
| `pnpm build:h5 --profile standalone` | 以当前发布分支为环境，构建独立 H5 |
| `pnpm build:h5 --profile integrated` | 以当前发布分支为环境，构建宿主子应用 |
| `pnpm build:vercel` | 打包静态 Mock 演示站 |
| `pnpm test:assets` | 检查首屏 JS/CSS gzip 预算（正式 300 KiB，演示 360 KiB）、主题重复和旧 WebView 样式 |
| `pnpm test:compat` | 检查旧 WebView 和宿主约定 |

```bash
pnpm exec playwright install chromium webkit
E2E_BROWSER=all pnpm test:e2e
```

开发回归从当前环境读取应用 ID、访问前缀和端口。用 `pnpm run setup` 初始化为其他应用后可以直接运行相同命令。

正式产物需在构建后再运行预览测试。`E2E_PROFILE` 与 `dist/env.json` 一致，集成预览同时运行模拟门户和 API 的契约用例。

```bash
E2E_PREVIEW=1 E2E_PROFILE=integrated E2E_BROWSER=all pnpm test:e2e
```

已有开发服务时可复用。构建后先查 `dist/env.json` 的 `build.environment`、`runtime.profile` 和 `runtime.publicPath`，再部署整个 `dist/` 到对应路径。服务器应将应用路径下的前端路由回退到 `index.html`，使详情页和刷新可用。`index.html` 与 `env.json` 保持更新，带哈希资源可长缓存。首屏或分包加载失败时可重试。正式产物发现新版本时会提示刷新。两处刷新共用输入保护，当前页面发生过输入时会先确认，取消后可继续编辑。

正式环境仍按 `dev / sit / uat / pre / main` 分支映射，`--profile` 只选择应用预设。两套预设默认共用 `dist/`，后构建的结果会替换前一次产物。并行发布时使用隔离的工作区，或分别保存产物。详见 [构建与环境](./docs/build-and-environments.md)。

### 接入检查

- **菜单与权限**。正式预设按应用 ID 请求 `/system/menu/getRouters` 和 `/system/menu/getPermissions`，分别返回菜单树和按钮权限码。示例客户菜单配置 `/customerArchive`，写入按钮使用 `customer:add`、`customer:edit` 和 `customer:delete`。业务路由用 `meta.permissionPath` 对应菜单，详情和表单可沿用列表入口。业务 Tab 还要求对应菜单可见。权限请求失败可重新校验，写操作由服务端验证。
- **会话与缓存**。独立会话存放在本地应用命名空间，宿主会话限制在当前浏览上下文。换号、切公司或退出会清理页面缓存并使旧会话的请求失效。持久化业务草稿使用 `getMbaseCompanyScopedKey`。
- **宿主验收**。真实 App/PDA、钉钉和 iOS Safari 的键盘、安全区及返回手势需要按目标宿主验收。自动回归使用 Chromium、WebKit 和模拟宿主覆盖协议及渲染，设备相机、扫码等能力以目标设备结果为准。
- **按业务选择扩展**。PWA、国际化、离线写入及上传续传均按具体项目接入。续传和自动重试有赖于后端分片幂等协议。升级依赖后执行两种正式构建与移动端回归，安装继续使用冻结锁文件。

## 文档导航

| 文档 | 解决什么问题 |
| --- | --- |
| [构建、环境与产物身份证](./docs/build-and-environments.md) | 分支构建、兼容入口、发布核验 |
| [wl-mbase 子应用集成](./docs/mbase-integration.md) | 免登、公司切换、能力桥、标题与返回协议 |
| [PDA 与旧 WebView 兼容](./docs/pda-compatibility.md) | CSS 回退、构建目标与真机验收 |
| [设计系统](./DESIGN_SYSTEM.md) | 颜色、字号、间距和 Liquid Glass 使用边界 |
| [API 约定](./src/api/README.md) | 接口组织、响应处理与 Mock |
| [AI 编码规范](./AGENTS.md) | 项目目录、路由、组件与交付检查 |

---

内部私有项目 · UNLICENSED · © Robot H5
