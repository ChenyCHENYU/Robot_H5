import { test, expect, type Page } from '@playwright/test';
import { appTestSettings } from './support/settings.mjs';

test.skip(!appTestSettings.preview || appTestSettings.profile !== 'integrated', '仅在集成模式的构建产物上执行');

const { apiPrefix } = appTestSettings;

interface HostScenario {
    companyFails?: boolean;
    menuFails?: boolean;
    emptyMenus?: boolean;
    forbiddenBusiness?: boolean;
}

async function mockPlatform(page: Page, scenario: HostScenario = {}) {
    const requests: string[] = [];
    await page.route(url => url.pathname.startsWith(`${apiPrefix}/`), async route => {
        const path = new URL(route.request().url()).pathname.slice(apiPrefix.length);
        requests.push(path);
        if (path === '/hrms/user/changeCompany') {
            const json = scenario.companyFails ? { code: 5000, message: '同步失败', data: null } : { code: 200, message: 'ok', data: {} };
            await route.fulfill({ json });
            return;
        }
        if (path === '/system/menu/getRouters' && scenario.menuFails) {
            await route.fulfill({ json: { code: 5000, message: '权限服务暂不可用', data: null } }); return;
        }
        if (path === '/customer/detail' && scenario.forbiddenBusiness) {
            await route.fulfill({ status: 403, json: { code: 403, message: 'Forbidden', data: null } }); return;
        }
        const data: Record<string, unknown> = {
            '/getUserInfo': { userId: 'host-user', username: 'host-user', nickname: '门户用户', avatar: '', cover: '', gender: 0, phone: '' },
            '/system/menu/getRouters': scenario.emptyMenus ? [] : [{ menuId: 1, parentId: 0, menuName: '客户', menuType: 'M', path: '/customerArchive', orderNum: 1, visible: true }],
            '/system/menu/getPermissions': ['customer:add', 'customer:edit'],
            '/customer/list': [],
            '/customer/detail': { id: 17, name: '恢复验证客户' },
        };
        if (!(path in data)) throw new Error(`集成回归出现未声明的接口：${path}`);
        await route.fulfill({ json: { code: 2000, data: data[path], message: 'ok' } });
    });
    return requests;
}

const portalEntry = 'customerArchive?portal_token=contract-token&companyId=company-a&from=portal';

test('缺门户会话时显示本地恢复页，禁止登录页和默认Tab泄漏', async ({ page }) => {
    const requests = await mockPlatform(page);
    await page.goto('customerArchive');
    await expect(page.getByRole('heading', { name: '会话暂不可用' })).toBeVisible();
    await expect(page.locator('.login-page, .layout__tabbar')).toHaveCount(0);
    expect(requests).toEqual([]);
});

test('公司与权限就绪后进入业务页，并清理地址栏凭证', async ({ page }) => {
    const requests = await mockPlatform(page);
    await page.goto(`${portalEntry}&companyName=Demo&view=active#summary`);
    await expect(page.locator('.customer-list')).toBeVisible();
    await expect(page.locator('.login-page, .layout__tabbar')).toHaveCount(0);
    await expect(page).toHaveURL(/\/customerArchive\?view=active#summary$/);
    expect(requests.indexOf('/hrms/user/changeCompany')).toBeLessThan(requests.indexOf('/system/menu/getRouters'));
    expect(requests.indexOf('/system/menu/getRouters')).toBeLessThan(requests.indexOf('/customer/list'));
});

test('门户参数位于 hash 时，刷新不会重新消费交接凭证，保留业务筛选', async ({ page }) => {
    await mockPlatform(page);
    await page.goto('customerArchive?view=active#summary?portal_token=contract-token%26suffix&companyId=company-a&from=portal&filter=a?b');
    await expect(page.locator('.customer-list')).toBeVisible();
    await expect(page).toHaveURL(url =>
        url.search === '?view=active' && url.hash.startsWith('#summary?')
        && new URLSearchParams(url.hash.slice('#summary?'.length)).toString() === 'filter=a%3Fb',
    );
    await page.reload();
    await expect(page.locator('.customer-list')).toBeVisible();
    expect(page.url()).not.toContain('portal_token');
});

for (const path of ['./', 'customerArchive']) {
    test(`门户入口 ${path} 保留编码筛选值，历史记录不残留凭证片段`, async ({ page }) => {
        await mockPlatform(page);
        await page.goto(path + '#summary?filter=a%26b%2Bc%3Dd%23f&portal_token=contract-token%26suffix&companyId=company-a&from=portal');
        await expect(page.locator('.customer-list')).toBeVisible();
        const url = new URL(page.url());
        expect(url.pathname).toMatch(/\/customerArchive$/);
        expect(url.hash).toBe('#summary?filter=a%26b%2Bc%3Dd%23f');
        expect(await page.evaluate(() => JSON.stringify(history.state))).not.toMatch(/portal_token|contract-token|suffix/);
    });
}

test('公司交接失败后恢复原来的嵌套路由，回退与前进均不携带旧凭证', async ({ page }) => {
    const scenario = { companyFails: true };
    await mockPlatform(page, scenario);
    await page.route('**/previous-page', route => route.fulfill({ contentType: 'text/html', body: 'previous' }));
    await page.goto('previous-page');
    await page.goto('customerArchive?view=active#/customer/list?filter=a?b&portal_token=contract-token&companyId=company-a&from=portal');
    await expect(page.getByRole('heading', { name: '公司上下文未就绪' })).toBeVisible();
    expect(decodeURIComponent(page.url())).not.toContain('contract-token');
    scenario.companyFails = false;
    await page.getByRole('button', { name: '重新同步' }).click();
    await expect(page.locator('.customer-list')).toBeVisible();
    const clean = /customerArchive\?view=active#\/customer\/list\?filter=a\?b$/;
    await expect(page).toHaveURL(clean);
    await page.goBack();
    await expect(page).toHaveURL(/previous-page$/);
    await page.goForward();
    await expect(page).toHaveURL(clean);
    expect(await page.evaluate(() => JSON.stringify(history.state))).not.toContain('contract-token');
});

test('集成环境的无效业务地址显示404，可回到配置的业务首页', async ({ page }) => {
    await mockPlatform(page);
    await page.goto(portalEntry.replace('customerArchive?', 'removed-page?'));
    await expect(page.getByRole('heading', { name: '页面不存在' })).toBeVisible();
    await expect(page.locator('.layout__tabbar, .login-page')).toHaveCount(0);
    await page.getByRole('button', { name: '回到首页' }).click();
    await expect(page.locator('.customer-list')).toBeVisible();
    await expect(page).toHaveURL(/\/customerArchive$/);
});

test('公司初始化失败后，直接刷新业务地址仍不能越过门禁，成功重试可恢复', async ({ page }) => {
    const scenario: HostScenario = { companyFails: true };
    const requests = await mockPlatform(page, scenario);
    await page.goto(portalEntry);
    await expect(page.getByRole('heading', { name: '公司上下文未就绪' })).toBeVisible();
    await page.goto('customerArchive');
    await expect(page.getByRole('heading', { name: '公司上下文未就绪' })).toBeVisible();
    expect(requests).not.toContain('/customer/list');
    scenario.companyFails = false;
    await page.getByRole('button', { name: '重新同步' }).click();
    await expect(page.locator('.customer-list')).toBeVisible();
});

test('权限服务失败与空菜单分别显示不可用和无权限，不回退演示菜单', async ({ page }) => {
    const scenario: HostScenario = { menuFails: true };
    await mockPlatform(page, scenario);
    await page.goto(portalEntry);
    await expect(page.getByRole('heading', { name: '应用暂不可用' })).toBeVisible();
    scenario.menuFails = false;
    scenario.emptyMenus = true;
    await page.getByRole('button', { name: '重新校验' }).click();
    await expect(page.getByRole('heading', { name: '暂无访问权限' })).toBeVisible();
    await expect(page.locator('.layout__tabbar, .customer-list')).toHaveCount(0);
    scenario.emptyMenus = false;
    await page.getByRole('button', { name: '重新校验' }).click();
    await expect(page.locator('.customer-list')).toBeVisible();
});

test('详情接口403可展开故障信息，重新校验后回到同一条记录', async ({ page }, testInfo) => {
    const scenario = { forbiddenBusiness: true };
    await mockPlatform(page, scenario);
    await page.goto(portalEntry.replace('customerArchive?', 'customerDetail?id=17&'));
    await expect(page.getByRole('heading', { name: '暂无访问权限' })).toBeVisible();
    await expect(page.locator('.van-toast')).toHaveCount(0);
    if (process.env.ROBOT_STATUS_CAPTURE === '1') {
        await page.screenshot({ path: testInfo.outputPath('access-denied.png'), animations: 'disabled', scale: 'css' });
    }
    await expect(page.getByText('错误码：HTTP_403', { exact: true })).toBeHidden();
    await page.getByText('查看故障信息', { exact: true }).click();
    await expect(page.getByText('错误码：HTTP_403', { exact: true })).toBeVisible();
    scenario.forbiddenBusiness = false;
    await page.getByRole('button', { name: '重新校验' }).click();
    await expect(page.locator('.customer-detail__name')).toHaveText('恢复验证客户');
    expect(new URL(page.url()).searchParams.get('id')).toBe('17');
});

declare global {
    interface Window { portalMessages: Record<string, unknown>[] }
}

async function fakeIframeHost(page: Page, baseURL: string, untrusted = false) {
    const identity = await (await page.request.get(`${baseURL}env.json`)).json();
    const portalOrigin = untrusted ? 'https://untrusted.contract.test' : identity.runtime.mbaseOrigin;
    const childOrigin = 'https://h5.contract.test';
    const childURL = `${childOrigin}${new URL(baseURL).pathname}${portalEntry}`;
    await mockPlatform(page);
    // 两个 HTTPS origin 都在本机截获。静态资源代理到本地 preview，绝不访问真实门户。
    await page.route(`${childOrigin}/**`, async route => {
        const child = new URL(route.request().url());
        if (child.pathname.startsWith(`${apiPrefix}/`)) { await route.fallback(); return; }
        const localURL = new URL(child.pathname + child.search, baseURL).href;
        await route.fulfill({ response: await page.request.get(localURL) });
    });
    await page.route(`${portalOrigin}/**`, async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.startsWith(`${apiPrefix}/`)) { await route.fallback(); return; }
        if (path !== '/__robot_host_contract') { await route.fulfill({ status: 404, body: '' }); return; }
        await route.fulfill({ contentType: 'text/html', body: `<!doctype html><html><body>
            <iframe id="subapp" src="${childURL}" style="width:390px;height:844px;border:0"></iframe>
            <script>
            window.portalMessages=[];
            window.addEventListener('message',event=>{
                if(event.source===document.getElementById('subapp').contentWindow) window.portalMessages.push(event.data);
            });
            </script></body></html>` });
    });
    await page.goto(`${portalOrigin}/__robot_host_contract`);
    const frame = page.frameLocator('#subapp');
    await expect(frame.locator('.customer-list')).toBeVisible();
    return { frame, childOrigin };
}

test('可信iframe父页面收到真实标题/状态协议，并能广播退出清理子应用', async ({ page, baseURL }) => {
    const { frame, childOrigin } = await fakeIframeHost(page, baseURL!);
    await expect(frame.locator('.van-nav-bar, .layout__tabbar')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => window.portalMessages.some(message => message.title === '客户档案'))).toBe(true);
    await expect.poll(() => page.evaluate(() => window.portalMessages.some(message =>
        message.source === 'mbase-subapp' && message.type === 'page:state' && message.protocol === 1 && message.status === 'ready',
    ))).toBe(true);
    await page.evaluate(origin => {
        const target = document.getElementById('subapp') as HTMLIFrameElement;
        target.contentWindow!.postMessage({ action: 'portal-logout' }, origin);
    }, childOrigin);
    await expect(frame.getByRole('heading', { name: '会话暂不可用' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.portalMessages.some(message =>
        message.source === 'mbase-subapp' && message.status === 'unavailable' && message.code === 'PORTAL_SESSION_ENDED',
    ))).toBe(true);
    await expect(frame.locator('.login-page')).toHaveCount(0);
    const portalOrigin = new URL(page.url()).origin;
    await frame.getByRole('link', { name: '返回移动门户' }).click();
    await expect(page).toHaveURL(`${portalOrigin}/`);
});

test('来自非可信iframe父来源的退出消息不能修改子应用会话', async ({ page, baseURL }) => {
    const { frame, childOrigin } = await fakeIframeHost(page, baseURL!, true);
    await page.evaluate(async origin => {
        const target = document.getElementById('subapp') as HTMLIFrameElement;
        target.contentWindow!.postMessage({ action: 'portal-logout' }, origin);
        await new Promise(resolve => setTimeout(resolve, 150));
    }, childOrigin);
    await expect(frame.locator('.customer-list')).toBeVisible();
    await expect(frame.locator('.context-error, .login-page')).toHaveCount(0);
});
