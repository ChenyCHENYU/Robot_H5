import { acceptHMRUpdate, defineStore } from 'pinia';
import { showFailToast } from 'vant';
import { createScriptLoader } from '@/utils/script';

const loadEruda = createScriptLoader(() => {
    const { eruda } = window;
    if (typeof eruda?.init === 'function' && typeof eruda.destroy === 'function') return eruda;
});
let activeEruda: Window['eruda'];

export const useAppStore = defineStore('app-global-store', {
    state: () => ({ openEruda: false }),
    actions: {
        async setOpenEruda(enabled: boolean) {
            if (this.openEruda === enabled) return;
            this.openEruda = enabled;
            if (!enabled) {
                const eruda = activeEruda;
                activeEruda = undefined;
                try { eruda?.destroy(); }
                catch { showFailToast('调试工具关闭失败'); }
                return;
            }

            try {
                const eruda = await loadEruda('https://cdn.jsdelivr.net/npm/eruda');
                if (!this.openEruda || activeEruda) return;
                eruda.init();
                activeEruda = eruda;
            } catch {
                if (!this.openEruda) return;
                this.openEruda = false;
                showFailToast('调试工具加载失败，请重试');
            }
        },
    },
});

if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useAppStore, import.meta.hot));
}
