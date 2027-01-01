import { test, expect, type Page } from '@playwright/test';

const profile = process.env.E2E_PROFILE || 'standalone';
const menus = [
    {
        menuId: 1, menuName: '主目录', menuType: 'D', path: '/', visible: true,
        children: [{ menuId: 10, menuName: '首页', menuType: 'M', path: '/dashboard', visible: true, children: [] }],
    },
    {
        menuId: 2, menuName: '业务目录', menuType: 'D', path: '/', visible: true,
        children: [
            { menuId: 20, menuName: '客户档案', menuType: 'M', path: '/customerArchive', visible: true, children: [] },
            { menuId: 30, menuName: '我的', menuType: 'M', path: '/mine', visible: true, children: [] },
        ],
    },
];
const user = { userId: 'preview-user', username: 'preview', nickname: 'Preview User', avatar: '', cover: '', gender: 0, phone: '' };

async function mockBackend(page: Page, baseURL: string) {
    const applicationOrigin = new URL(baseURL).origin;
    const { runtime } = await (await page.request.get(`${baseURL}env.json`)).json();
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin === applicationOrigin && !url.pathname.startsWith(`${runtime.apiPrefix}/`)) return route.continue();
        // 所有 API 在本机拦截；生产 profile smoke 不访问真实账号/宿主/业务服务。
        const responses: Record<string, unknown> = {
            '/captcha': { captchaId: 'preview-captcha', image: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><text x="8" y="28">1234</text></svg>') },
            '/login': { token: 'preview-token' },
            '/getUserInfo': user,
            '/system/menu/getRouters': menus,
            '/system/menu/getPermissions': ['customer:add', 'customer:edit', 'customer:delete'],
            '/customer/list': [],
        };
        const endpoint = Object.keys(responses).find(path => url.pathname.endsWith(path));
        if (!endpoint) return route.abort('blockedbyclient');
        return route.fulfill({ json: { code: 2000, data: responses[endpoint], message: 'ok' } });
    });
}

test('独立用户上传失败只请求一次，缺少图片地址时不更新头像', async ({ page, baseURL }) => {
    test.skip(profile !== 'standalone', '独立预设的头像上传');
    await mockBackend(page, baseURL!);
    let uploads = 0;
    let saves = 0;
    await page.route('**/upload', route => {
        uploads++;
        return route.fulfill(uploads === 1 ? { status: 503, body: '' } : { json: { url: '  ' } });
    });
    await page.route('**/user/profile', route => {
        saves++;
        return route.abort();
    });
    await page.goto('login');
    await page.getByPlaceholder('用户名', { exact: true }).fill('preview');
    await page.getByPlaceholder('密码', { exact: true }).fill('preview-password');
    await page.getByPlaceholder('验证码', { exact: true }).fill('1234');
    await page.getByRole('button', { name: '登录', exact: true }).click();
    await expect(page.locator('.dashboard__name')).toHaveText('Preview User');
    await page.goto('editUserInfo');
    const input = page.locator('.edit-info-page__avatar-hero input[type=file]');
    const file = { name: 'avatar.png', mimeType: 'image/png', buffer: Buffer.from('test-avatar') };
    await input.setInputFiles(file);
    await expect(page.getByText('图片上传失败，请重试')).toBeVisible();
    expect(uploads).toBe(1);
    await input.setInputFiles(file);
    await expect(page.getByText('未收到图片地址，头像或封面未更新')).toBeVisible();
    expect(uploads).toBe(2);
    expect(saves).toBe(0);
});

test('正式产物按预设和部署前缀启动，入口资源可用', async ({ page, request, baseURL }) => {
    const errors: string[] = [];
    const missingAssets: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (/\.(?:js|css)(?:\?|$)/.test(response.url()) && response.status() >= 400) missingAssets.push(response.url()); });
    await mockBackend(page, baseURL!);
    const response = await request.get(`${baseURL}env.json`);
    expect(response.ok()).toBe(true);
    const identity = await response.json();
    expect(identity.runtime.profile).toBe(profile);
    expect(identity.runtime.publicPath).toBe(new URL(baseURL!).pathname);
    await page.goto('');
    await expect(page.locator('#app-shell')).toHaveCount(0);
    await expect(page.locator('.app-provider')).toBeVisible();
    if (profile === 'integrated') {
        await expect(page.locator('.login-page')).toHaveCount(0);
        await expect(page.getByRole('tablist')).toHaveCount(0);
    } else await expect(page.locator('.login-page')).toBeVisible();
    expect(missingAssets).toEqual([]);
    expect(errors).toEqual([]);
});

test('独立正式产物真实登录链、Tab 裁剪与业务深链刷新', async ({ page, baseURL }) => {
    test.skip(profile !== 'standalone', '宿主认证契约由 host-contract 覆盖');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await mockBackend(page, baseURL!);
    await page.goto('login');
    await expect(page.getByPlaceholder('用户名', { exact: true })).toHaveValue('');
    await expect(page.getByPlaceholder('密码', { exact: true })).toHaveValue('');
    await expect(page.locator('.login-form__captcha-img')).toBeVisible();
    await page.getByPlaceholder('用户名', { exact: true }).fill('preview');
    await page.getByPlaceholder('密码', { exact: true }).fill('preview-password');
    await page.getByPlaceholder('验证码', { exact: true }).fill('1234');
    await page.getByRole('button', { name: '登录', exact: true }).click();
    await expect(page.locator('.dashboard__name')).toHaveText('Preview User');
    const tabs = page.getByRole('tablist');
    await expect(tabs).toBeVisible();
    await expect(tabs.getByText('组件', { exact: true })).toHaveCount(0);
    await expect(tabs.getByText('模板', { exact: true })).toHaveCount(0);
    await expect(tabs.getByText('能力', { exact: true })).toHaveCount(0);
    await tabs.getByText('客户档案', { exact: true }).click();
    await expect(page.locator('.customer-list')).toBeVisible();
    await page.reload();
    await expect(page.locator('.customer-list')).toBeVisible();
    await expect(page.locator('.login-page')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('独立正式产物重查权限成功后保留当前用户资料', async ({ page, baseURL }) => {
    test.skip(profile !== 'standalone', '使用独立预设本地登录');
    await mockBackend(page, baseURL!);
    let menusUnavailable = true;
    await page.route('**/system/menu/getRouters*', route => menusUnavailable
        ? route.fulfill({ json: { code: 5000, message: '权限请求暂时失败', data: null } })
        : route.fallback());
    await page.goto('login');
    await page.getByPlaceholder('用户名', { exact: true }).fill('preview');
    await page.getByPlaceholder('密码', { exact: true }).fill('preview-password');
    await page.getByPlaceholder('验证码', { exact: true }).fill('1234');
    await page.getByRole('button', { name: '登录', exact: true }).click();
    await expect(page.getByRole('heading', { name: '应用暂不可用' })).toBeVisible();

    menusUnavailable = false;
    await page.getByRole('button', { name: '重新校验' }).click();
    await expect(page.locator('.dashboard__name')).toHaveText('Preview User');
    await page.reload();
    await expect(page.locator('.dashboard__name')).toHaveText('Preview User');
});

test('独立正式产物按发起页面处理资料保存的 403', async ({ page, baseURL }) => {
    test.skip(profile !== 'standalone', '使用独立预设的个人中心');
    await mockBackend(page, baseURL!);
    let release!: () => void;
    const delayed = new Promise<void>(resolve => { release = resolve; });
    let saves = 0;
    await page.route('**/user/profile', async route => {
        if (++saves === 2) await delayed;
        return route.fulfill({ status: 403, json: { code: 403, message: 'Forbidden', data: null } });
    });
    await page.goto('login');
    await page.getByPlaceholder('用户名', { exact: true }).fill('preview');
    await page.getByPlaceholder('密码', { exact: true }).fill('preview-password');
    await page.getByPlaceholder('验证码', { exact: true }).fill('1234');
    await page.getByRole('button', { name: '登录', exact: true }).click();
    await expect(page.locator('.dashboard__name')).toHaveText('Preview User');

    await page.goto('editNickname');
    const nickname = page.getByPlaceholder('请输入昵称（2-12字）');
    await nickname.fill('PreviewNext');
    const save = page.getByRole('button', { name: '保存', exact: true });
    await save.click();
    await expect(page.getByRole('heading', { name: '暂无访问权限' })).toBeVisible();
    await page.getByRole('button', { name: '重新校验' }).click();
    await expect(nickname).toHaveValue('Preview User');

    try {
        await nickname.fill('PreviewLate');
        const pending = page.waitForRequest(request => request.method() === 'PUT' && request.url().endsWith('/user/profile'));
        await save.click();
        await pending;
        await page.getByRole('button', { name: '返回' }).click();
        await expect(page.locator('.dashboard__name')).toHaveText('Preview User');
        const rejected = page.waitForResponse(response => response.status() === 403 && response.url().endsWith('/user/profile'));
        release();
        await (await rejected).finished();
        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(page.getByRole('heading', { name: '暂无访问权限' })).toHaveCount(0);
    } finally { release(); }
});

test('正式产物从浏览器缓存恢复后检查版本，刷新前保护输入', async ({ page, baseURL }) => {
    test.skip(profile !== 'standalone', '使用独立预设的真实登录表单');
    await mockBackend(page, baseURL!);
    const identityUrl = `${baseURL}env.json`;
    const identity = await (await page.request.get(identityUrl)).json();
    let checks = 0;
    await page.route(identityUrl, route => {
        checks++;
        return route.fulfill({ json: { ...identity, build: { ...identity.build, builtAt: '2099-01-01T00:00:00.000Z' } } });
    });
    await page.clock.install();
    await page.goto('login');
    const username = page.getByPlaceholder('用户名', { exact: true });
    await username.fill('draft-user');

    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    await page.clock.fastForward(31000);
    expect(checks).toBe(0);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await page.clock.fastForward(31000);

    const reload = page.getByRole('button', { name: '立即刷新' });
    await expect(reload).toBeVisible();
    const confirmation = page.waitForEvent('dialog').then(async dialog => {
        const message = dialog.message();
        await dialog.dismiss();
        expect(message).toContain('尚未保存');
    });
    await Promise.all([confirmation, reload.click()]);
    await expect(username).toHaveValue('draft-user');
    await expect(page).toHaveURL(`${baseURL}login`);
    await page.clock.fastForward(31000);
    expect(checks).toBe(1);
});
