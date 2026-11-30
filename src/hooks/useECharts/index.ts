import { computed, onScopeDispose, watch, type Ref } from 'vue';
import { useEventListener, useResizeObserver } from '@vueuse/core';
import type { EChartsOption } from 'echarts';
import { useThemeStore } from '@/store/modules/theme';
import echarts from './echarts';

export function useECharts(element: Ref<HTMLDivElement | null>, theme: 'light' | 'dark' | 'default' = 'default') {
    const themeStore = useThemeStore();
    const mode = computed(() => theme === 'default' ? themeStore.themeMode : theme);
    type ChartOptions = { options: EChartsOption; clear: boolean };
    let chart: echarts.ECharts | undefined;
    let chartMode: 'light' | 'dark' | undefined;
    let requested: ChartOptions | undefined;
    let applied: ChartOptions | undefined;

    function updateChart(instance: echarts.ECharts, request: ChartOptions, colorMode: 'light' | 'dark', width: number, height: number) {
        if (instance.getWidth() !== width || instance.getHeight() !== height) instance.resize({ width, height });
        if (applied === request) return;
        const { options, clear } = request;
        instance.setOption(colorMode === 'dark' ? { backgroundColor: 'transparent', ...options } : options, { notMerge: clear });
        applied = request;
    }

    function syncChart() {
        const target = element.value;
        const colorMode = mode.value;
        if (chart && (chart.getDom() !== target || chartMode !== colorMode)) dispose();
        if (!target || !requested) return;
        const { clientWidth: width, clientHeight: height } = target;
        if (!width || !height) return;

        chart ??= echarts.init(target, colorMode, { renderer: 'svg' });
        chartMode = colorMode;
        updateChart(chart, requested, colorMode, width, height);
    }

    function dispose() {
        chart?.dispose();
        chart = undefined;
        applied = undefined;
    }

    if (typeof ResizeObserver === 'function') useResizeObserver(element, syncChart);
    else useEventListener(window, 'resize', syncChart);
    watch([element, mode], syncChart, { flush: 'post' });
    onScopeDispose(dispose);

    return {
        setOptions(options: EChartsOption, clear = true) {
            requested = { options, clear };
            syncChart();
        },
    };
}
