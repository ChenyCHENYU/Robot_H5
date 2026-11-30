import { test, expect } from '@playwright/test';
import type { Router } from 'vue-router';
import { demoModuleUrl, seedDemoSession } from './support/demo-fixtures';

type MountedApp = HTMLElement & { __vue_app__: { config: { globalProperties: { $router: Router } } } };

test('入口脚本不可用时显示独立恢复界面，允许缩放', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 420 });
    await page.route('**/src/main.ts*', route => route.abort());
    await page.goto('login');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expect(page.getByRole('button', { name: '重新加载应用', exact: true })).toBeVisible();
    await expect(page.locator('#app-shell')).toHaveCount(0);
    expect(await page.getByRole('alertdialog').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.locator('meta[name="viewport"]').getAttribute('content')).not.toMatch(/user-scalable=no|maximum-scale=1/);
    if (process.env.ROBOT_STATUS_CAPTURE === '1') {
        await page.screenshot({ path: testInfo.outputPath('startup-recovery.png'), animations: 'disabled', scale: 'css' });
    }
});

test('路由分包失败保留原页面及输入，手动重新加载前提醒', async ({ page }) => {
    await seedDemoSession(page);
    await page.goto('keepAliveDemo');
    const input = page.getByPlaceholder('输入后离开页面再返回');
    await input.fill('需要保留的未保存输入');
    await page.route('**/src/views/mine/about/index.vue*', route => route.abort());
    let mainRequests = 0;
    page.on('request', request => { if (request.url().includes('/src/main.ts')) mainRequests++; });
    await page.getByRole('button', { name: '跳转子页', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expect(input).toHaveValue('需要保留的未保存输入');
    let confirmations = 0;
    page.once('dialog', async dialog => {
        expect(dialog.message()).toContain('尚未保存');
        confirmations++;
        await dialog.dismiss();
    });
    await page.getByRole('button', { name: '重新加载应用', exact: true }).click();
    expect(confirmations).toBe(1);
    await page.getByRole('button', { name: '返回当前页面', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(input).toHaveValue('需要保留的未保存输入');
    expect(mainRequests).toBe(0);
});

test('失败路由可由用户手动重试，不重启应用', async ({ page }) => {
    await seedDemoSession(page);
    await page.goto('keepAliveDemo');
    await expect(page.locator('.ka-page')).toBeVisible();
    await page.evaluate(async moduleUrl => {
        const router = (document.getElementById('app') as MountedApp).__vue_app__.config.globalProperties.$router;
        let attempts = 0;
        router.addRoute({
            path: '/runtime-retry', name: 'RuntimeRetry', meta: { title: '恢复验证' },
            component: async () => {
                if (++attempts === 1) throw new Error('模拟分包首次加载失败');
                return import(/* @vite-ignore */ moduleUrl);
            },
        });
        await router.push('/runtime-retry').catch(() => undefined);
    }, demoModuleUrl('src/views/mine/about/index.vue'));
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.getByRole('button', { name: '重试页面', exact: true }).click();
    await expect(page.locator('.about-page')).toBeVisible();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page).toHaveURL(/runtime-retry$/);
});

test('迟到的路由重试完成后保留更新的恢复面板', async ({ page }) => {
    await seedDemoSession(page);
    await page.goto('keepAliveDemo');
    await expect(page.locator('.ka-page')).toBeVisible();
    await page.evaluate(async moduleUrl => {
        const router = (document.getElementById('app') as MountedApp).__vue_app__.config.globalProperties.$router;
        let attempts = 0;
        router.addRoute({
            path: '/runtime-overlap', name: 'RuntimeOverlap', meta: { title: '恢复验证' },
            component: async () => {
                if (++attempts === 1) throw new Error('模拟分包首次加载失败');
                await new Promise<void>(resolve => document.addEventListener('test:finish-older-recovery', () => resolve(), { once: true }));
                return import(/* @vite-ignore */ moduleUrl);
            },
        });
        await router.push('/runtime-overlap').catch(() => undefined);
    }, demoModuleUrl('src/views/mine/about/index.vue'));
    const panel = page.getByRole('alertdialog');
    const retry = panel.getByRole('button', { name: '重试页面' });
    await retry.click();
    await expect(retry).toBeDisabled();
    await page.evaluate(() => {
        document.dispatchEvent(new CustomEvent('robot:recovery', {
            detail: {
                title: '更新的故障',
                retry: () => new Promise<void>(resolve => document.addEventListener('test:finish-newer-recovery', () => resolve(), { once: true })),
            },
        }));
    });
    await retry.click();
    await expect(retry).toBeDisabled();
    await page.evaluate(() => document.dispatchEvent(new Event('test:finish-older-recovery')));
    await expect(page).toHaveURL(/runtime-overlap$/);
    await expect(panel).toContainText('更新的故障');
    await expect(panel).toBeVisible();
    await expect(retry).toBeDisabled();
    await page.evaluate(() => document.dispatchEvent(new Event('test:finish-newer-recovery')));
    await expect(panel).toBeHidden();
});

test('键盘可视区变化滚动实际容器，失焦后不再补偿', async ({ page }) => {
    await page.goto('login');
    await expect(page.locator('.login-form')).toBeVisible();
    const result = await page.evaluate(async () => {
        const container = document.createElement('div');
        container.dataset.pageScroll = '';
        container.style.cssText = 'position:fixed;top:0;left:0;width:300px;height:320px;overflow-y:auto;z-index:100;';
        const content = document.createElement('div');
        content.style.cssText = 'padding-top:600px;padding-bottom:600px;';
        const input = document.createElement('textarea');
        input.style.cssText = 'display:block;height:60px;width:200px;';
        content.append(input); container.append(content); document.getElementById('app')!.append(container);
        const beforeWindow = window.scrollY;
        Object.defineProperty(window.visualViewport!, 'height', { configurable: true, value: 200 });
        input.focus({ preventScroll: true });
        window.visualViewport!.dispatchEvent(new Event('resize'));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const visible = input.getBoundingClientRect().bottom <= 192;
        const { scrollTop } = container;
        input.blur();
        container.scrollTop = 0;
        window.visualViewport!.dispatchEvent(new Event('resize'));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const afterBlur = container.scrollTop;
        const windowUnchanged = window.scrollY === beforeWindow;
        Reflect.deleteProperty(window.visualViewport!, 'height');
        container.remove();
        return { visible, scrollTop, afterBlur, windowUnchanged };
    });
    expect(result.visible).toBe(true);
    expect(result.scrollTop).toBeGreaterThan(0);
    expect(result.afterBlur).toBe(0);
    expect(result.windowUnchanged).toBe(true);
});
