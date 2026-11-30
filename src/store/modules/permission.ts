import { acceptHMRUpdate, defineStore } from 'pinia';
import { store } from '@/store';
import type { ApiMenuItem } from '#/Permission/type';
import { appProfile } from '@/config/app-profile';

interface PermissionState {
    /** 后端返回的原始菜单树 */
    menuList: ApiMenuItem[];
    /** 按钮级权限码集合 */
    buttonPermissions: string[];
    status: 'idle' | 'loading' | 'ready' | 'denied' | 'error';
}

export const usePermissionStore = defineStore('app-permission-store', {
    state: (): PermissionState => ({
        menuList: [],
        buttonPermissions: [],
        status: 'idle',
    }),
    getters: {
        /** 所有可访问的路由路径（扁平化） */
        getAllowedPaths(): string[] {
            return flattenMenuPaths(this.menuList);
        },
        /** TabBar 可见菜单（顶级目录下 menuType=M 且 visible=true） */
        getTabBarMenus(): ApiMenuItem[] {
            return extractTabBarMenus(this.menuList);
        },
        /** 检查是否有指定按钮权限 */
        hasPermission() {
            return (code: string) =>
                (appProfile.permissions === 'demo' && this.buttonPermissions.length === 0) ||
                (this.status === 'ready' && this.buttonPermissions.includes(code));
        },
    },
    actions: {
        setPermissions(menuList: ApiMenuItem[], buttonPermissions: string[]) {
            const status = appProfile.permissions === 'required' && flattenMenuPaths(menuList).length === 0 ? 'denied' : 'ready';
            this.$patch({ menuList, buttonPermissions, status });
        },

        /** 判断指定路由路径是否有权访问 */
        isRouteAllowed(path: string): boolean {
            if (appProfile.permissions === 'demo') return true;
            return this.status === 'ready' && this.getAllowedPaths.includes(path);
        },

        /** 重置权限（登出时调用） */
        resetPermissions() {
            this.$reset();
        },
    },
});

/** 递归提取所有菜单路径 */
function flattenMenuPaths(menus: ApiMenuItem[]): string[] {
    const paths: string[] = [];
    for (const menu of menus) {
        if (menu.menuType !== 'B' && menu.path) {
            paths.push(menu.path);
        }
        if (menu.children?.length) {
            paths.push(...flattenMenuPaths(menu.children));
        }
    }
    return paths;
}

/** 提取 TabBar 级别菜单 */
function extractTabBarMenus(menus: ApiMenuItem[]): ApiMenuItem[] {
    const visibleMenus: ApiMenuItem[] = [];
    const visit = (nodes: ApiMenuItem[]) => {
        for (const item of nodes) {
            if (item.visible === false) continue;
            if (item.menuType === 'M' && item.visible) visibleMenus.push(item);
            if (item.children?.length) visit(item.children);
        }
    };
    visit(menus);
    return [...new Map(visibleMenus.map(item => [item.path, item])).values()]
        .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0));
}

if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(usePermissionStore, import.meta.hot));
}

export function usePermissionStoreWidthOut() {
    return usePermissionStore(store);
}
