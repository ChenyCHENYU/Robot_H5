import { acceptHMRUpdate, defineStore } from 'pinia';
import { setting, type IThemeState } from '@/utils/const/theme';
import { decryptAES } from '@miracle-web/utils';
import { appStorageKey } from '@/utils/auth/session';
import { appProfile } from '@/config/app-profile';

const themeStorageKey = appStorageKey('THEME-SETTING');
const canReadLegacy = appProfile.mode === 'standalone' && import.meta.env.VITE_GLOB_APP_ID === 'robot-h5';

export const useThemeStore = defineStore('app-theme-store', {
    state: (): IThemeState => ({ ...setting }),
    getters: {
        getThemeMode(): 'light' | 'dark' {
            return this.themeMode;
        },
        getThemeColor(): string {
            if (typeof this.themeColor !== 'string') return setting.themeColor;

            const color = this.themeColor.trim();
            if (/^#[\da-f]{6}$/i.test(color)) return color;
            if (/^#[\da-f]{3}$/i.test(color)) return color.replace(/([\da-f])/gi, '$1$1');
            return setting.themeColor;
        },
    },
    actions: {
        setThemeMode(mode: 'light' | 'dark'): void {
            this.themeMode = mode;
        },
        setPageAnimateType(type: string): void {
            this.pageAnimateType = type;
        },
        setFontScale(scale: number): void {
            this.fontScale = Math.min(1.15, Math.max(0.85, scale));
        },
    },
    // 开启数据缓存
    persist: {
        key: themeStorageKey,
        // 读写均只保留偏好字段，旧缓存中的内置色盘不会进入 Pinia。
        pick: Object.keys(setting),
        storage: {
            getItem: key => localStorage.getItem(key) ?? (canReadLegacy ? localStorage.getItem('THEME-SETTING') : null),
            setItem: (key, value) => localStorage.setItem(key, value),
        },
        serializer: {
            serialize: JSON.stringify,
            deserialize: (value: string) => {
                try { return JSON.parse(value); }
                catch {
                    // 兼容旧版本生产环境的加密主题数据。
                    try { return JSON.parse(decryptAES(value)); }
                    catch { return { ...setting }; }
                }
            },
        },
    },
});

if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useThemeStore, import.meta.hot));
}
