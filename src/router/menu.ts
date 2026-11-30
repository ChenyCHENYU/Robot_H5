import type { RouteRecordRaw } from 'vue-router';
import { appProfile } from '@/config/app-profile';
import { RootRoute } from './base';

export function createPageRoutes(routes: RouteRecordRaw[]): RouteRecordRaw[] {
    const { home, tabs } = appProfile;
    if (tabs.length === 0) return [RootRoute, ...routes];

    const byPath = new Map(routes.map(route => [route.path, route]));
    const children = tabs.map(path => {
        const route = byPath.get(path);
        if (!route) throw new Error(`Tab 路由未启用：${path}`);
        byPath.delete(path);
        return { ...route, meta: { keepAlive: false, ...route.meta } };
    });

    return [{
        path: '/',
        name: 'MainLayout',
        meta: { title: 'Robot H5', keepAlive: true },
        redirect: home,
        component: () => import('@/layout/index.vue'),
        children,
    }, ...byPath.values()];
}
