# Skill：路由注册 route-register

> 触发词：`注册路由` / `添加菜单` / `注册页面`

## 输入

页面信息（路径、标题、是否缓存、是否菜单页）

## 操作

### 注册页面

在 `src/router/modules.mjs` 选择路由组。业务页面放入 `businessRoutes`，独立应用专用页面放入 `standaloneRoutes`，个人中心和演示页面分别放入 `accountRoutes` 和 `demoRoutes`。

```ts
{
    path: '/customerArchive',
    name: 'CustomerArchive',       // 必须与 defineOptions({ name }) 一致
    meta: {
        title: '客户档案',
        keepAlive: false,
    },
    component: () => import('@/views/customer/archive/index.vue'),
},
```

### 配置首页和 Tab

在 `build/app-profiles.json` 中设置所选预设的 `home` 和 `tabs`。Tab 页面可通过 `meta.icon` 提供默认图标。预设须启用相应路由组，修改后运行 `pnpm template:validate`。

## keepAlive 规则

| 页面类型 | keepAlive |
|----------|-----------|
| 列表页 | `true`（保留搜索条件 + 滚动位置） |
| 详情页 | `false` |
| 表单页 | `false` |

## 注意事项

- 路由 `name` = `defineOptions({ name })` = `<keep-alive :include>`，三者必须一致
- path 使用 camelCase（`/customerArchive`）
- name 使用 PascalCase（`CustomerArchive`）
