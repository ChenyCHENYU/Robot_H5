import { createScriptLoader } from '@/utils/script';

const loadOpenInstall = createScriptLoader(() => {
    if (typeof OpenInstall === 'function' && typeof OpenInstall.parseUrlParams === 'function') return OpenInstall;
});
const readyTimeout = 10000;

export function useOpenInstall(appKey: string) {
    const openInstall = shallowRef<OpenInstall>();
    const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
    let attempt = 0;
    let readyTimer: ReturnType<typeof setTimeout> | undefined;

    async function load() {
        if (status.value === 'loading' || status.value === 'ready') return;
        status.value = 'loading';
        const currentAttempt = ++attempt;
        const isCurrent = () => attempt === currentAttempt && status.value === 'loading';
        const fail = () => {
            if (!isCurrent()) return;
            clearTimeout(readyTimer);
            status.value = 'error';
        };

        try {
            const SDK = await loadOpenInstall(`https://res.openinstall.com/openinstall-${encodeURIComponent(appKey)}.js`);
            if (!isCurrent()) return;
            readyTimer = setTimeout(fail, readyTimeout);
            new SDK({
                appKey,
                onready(this: OpenInstall) {
                    if (!isCurrent()) return;
                    clearTimeout(readyTimer);
                    openInstall.value = this;
                    status.value = 'ready';
                },
            }, SDK.parseUrlParams());
        } catch { fail(); }
    }

    onMounted(load);
    onBeforeUnmount(() => {
        attempt++;
        clearTimeout(readyTimer);
    });

    return { openInstall, status, load };
}
