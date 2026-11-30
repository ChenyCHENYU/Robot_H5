import { expect, test } from '@playwright/test';
import { demoModuleUrl, seedDemoSession } from './support/demo-fixtures';

test.beforeEach(({ page }) => seedDemoSession(page));

test('等价脚本 URL 共享请求，超时移除脚本并允许重试', async ({ page }) => {
    let requests = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/sdk-fixture.js', async route => {
        if (++requests === 1) {
            await pending;
            await route.abort();
            return;
        }
        await route.fulfill({
            contentType: 'application/javascript',
            body: 'document.documentElement.dataset.sdk = "ready";',
        });
    });
    await page.clock.install();
    await page.goto('demo');

    const shared = await page.evaluate(async moduleUrl => {
        const { createScriptLoader } = await import(/* @vite-ignore */ moduleUrl);
        const { dataset } = document.documentElement;
        const load = createScriptLoader(() => dataset.sdk);
        const absolute = load(new URL('sdk-fixture.js', document.baseURI).href);
        const relative = load('./sdk-fixture.js');
        void Promise.allSettled([absolute, relative]).then(results => {
            dataset.sdkResults = results.map(result => result.status).join(',');
        });
        document.addEventListener('test:retry-sdk', () => {
            void load('./sdk-fixture.js').then(result => { dataset.sdkRetry = result; });
        }, { once: true });
        return absolute === relative;
    }, demoModuleUrl('src/utils/script.ts'));
    try {
        expect(shared).toBe(true);
        await expect.poll(() => requests).toBe(1);
        await page.clock.fastForward(10001);
        await expect(page.locator('html')).toHaveAttribute('data-sdk-results', 'rejected,rejected');
        await expect(page.locator('script[src$="/sdk-fixture.js"]')).toHaveCount(0);
    } finally { release(); }

    await page.evaluate(() => document.dispatchEvent(new Event('test:retry-sdk')));
    await expect(page.locator('html')).toHaveAttribute('data-sdk-retry', 'ready');
    expect(requests).toBe(2);
    await expect(page.locator('script[src$="/sdk-fixture.js"]')).toHaveCount(1);
});

test('Eruda 加载失败可重新打开，关闭时忽略迟到的加载，成功后复用脚本', async ({ page }) => {
    let requests = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('https://cdn.jsdelivr.net/npm/eruda', async route => {
        if (++requests === 1) return route.abort();
        await pending;
        return route.fulfill({ contentType: 'application/javascript', body: `
            const counters = document.documentElement.dataset;
            window.eruda = {
                init() { counters.erudaInit = String(Number(counters.erudaInit) + 1); },
                destroy() { counters.erudaDestroy = String(Number(counters.erudaDestroy) + 1); }
            };
            counters.erudaInit = '0';
            counters.erudaDestroy = '0';
        ` });
    });
    await page.goto('demo');
    const toggle = page.locator('.van-cell').filter({ hasText: '调试工具' }).getByRole('switch');
    const html = page.locator('html');

    try {
        await toggle.click();
        await expect(page.getByText('调试工具加载失败，请重试')).toBeVisible();
        await expect(toggle).toHaveAttribute('aria-checked', 'false');

        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-checked', 'true');
        await expect.poll(() => requests).toBe(2);
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-checked', 'false');
    } finally { release(); }

    await expect(html).toHaveAttribute('data-eruda-init', '0');
    await toggle.click();
    await expect(html).toHaveAttribute('data-eruda-init', '1');
    await toggle.click();
    await expect(html).toHaveAttribute('data-eruda-destroy', '1');
    await toggle.click();
    await expect(html).toHaveAttribute('data-eruda-init', '2');
    expect(requests).toBe(2);
});

test('OpenInstall 脚本与初始化失败均可重试，过期回调无法启用操作', async ({ page }) => {
    let requests = 0;
    await page.route('https://res.openinstall.com/openinstall-3rqhu6.js', async route => {
        if (++requests === 1) return route.fulfill({ contentType: 'application/javascript', body: '// SDK export missing' });
        return route.fulfill({ contentType: 'application/javascript', body: `
            window.OpenInstall = class {
                static parseUrlParams() { return Object.fromEntries(new URLSearchParams(location.search)); }
                constructor(options, params) {
                    const state = document.documentElement.dataset;
                    const attempt = Number(state.openInstallAttempts || '0') + 1;
                    state.openInstallAttempts = String(attempt);
                    state.openInstallConfig = options.appKey + ':' + params.channel;
                    document.addEventListener('test:openinstall-ready-' + attempt, () => options.onready.call(this), { once: true });
                }
                install() { document.documentElement.dataset.openInstallClicked = 'true'; }
            };
        ` });
    });
    await page.clock.install();
    await page.goto('openInstall?channel=test');
    const retry = page.getByRole('button', { name: '重试', exact: true });
    const install = page.getByText('安装 App', { exact: true });
    const html = page.locator('html');
    const finish = (attempt: number) => page.evaluate(value => {
        document.dispatchEvent(new Event(`test:openinstall-ready-${value}`));
    }, attempt);

    await expect(retry).toBeVisible();
    await retry.click();
    await expect(html).toHaveAttribute('data-open-install-attempts', '1');
    await expect(html).toHaveAttribute('data-open-install-config', '3rqhu6:test');
    await expect(install).toHaveCount(0);

    await page.clock.fastForward(10001);
    await expect(retry).toBeVisible();
    await retry.click();
    await expect(html).toHaveAttribute('data-open-install-attempts', '2');
    await finish(1);
    await expect(page.getByRole('status').filter({ hasText: '正在加载 OpenInstall' })).toBeVisible();
    await expect(install).toHaveCount(0);

    await finish(2);
    await install.click();
    await expect(html).toHaveAttribute('data-open-install-clicked', 'true');
    expect(requests).toBe(2);
});
