import { test, expect, type Page } from '@playwright/test';
import { demoModuleUrl } from './support/demo-fixtures';

const userStoreUrl = demoModuleUrl('src/store/modules/user.ts');
const httpUrl = demoModuleUrl('src/utils/http/index.ts');

async function login(page: Page) {
    await page.goto('login');
    const image = page.locator('.login-form__captcha-img');
    await expect(image).toBeVisible();
    const source = await image.getAttribute('src');
    const captcha = [...decodeURIComponent(source!.split(',').slice(1).join(',')).matchAll(/<text [^>]*>(\d)<\/text>/g)]
        .map(match => match[1]).join('');
    await page.getByPlaceholder('验证码', { exact: true }).fill(captcha);
    await page.getByRole('button', { name: '登录', exact: true }).click();
    await expect(page.locator('.dashboard__name')).toHaveText('CHENY');
}

test('切公司后取消旧请求，旧响应中的过期码不能清除新会话', async ({ page }) => {
    await login(page);
    let finishResponse: (() => void) | undefined;
    const responseSettled = new Promise<void>(resolve => { finishResponse = resolve; });
    let releaseResponse: (() => void) | undefined;
    const responseReady = new Promise<void>(resolve => { releaseResponse = resolve; });
    await page.route('**/api/session-late*', async route => {
        await responseReady;
        await route.fulfill({ json: { code: 4001, message: '旧会话过期', data: null } }).catch(() => undefined);
        finishResponse?.();
    });
    const requestStarted = page.waitForRequest('**/api/session-late*');
    const outcome = page.evaluate(async ({ httpUrl, userStoreUrl }) => {
        const { get } = await import(/* @vite-ignore */ httpUrl);
        const { useUserStore } = await import(/* @vite-ignore */ userStoreUrl);
        const user = useUserStore();
        const token = user.getToken;
        const pending = get('/session-late', undefined, { isShowMessage: false });
        const errorName = await pending.then(() => 'resolved', (error: Error) => error.name);
        return { errorName, tokenUnchanged: user.getToken === token };
    }, { httpUrl, userStoreUrl });
    await requestStarted;
    await page.evaluate(async moduleUrl => {
        const { useUserStore } = await import(/* @vite-ignore */ moduleUrl);
        useUserStore().setCompanyId('new-company');
    }, userStoreUrl);
    releaseResponse?.();
    const result = await outcome;
    await responseSettled;
    expect(result).toEqual({ errorName: 'SessionChangedError', tokenUnchanged: true });
    await expect(page.locator('.van-dialog')).toHaveCount(0);
});

test('第三方绝对URL不接收业务token，其过期码不改变本应用会话', async ({ page }) => {
    await login(page);
    let authorization: string | undefined;
    await page.route('https://untrusted.example.test/request*', async route => {
        ({ authorization } = route.request().headers());
        await route.fulfill({ json: { code: 4001, message: '外部服务会话无效', data: null } });
    });
    const unchanged = await page.evaluate(async ({ httpUrl, userStoreUrl }) => {
        const { get } = await import(/* @vite-ignore */ httpUrl);
        const { useUserStore } = await import(/* @vite-ignore */ userStoreUrl);
        const token = useUserStore().getToken;
        await get('https://untrusted.example.test/request', undefined, { isShowMessage: false }).catch(() => undefined);
        return useUserStore().getToken === token;
    }, { httpUrl, userStoreUrl });
    expect(authorization).toBeUndefined();
    expect(unchanged).toBe(true);
    await expect(page.locator('.van-dialog')).toHaveCount(0);
});
