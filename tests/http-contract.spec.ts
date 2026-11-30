import { expect, test } from '@playwright/test';
import { demoModuleUrl } from './support/demo-fixtures';
import { appTestSettings } from './support/settings.mjs';

test('GET 重试次数接受有界整数，异常配置不会无限重发', async ({ page }) => {
    const attempts = new Map<string, number>();
    await page.route(url => url.pathname.startsWith(`${appTestSettings.apiPrefix}/retry-count-`), async route => {
        const path = new URL(route.request().url()).pathname;
        const count = (attempts.get(path) || 0) + 1;
        attempts.set(path, count);
        // 第五次让请求成功，旧实现超出上限后也能立即结束测试。
        await route.fulfill(count < 5 ? { status: 503 } : { json: { code: 200, data: true } });
    });
    await page.goto('login');
    const outcomes = await page.evaluate(async moduleUrl => {
        const { get } = await import(/* @vite-ignore */ moduleUrl);
        return Promise.all([1.5, 30].map(retryCount => get(`/retry-count-${retryCount}`, undefined, {
            withToken: false, isShowMessage: false, retryOptions: { retryCount, retryWaitTime: 0 },
        }).then(() => 'resolved', () => 'rejected')));
    }, demoModuleUrl('src/utils/http/index.ts'));
    expect(outcomes).toEqual(['rejected', 'rejected']);
    expect([...attempts.entries()]).toEqual(expect.arrayContaining([
        [`${appTestSettings.apiPrefix}/retry-count-1.5`, 2],
        [`${appTestSettings.apiPrefix}/retry-count-30`, 4],
    ]));
});
