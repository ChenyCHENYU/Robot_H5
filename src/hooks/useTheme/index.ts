import { darken, lighten } from '@miracle-web/utils';
import { useThemeStore } from '@/store/modules/theme';
import type { ConfigProviderThemeVars } from 'vant';
import { storeToRefs } from 'pinia';

export function useTheme() {
    const themeStore = useThemeStore();
    const { getThemeMode } = storeToRefs(themeStore);

    const getThemeVars = (): ConfigProviderThemeVars => {
        const themeColor = themeStore.getThemeColor;
        const darkenStr = darken(themeColor, 25);
        const lightenStr = lighten(themeColor, 10);

        return {
            actionSheetCancelTextColor: themeColor,
            radioCheckedIconColor: themeColor,
            sliderActiveBackground: themeColor,
            cascaderActiveColor: themeColor,
            checkboxCheckedIconColor: themeColor,
            numberKeyboardButtonBackground: themeColor,
            pickerLoadingIconColor: themeColor,
            calendarRangeEdgeBackground: themeColor,
            calendarRangeMiddleColor: themeColor,
            calendarSelectedDayBackground: themeColor,
            stepperButtonRoundThemeColor: themeColor,
            switchOnBackground: themeColor,
            dialogConfirmButtonTextColor: themeColor,
            dropdownMenuOptionActiveColor: themeColor,
            dropdownMenuTitleActiveTextColor: themeColor,
            notifyPrimaryBackground: themeColor,
            circleColor: themeColor,
            noticeBarBackground: lightenStr,
            noticeBarTextColor: darkenStr,
            progressColor: themeColor,
            progressPivotBackground: themeColor,
            stepActiveColor: themeColor,
            stepFinishLineColor: themeColor,
            swipeIndicatorActiveBackground: themeColor,
            tagPrimaryColor: themeColor,
            navBarIconColor: themeColor,
            navBarTextColor: themeColor,
            paginationItemDefaultColor: themeColor,
            sidebarSelectedBorderColor: themeColor,
            tabsDefaultColor: themeColor,
            tabsBottomBarColor: themeColor,
            tabbarItemActiveColor: themeColor,
            treeSelectItemActiveColor: themeColor,
        };
    };

    // 切换主题
    const toggleTheme = computed({
        get: () => getThemeMode.value === 'dark',
        set: (dark: boolean) => {
            themeStore.setThemeMode(dark ? 'dark' : 'light');
        },
    });

    return {
        getThemeMode,
        getThemeVars,
        toggleTheme,
    };
}
