import type { App } from 'vue';
import { showConfirmDialog } from 'vant';
import { requestAppReload } from '@/utils/runtime-recovery';

type BuildIdentity = typeof __BUILD_ID__;
const current = __BUILD_ID__;

function isNewBuild(identity: BuildIdentity | null): boolean {
    if (!identity || identity.application?.id !== current.application.id || !identity.build?.builtAt) return false;
    return identity.build.builtAt !== current.build.builtAt ||
        identity.build.commitSha !== current.build.commitSha ||
        identity.application.version !== current.application.version;
}

export function setupUpdater(app: App) {
    if (import.meta.env.DEV) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let checking = false;
    let notified = false;

    function startPolling() {
        if (timer === undefined && !notified) timer = setInterval(() => void checkVersion(), 30000);
    }

    function stopPolling() {
        clearInterval(timer);
        timer = undefined;
    }

    async function checkVersion() {
        if (checking || document.hidden) return;
        checking = true;
        try {
            const response = await fetch(`${import.meta.env.BASE_URL}env.json`, { cache: 'no-store' });
            if (!response.ok) return;
            const identity: BuildIdentity | null = await response.json();
            if (timer === undefined || document.hidden || !isNewBuild(identity)) return;
            notified = true;
            stopPolling();
            void showConfirmDialog({
                title: '发现新版本', message: '当前工作完成后，可刷新使用新版本。',
                confirmButtonText: '立即刷新', cancelButtonText: '稍后',
            }).then(requestAppReload).catch(() => undefined);
        } catch { /* 离线或返回非 JSON 时保留当前版本。 */ }
        finally { checking = false; }
    }

    startPolling();
    window.addEventListener('pagehide', stopPolling);
    window.addEventListener('pageshow', startPolling);
    app.onUnmount(() => {
        stopPolling();
        window.removeEventListener('pagehide', stopPolling);
        window.removeEventListener('pageshow', startPolling);
    });
}
