<template>
    <div class="layout">
        <div ref="pageScroll" class="layout__content" data-page-scroll data-router-scroll>
            <RouterView v-slot="{ Component, route }">
                <transition
                    name="tab-fade"
                    :css="themeStore.isPageAnimate"
                    :mode="themeStore.isPageAnimate ? 'out-in' : 'default'"
                    @enter="restorePageScroll"
                >
                    <KeepAlive :include="routeStore.keepAliveComponents" :max="10">
                        <component :is="Component" :key="route.name" />
                    </KeepAlive>
                </transition>
            </RouterView>
        </div>

        <VanTabbar v-if="tabBarMenus.length" route fixed placeholder class="layout__tabbar">
            <VanTabbarItem v-for="menu in tabBarMenus" :key="menu.path" replace :to="menu.path">
                <template #icon="{ active }">
                    <C_Icon
                        :name="menu.icon || ''"
                        :size="22"
                        :color="active ? 'var(--ds-accent)' : 'var(--ds-text-tertiary)'"
                    />
                </template>
                {{ menu.title }}
            </VanTabbarItem>
        </VanTabbar>
    </div>
</template>

<script setup lang="ts">
    import './index.scss';
    defineOptions({ name: 'MainLayout' });
    import { useRouter } from 'vue-router';
    import { useRouteStore } from '@/store/modules/route';
    import { usePermissionStore } from '@/store/modules/permission';
    import { useThemeStore } from '@/store/modules/theme';
    import { usePageScroll } from '@/hooks/usePageScroll';
    import { appProfile } from '@/config/app-profile';

    const router = useRouter();
    const routeStore = useRouteStore();
    const permissionStore = usePermissionStore();
    const themeStore = useThemeStore();
    const pageScroll = ref<HTMLElement | null>(null);
    const { restorePageScroll } = usePageScroll(pageScroll);
    const tabRoutes = appProfile.tabs.map(path => router.resolve(path));
    const tabBarMenus = computed(() => {
        const serverMenus = new Map(permissionStore.getTabBarMenus.map(menu => [menu.path, menu]));
        const tabs = [];
        for (const { path, meta } of tabRoutes) {
            const server = serverMenus.get(path);
            if (appProfile.permissions === 'required' && meta.permissionPath && !server) continue;
            tabs.push({
                path,
                title: server?.menuName || meta.title,
                icon: server?.icon || meta.icon,
            });
        }
        return tabs;
    });
</script>
