import type { App } from 'vue';
import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router';
import { ErrorPageRoute, LoginRoute, PortalContextErrorRoute } from './base';
import { createPageRoutes } from './menu';
import { accountRoutes, businessRoutes, demoRoutes, standaloneRoutes } from './modules.mjs';
import { createRouterGuards } from './router-guards';

// 直接引用 Vite 注入的布尔常量，构建时可移除未启用页面的动态 import。
const pages = createPageRoutes([
    ...(__ROBOT_HOST_AUTH__ ? [] : standaloneRoutes),
    ...businessRoutes,
    ...(__ROBOT_ACCOUNT__ ? accountRoutes : []),
    ...(__ROBOT_DEMOS__ ? demoRoutes : []),
]);
const createHistory = import.meta.env.VITE_HASH_ROUTE ? createWebHashHistory : createWebHistory;

const router = createRouter({
    history: createHistory(import.meta.env.VITE_PUBLIC_PATH),
    routes: [
        ...(__ROBOT_HOST_AUTH__ ? [] : [LoginRoute]),
        PortalContextErrorRoute,
        ErrorPageRoute,
        ...pages,
    ],
    strict: true,
    scrollBehavior: () => ({ left: 0, top: 0 }),
});

export function setupRouter(app: App) {
    // 先安装守卫，初始深链接也走鉴权和公司上下文检查。
    createRouterGuards(router);
    app.use(router);
}

export default router;
