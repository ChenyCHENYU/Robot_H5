import { expect, test, type Page } from '@playwright/test';
import type { Router } from 'vue-router';
import { seedDemoSession } from './support/demo-fixtures';

async function navigate(page: Page, path: string) {
    await page.evaluate(async path => {
        const host = document.getElementById('app') as HTMLElement & { __vue_app__: { config: { globalProperties: { $router: Router } } } };
        await host.__vue_app__.config.globalProperties.$router.push(path);
    }, path);
}

function makeCustomer(id: number) {
    return { id, code: `C-${id}`, name: `客户 ${id}`, customerClass: '普通客户', category: 'hotRolled', contactName: '测试联系人', contactPhone: '13800138000' };
}

for (const path of ['customerForm', 'customerDetail']) {
    test(`${path} 同页切换记录后忽略迟到的旧响应`, async ({ page }) => {
        await seedDemoSession(page);
        let releaseOld!: () => void;
        let completeOld!: () => void;
        const oldResponse = new Promise<void>(resolve => { releaseOld = resolve; });
        const oldHandled = new Promise<void>(resolve => { completeOld = resolve; });
        await page.route('**/customer/detail?*', async route => {
            const id = Number(new URL(route.request().url()).searchParams.get('id'));
            if (id === 1) await oldResponse;
            try { await route.fulfill({ json: { code: 2000, data: makeCustomer(id) } }); }
            catch (error) { if (id !== 1) throw error; }
            finally { if (id === 1) completeOld(); }
        });

        try {
            const initial = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/customer/detail'));
            await Promise.all([initial, page.goto(`${path}?id=1`)]);
            const firstRequest = await initial;
            const cancelled = page.waitForEvent('requestfailed', request => request === firstRequest);
            await navigate(page, `/${path}?id=2`);
            await cancelled;
            const name = path === 'customerForm' ? page.locator('input[name="name"]') : page.locator('.customer-detail__name');
            if (path === 'customerForm') await expect(name).toHaveValue('客户 2');
            else await expect(name).toHaveText('客户 2');
            releaseOld();
            await oldHandled;
            if (path === 'customerForm') {
                await expect(name).toHaveValue('客户 2');
                await navigate(page, '/customerForm');
                await expect(name).toHaveValue('');
                await expect(page.getByPlaceholder('请输入联系人姓名')).toHaveValue('');
            } else await expect(name).toHaveText('客户 2');
        } finally { releaseOld(); }
    });
}

test('客户表单提交使用当前已加载的记录和独立表单快照', async ({ page }) => {
    await seedDemoSession(page);
    await page.route('**/customer/detail?*', route => {
        const id = Number(new URL(route.request().url()).searchParams.get('id'));
        return route.fulfill({ json: { code: 2000, data: makeCustomer(id) } });
    });
    await page.route('**/customer', route => route.fulfill({ json: { code: 2000, data: makeCustomer(2) } }));
    await page.goto('customerForm?id=1');
    await expect(page.getByPlaceholder('请输入客户名称')).toHaveValue('客户 1');
    await navigate(page, '/customerForm?id=2');
    const name = page.getByPlaceholder('请输入客户名称');
    await expect(name).toHaveValue('客户 2');
    await name.fill('客户 2 更新');
    const saved = page.waitForRequest(request => request.method() === 'PUT' && new URL(request.url()).pathname.endsWith('/customer'));
    await page.getByRole('button', { name: /保\s*存/ }).click();
    expect((await saved).postDataJSON()).toMatchObject({ id: 2, name: '客户 2 更新' });
    await expect(page).toHaveURL(/customerDetail\?id=2$/);
});

test('更新响应与本次编辑记录不一致时不显示成功，不跳转到其他客户', async ({ page }) => {
    await seedDemoSession(page);
    await page.route('**/customer/detail?*', route => route.fulfill({ json: { code: 2000, data: makeCustomer(1) } }));
    let writes = 0;
    await page.route('**/customer', route => {
        writes++;
        return route.fulfill({ json: { code: 2000, data: makeCustomer(2) } });
    });
    await page.goto('customerForm?id=1');
    const name = page.getByPlaceholder('请输入客户名称');
    await name.fill('保留本次编辑');
    await page.getByRole('button', { name: /保\s*存/ }).click();
    await expect(page.getByText('无法确认保存结果，请先在列表核对客户记录')).toBeVisible();
    await expect(page).toHaveURL(/customerForm\?id=1$/);
    await expect(name).toHaveValue('保留本次编辑');
    expect(writes).toBe(1);
});

test('列表接口返回无效数据时可重试，搜索容忍可选字段缺失', async ({ page }) => {
    await seedDemoSession(page);
    let invalid = true;
    await page.route('**/customer/list?*', route => route.fulfill({
        json: { code: 2000, data: invalid ? null : [{ ...makeCustomer(1), contactName: null }] },
    }));
    await page.goto('customerArchive');
    const reload = page.getByRole('button', { name: '重新加载' });
    await expect(reload).toBeVisible();
    invalid = false;
    await reload.click();
    await expect(page.locator('.customer-list__card-name')).toHaveText('客户 1');
    await page.getByPlaceholder('点击输入客户名称').fill('无匹配');
    await expect(page.getByText('暂无客户数据')).toBeVisible();
});
