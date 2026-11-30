import { hexToRgba } from '@miracle-web/utils';
import { onScopeDispose, watch } from 'vue';
import { useThemeStore } from '@/store/modules/theme';

function linearizeHexChannel(hex: string): number {
    const channel = Number.parseInt(hex, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function getAccentTextColor(color: string): string {
    const luminance = 0.2126 * linearizeHexChannel(color.slice(1, 3))
        + 0.7152 * linearizeHexChannel(color.slice(3, 5))
        + 0.0722 * linearizeHexChannel(color.slice(5, 7));
    const blackContrast = (luminance + 0.05) / 0.05;
    const whiteContrast = 1.05 / (luminance + 0.05);
    return blackContrast >= whiteContrast ? '#000' : '#fff';
}

/** 主题副作用属于应用生命周期，离开设置页后依然生效。 */
export function useThemeRuntime() {
    const theme = useThemeStore();
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const syncSystem = () => { if (theme.followSystem) theme.setThemeMode(system.matches ? 'dark' : 'light'); };
    if (system.addEventListener) system.addEventListener('change', syncSystem);
    else system.addListener(syncSystem);
    onScopeDispose(() => {
        if (system.removeEventListener) system.removeEventListener('change', syncSystem);
        else system.removeListener(syncSystem);
    });
    watch(() => theme.followSystem, syncSystem, { immediate: true });
    watch(() => [theme.themeMode, theme.getThemeColor, theme.fontScale] as const, ([mode, color, scale]) => {
        const root = document.documentElement;
        const accentTint = hexToRgba(color, 24 / 255);
        root.classList.toggle('dark', mode === 'dark');
        root.classList.toggle('light', mode === 'light');
        root.style.setProperty('--ds-accent', color);
        root.style.setProperty('--ds-accent-hover', color);
        root.style.setProperty('--ds-accent-light', accentTint);
        root.style.setProperty('--ds-accent-bg', accentTint);
        root.style.setProperty('--ds-text-on-theme-accent', getAccentTextColor(color));
        root.style.setProperty('--ds-font-scale', String(scale));
    }, { immediate: true });
}
