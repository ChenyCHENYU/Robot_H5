import { expect, test } from '@playwright/test';
import { demoModuleUrl, seedDemoSession } from './support/demo-fixtures';

test('图表容器可见后初始化，随尺寸和主题更新，离开后清理', async ({ page }) => {
    await seedDemoSession(page);
    await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
            const style = document.createElement('style');
            style.id = 'hide-test-charts';
            style.textContent = '.chart-card { display: none }';
            document.head.append(style);
        }, { once: true });
    });
    await page.goto('chart');
    const cards = page.locator('.chart-card');
    await expect(cards).toHaveCount(3);
    await expect(cards.locator('svg')).toHaveCount(0);
    await page.locator('#hide-test-charts').evaluate(style => style.remove());
    await expect(cards.locator('svg')).toHaveCount(3);

    const moduleUrl = demoModuleUrl('src/hooks/useECharts/echarts.ts');
    const target = cards.first().locator(':scope > div');
    const inspect = (element: Element, asyncModuleUrl: string) => import(/* @vite-ignore */ asyncModuleUrl).then(({ default: sdk }) => {
        const chart = sdk.getInstanceByDom(element);
        return chart ? { id: chart.id, width: chart.getWidth() } : null;
    });
    const original = await target.evaluate(inspect, moduleUrl);
    expect(original).not.toBeNull();
    await page.setViewportSize({ width: 320, height: 720 });
    await expect.poll(async () => (await target.evaluate(inspect, moduleUrl))?.width).not.toBe(original?.width);
    expect((await target.evaluate(inspect, moduleUrl))?.id).toBe(original?.id);

    await page.evaluate(async themeUrl => {
        const { useThemeStore } = await import(/* @vite-ignore */ themeUrl);
        useThemeStore().setThemeMode('dark');
    }, demoModuleUrl('src/store/modules/theme.ts'));
    await expect.poll(async () => (await target.evaluate(inspect, moduleUrl))?.id).not.toBe(original?.id);
    await expect(cards.locator('svg')).toHaveCount(3);

    const mountedElement = (await target.elementHandle())!;
    await page.getByRole('button', { name: '返回' }).click();
    await expect(cards).toHaveCount(0);
    expect(await mountedElement.evaluate(inspect, moduleUrl)).toBeNull();
});
