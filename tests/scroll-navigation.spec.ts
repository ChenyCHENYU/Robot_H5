import { test, expect } from '@playwright/test';
import { seedDemoSession } from './support/demo-fixtures';
import { appTestSettings } from './support/settings.mjs';

test.beforeEach(async ({ page }) => { await seedDemoSession(page); });

test('Tab 新页从顶部进入，重新打开缓存首页恢复原位置', async ({ page }) => {
    await page.goto('dashboard');
    const content = page.locator('.layout__content');
    await expect(page.locator('.dashboard')).toBeVisible();
    await content.evaluate(el => { el.scrollTop = 180; });
    const saved = await content.evaluate(el => el.scrollTop);
    expect(saved).toBeGreaterThan(0);
    await page.getByRole('tablist').getByText('组件', { exact: true }).click();
    await expect(page.locator('.example-page')).toBeVisible();
    await expect(page.locator('.dashboard')).toHaveCount(0);
    await expect.poll(() => content.evaluate(el => el.scrollTop)).toBe(0);
    await content.evaluate(el => { el.scrollTop = 300; });
    await page.getByText('状态缓存', { exact: true }).click();
    await expect(page.locator('.ka-page')).toBeVisible();
    await expect.poll(() => page.locator('.app-page-scroll').evaluate(el => el.scrollTop)).toBe(0);
    await page.goBack();
    await expect(page.locator('.example-page')).toBeVisible();
    // 组件页没有 keepAlive，重新进入应从顶部开始。
    await expect.poll(() => content.evaluate(el => el.scrollTop)).toBe(0);
    await page.getByRole('tablist').getByText('首页', { exact: true }).click();
    await expect(page.locator('.dashboard')).toBeVisible();
    await expect(page.locator('.example-page')).toHaveCount(0);
    await expect.poll(() => content.evaluate(el => el.scrollTop)).toBe(saved);
});

test('关闭页面动画后 Tab 不启用淡入淡出，仍会回到页面顶部', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(key => {
        localStorage.setItem(key, JSON.stringify({ isPageAnimate: false }));
        document.addEventListener('transitionrun', event => {
            if (event.target instanceof Element && /tab-fade-.*-active/.test(event.target.className)) {
                document.documentElement.dataset.tabTransitionRan = 'true';
            }
        });
    }, appTestSettings.themeStorageKey);
    await page.goto('dashboard');
    const scroll = page.locator('.layout__content');
    await expect(page.locator('.dashboard')).toBeVisible();
    await scroll.evaluate(el => { el.scrollTop = 180; });
    await page.getByRole('tablist').getByText('组件', { exact: true }).click();
    await expect(page.locator('.example-page')).toBeVisible();
    await expect(page.locator('.dashboard')).toHaveCount(0);
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBe(0);
    expect(await page.locator('html').getAttribute('data-tab-transition-ran')).toBeNull();
});

for (const animate of [true, false]) {
    test(`缓存长列表到普通页从顶部进入，返回恢复滚动（动画${animate ? '开' : '关'}）`, async ({ page }) => {
        await page.addInitScript(({ key, animate }) => {
            localStorage.setItem(key, JSON.stringify({ isPageAnimate: animate }));
        }, { key: appTestSettings.themeStorageKey, animate });
        await page.goto('scrollCache');
        await expect(page.locator('.sc-page__item')).toHaveCount(10);
        const scroll = page.locator('.app-page-scroll');
        await scroll.evaluate(el => { el.scrollTop = 200; });
        const saved = await scroll.evaluate(el => el.scrollTop);
        expect(saved).toBeGreaterThan(0);
        await page.getByRole('button', { name: '子页面', exact: true }).click();
        await expect(page.locator('.about-page')).toBeVisible();
        await expect(page.locator('.sc-page')).toHaveCount(0);
        await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBe(0);
        await page.goBack();
        await expect(page.locator('.sc-page')).toBeVisible();
        await expect(page.locator('.about-page')).toHaveCount(0);
        await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBe(saved);
    });
}
