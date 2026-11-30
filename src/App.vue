<template>
    <VanConfigProvider class="app-provider" :theme="getThemeMode" :theme-vars="themeVarsCache">
        <div class="app-viewport w-full flex flex-col overflow-hidden">
            <C_VirtualStatusBar />
            <!-- 用真实 div 承接 flex-1，避免 routerView v-slot fallthrough
                 把样式传递到子路由组件根元素导致内部滚动失效
                 overflow-y-auto 让非 Layout 的子页面（demo 等）可滚动 -->
            <div ref="pageScroll" class="app-page-scroll w-full flex-1 min-h-0 overflow-x-hidden overflow-y-auto" data-page-scroll data-router-scroll>
                <RouterView v-slot="{ Component, route }">
                    <!-- 免登录页不参与业务缓存/过渡，身份写入不会重建登录表单；
                         导航确认后与目标页在同一轮渲染中交接。 -->
                    <component v-if="isPreAuthRoute" :is="Component" :key="route.matched[0]?.path" @vue:mounted="restorePageScroll()" />
                    <transition
                        v-else
                        :name="themeStore.pageAnimateType"
                        :css="themeStore.isPageAnimate"
                        :mode="themeStore.isPageAnimate ? 'out-in' : 'default'"
                        @enter="restorePageScroll"
                    >
                        <KeepAlive :include="keepAliveComponents" :key="sessionKey" :max="20">
                            <component :is="Component" :key="route.matched[0]?.path" @vue:mounted="restorePageScroll()" />
                        </KeepAlive>
                    </transition>
                </RouterView>
            </div>
        </div>
    </VanConfigProvider>
</template>

<script setup lang="ts">
    import { useTheme } from '@/hooks/useTheme';
    import { useThemeStore } from '@/store/modules/theme';
    import { useRouteStore } from '@/store/modules/route';
    import { useUserStore } from '@/store/modules/user';
    import { useThemeRuntime } from '@/hooks/useTheme/runtime';
    import { PageEnum } from '@/enums/pageEnum';
    import { usePageScroll } from '@/hooks/usePageScroll';

    defineOptions({ name: 'App' });

    const { getThemeMode, getThemeVars } = useTheme();
    const themeStore = useThemeStore();
    const pageScroll = ref<HTMLElement | null>(null);
    const { restorePageScroll } = usePageScroll(pageScroll);

    useThemeRuntime();
    const route = useRoute();
    const routeStore = useRouteStore();
    const userStore = useUserStore();
    const keepAliveComponents = computed(() => ['MainLayout', ...routeStore.keepAliveComponents]);
    const isPreAuthRoute = computed(() =>
        route.path === PageEnum.BASE_LOGIN || route.path === PageEnum.PORTAL_CONTEXT_ERROR,
    );
    // 仅业务页面按身份隔离缓存，退出/换号/切公司后不复用旧会话组件。
    const sessionKey = computed(() => `${userStore.getToken}:${userStore.getCompanyId}`);

    // 缓存 themeVars 避免每次渲染都重新计算
    const themeVarsCache = computed(() => getThemeVars());
</script>
