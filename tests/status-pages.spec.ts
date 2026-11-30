import { expect, test } from '@playwright/test';
import { seedDemoSession } from './support/demo-fixtures';
import { appTestSettings } from './support/settings.mjs';

for (const colorScheme of ['light', 'dark'] as const) {
    test(`未知地址直接显示 404，登录入口可用（${colorScheme}）`, async ({ page }, testInfo) => {
        await page.setViewportSize(colorScheme === 'dark' ? { width: 320, height: 480 } : { width: 390, height: 844 });
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({ followSystem: true })), appTestSettings.themeStorageKey);
        await page.goto('removed-page');
        await expect(page.getByRole('heading', { name: '页面不存在' })).toBeVisible();
        await expect(page.locator('#app-shell')).toHaveCount(0);
        await expect(page.locator('html')).toHaveClass(new RegExp(colorScheme));
        const art = page.locator('.not-found__navigator');
        await expect.poll(() => art.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
        expect(await page.locator('.app-page-scroll').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        if (process.env.ROBOT_STATUS_CAPTURE === '1') {
            await page.screenshot({ path: testInfo.outputPath(`404-${colorScheme}.png`), animations: 'disabled', scale: 'css' });
        }
        await page.getByRole('button', { name: '前往登录' }).click();
        await expect(page).toHaveURL(/\/login$/);
        await expect(page.locator('.login-form')).toBeVisible();
    });
}

test('插画无法加载时显示备用图标，已登录可回到首页', async ({ page }) => {
    await seedDemoSession(page);
    await page.route('**/status-navigator.webp*', route => route.request().resourceType() === 'image' ? route.abort() : route.continue());
    await page.goto('404');
    await expect(page.locator('.status-page__symbol')).toBeVisible();
    await expect(page.getByRole('heading', { name: '页面不存在' })).toBeVisible();
    await page.getByRole('button', { name: '回到首页' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
});
