import { createApp } from 'vue';
import App from './App.vue';
import router, { setupRouter } from './router';
import { setupSessionNavigation } from '@/router/session-navigation';
import { setupStore } from '@/store';
import { setupPlugins } from '@/plugins';
import { h5Core } from '@robot-h5/core';
import h5Config from './h5.config';
import { applyMbaseHostClass, installMbaseNavigation } from '@/platform/mbase';
import { reportPortalPageState } from '@/platform/mbase/page-state';
import { clearRuntimeRecovery, showRuntimeRecovery, type RecoveryOptions } from '@/utils/runtime-recovery';

let mounted = false;
let routeRecovery: RecoveryOptions | undefined;

function reportUnavailable() {
    void reportPortalPageState({ status: 'unavailable', title: '页面暂时无法加载', code: 'PAGE_LOAD_FAILED' });
}

// 保留当前页面及表单；重试失败的目标路由由用户发起，不自动刷新整个应用。
router.onError((_error, to) => {
    reportUnavailable();
    routeRecovery = {
        title: '页面暂时无法加载',
        message: '请检查网络后重试。当前页面的内容和输入会保留。',
        retry: mounted ? () => router.push(to.fullPath) : undefined,
        dismiss: mounted ? () => {
            void reportPortalPageState({ status: 'ready', title: String(router.currentRoute.value.meta.title || '') });
        } : undefined,
    };
    showRuntimeRecovery(routeRecovery);
});

router.afterEach((_to, _from, failure) => {
    if (failure || !routeRecovery) return;
    clearRuntimeRecovery(routeRecovery);
    routeRecovery = undefined;
});

async function bootstrap() {
    applyMbaseHostClass();
    const app = createApp(App);
    app.config.errorHandler = () => {
        reportUnavailable();
        showRuntimeRecovery({ title: '页面发生异常', message: '请重新加载应用后重试；重新加载前会提醒保留尚未保存的输入。' });
    };
    // 挂载状态管理
    setupStore(app);
    // 先初始化通用能力与可信门户 origin，再安装首路由导航上报。
    app.use(h5Core, h5Config);
    // 在首个路由完成前安装：返回缓存页时也会重新上报标题和导航状态。
    installMbaseNavigation(router);
    // 挂载路由
    setupSessionNavigation(router);
    setupRouter(app);
    // 挂载插件
    setupPlugins(app);
    await router.isReady();
    // 路由准备就绪后挂载APP实例
    app.mount('#app', true);
    mounted = true;

    // 等待首帧渲染完成后，平滑退出 App Shell 加载屏
    requestAnimationFrame(() => {
        const shell = document.getElementById('app-shell');
        if (shell) {
            shell.classList.add('shell-exit');
            const removeShell = () => {
                shell.remove();
                document.getElementById('app-shell-style')?.remove();
            };
            shell.addEventListener('transitionend', removeShell, { once: true });
            setTimeout(removeShell, 600);
        }
    });
}

void bootstrap().catch(() => {
    reportUnavailable();
    showRuntimeRecovery({ title: '应用暂时无法启动', message: '请检查网络后重新加载应用。' });
});
