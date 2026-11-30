import { expect, test } from '@playwright/test';

test('下拉列表只在刷新成功后显示成功插槽，失败后点击提示可重试', async ({ page, baseURL }) => {
    await page.goto('login');
    const result = await page.evaluate(async ({ vueUrl, componentUrl }) => {
        const { createApp, h, nextTick, ref } = await import(/* @vite-ignore */ vueUrl);
        const { default: PullRefreshList } = await import(/* @vite-ignore */ componentUrl);
        const host = document.createElement('div');
        document.body.append(host);
        const list = ref();
        const requests: number[] = [];
        const app = createApp({
            setup: () => () => h(PullRefreshList, {
                ref: list,
                immediateCheck: false,
                onOnLoad: (page: number) => requests.push(page),
            }, {
                loosing: () => '松开刷新',
                success: () => '本次刷新成功',
            }),
        });
        app.mount(host);
        await nextTick();

        list.value.refresh();
        await nextTick();
        list.value.setError();
        await nextTick();
        const failedMessage = host.querySelector('.van-pull-refresh__head')?.textContent;

        host.querySelector<HTMLElement>('.van-list__error-text')?.click();
        await nextTick();
        list.value.updateList([{ id: 1 }], 1);
        await nextTick();
        const successMessage = host.querySelector('.van-pull-refresh__head')?.textContent;

        app.unmount();
        host.remove();
        return { failedMessage, successMessage, requests };
    }, browserModules(baseURL!, 'C_PullRefreshList'));
    expect(result).toEqual({ failedMessage: '', successMessage: '本次刷新成功', requests: [1, 1] });
});

test('表格隐藏标题列，并重试上一次失败的刷新，即使旧列表已加载完毕', async ({ page, baseURL }) => {
    await page.goto('login');
    const result = await page.evaluate(async ({ vueUrl, componentUrl }) => {
        const { createApp, h, nextTick, ref } = await import(/* @vite-ignore */ vueUrl);
        const { default: Table } = await import(/* @vite-ignore */ componentUrl);
        const host = document.createElement('div');
        document.body.append(host);
        const table = ref();
        const loading = ref(false);
        const error = ref(false);
        const requests: (string | number)[] = [];
        const app = createApp({
            setup: () => () => h(Table, {
                ref: table,
                data: [{ id: 1, secret: '隐藏字段', name: '可见标题', detail: '可见副标题' }],
                columns: [
                    { key: 'secret', label: '隐藏标题', primary: true, hidden: true },
                    { key: 'secret', label: '隐藏副标题', secondary: true, hidden: true },
                    { key: 'name', label: '名称', primary: true },
                    { key: 'detail', label: '备注', secondary: true },
                ],
                finished: true,
                loading: loading.value,
                error: error.value,
                onLoad: (page: number) => requests.push(page),
                onRefresh: () => {
                    requests.push('refresh');
                    loading.value = true;
                    error.value = false;
                },
            }),
        });
        app.mount(host);
        await nextTick();
        const titles = [...host.querySelectorAll('.c-table__primary, .c-table__secondary')].map(el => el.textContent);

        table.value.refresh();
        await nextTick();
        loading.value = false;
        error.value = true;
        await nextTick();
        host.querySelector<HTMLElement>('.van-list__error-text')?.click();
        await nextTick();
        loading.value = false;
        await nextTick();
        const retryVisible = Boolean(host.querySelector('.van-list__error-text'));

        app.unmount();
        host.remove();
        return { titles, requests, retryVisible };
    }, browserModules(baseURL!, 'C_Table'));
    expect(result).toEqual({ titles: ['可见标题', '可见副标题'], requests: ['refresh', 'refresh'], retryVisible: false });
});

function browserModules(baseURL: string, component: string) {
    return {
        vueUrl: new URL('tests/support/browser-vue.ts', baseURL).href,
        componentUrl: new URL(`src/components/${component}/index.vue`, baseURL).href,
    };
}

test('列表重置后只应用新请求，旧式回调按请求串行交接', async ({ page, baseURL }) => {
    await page.goto('login');
    const result = await page.evaluate(async ({ vueUrl, componentUrl }) => {
        const { createApp, h, nextTick, ref } = await import(/* @vite-ignore */ vueUrl);
        const { default: List } = await import(/* @vite-ignore */ componentUrl);
        const host = document.createElement('div');
        document.body.append(host);
        const list = ref();
        const legacyList = ref();
        const resolvePage: ((data: { records: { id: number }[]; total: number }) => void)[] = [];
        const requests: number[] = [];
        const app = createApp({
            setup: () => () => h('div', [
                h(List, {
                    ref: list, immediateCheck: false,
                    loadPage: () => new Promise(resolve => resolvePage.push(resolve)),
                }),
                h(List, { ref: legacyList, immediateCheck: false, onOnLoad: (page: number) => requests.push(page) }),
            ]),
        });
        app.mount(host);

        list.value.refresh();
        list.value.reset();
        list.value.refresh();
        resolvePage[0]({ records: [{ id: 1 }], total: 1 });
        await nextTick();
        const afterStale = [...list.value.list];
        resolvePage[1]({ records: [{ id: 2 }], total: 1 });
        await nextTick();
        const currentRows = [...list.value.list];

        legacyList.value.refresh();
        legacyList.value.reset();
        legacyList.value.refresh();
        const waiting = [...requests];
        legacyList.value.updateList([{ id: 3 }], 1);
        const afterLegacyStale = [...legacyList.value.list];
        legacyList.value.updateList([{ id: 4 }], 1);
        const legacyRows = [...legacyList.value.list];

        app.unmount();
        host.remove();
        return { afterStale, currentRows, waiting, requests, afterLegacyStale, legacyRows };
    }, browserModules(baseURL!, 'C_PullRefreshList'));
    expect(result).toEqual({
        afterStale: [], currentRows: [{ id: 2 }], waiting: [1], requests: [1, 1],
        afterLegacyStale: [], legacyRows: [{ id: 4 }],
    });
});

test('表格兼容旧式同步加载，同一帧完成后仍可刷新', async ({ page, baseURL }) => {
    await page.goto('login');
    const result = await page.evaluate(async ({ vueUrl, componentUrl }) => {
        const { createApp, h, nextTick, ref } = await import(/* @vite-ignore */ vueUrl);
        const { default: Table } = await import(/* @vite-ignore */ componentUrl);
        const host = document.createElement('div');
        document.body.append(host);
        const table = ref();
        const loading = ref(false);
        const data = ref<{ id: number; name: string }[]>([]);
        let requests = 0;
        const app = createApp({
            setup: () => () => h(Table, {
                ref: table, data: data.value, loading: loading.value,
                columns: [{ key: 'name', label: '名称', primary: true }],
                onRefresh() {
                    loading.value = true;
                    requests++;
                    data.value = [{ id: requests, name: `第 ${requests} 次` }];
                    loading.value = false;
                },
            }),
        });
        app.mount(host);
        table.value.refresh();
        await nextTick();
        await nextTick();
        table.value.refresh();
        await nextTick();
        await nextTick();
        const rendered = host.querySelector('.c-table__primary')?.textContent;
        app.unmount();
        host.remove();
        return { requests, rendered };
    }, browserModules(baseURL!, 'C_Table'));
    expect(result).toEqual({ requests: 2, rendered: '第 2 次' });
});

test('配置表单使用替换后的数据，禁用控件保持原值，提交仅验证一次', async ({ page, baseURL }) => {
    await page.goto('login');
    const result = await page.evaluate(async ({ vueUrl, componentUrl }) => {
        const { createApp, h, nextTick, ref } = await import(/* @vite-ignore */ vueUrl);
        const { default: Form } = await import(/* @vite-ignore */ componentUrl);
        const host = document.createElement('div');
        document.body.append(host);
        const form = ref();
        const values = ref<Record<string, unknown>>({ obsolete: '旧记录', name: 'A', region: 42, enabled: false, tags: [] });
        const checked: unknown[] = [];
        let finish!: (record: Record<string, unknown>) => void;
        const submitted = new Promise<Record<string, unknown>>(resolve => { finish = resolve; });
        const fields = [
            { key: 'name', label: '名称', rules: [{ min: 2 }] },
            {
                key: 'region', label: '区域', type: 'select', options: [{ value: 42, text: '华东' }],
                rules: [{ validator: (value: unknown) => { checked.push(value); return value === 42; } }],
            },
            { key: 'enabled', label: '启用', type: 'switch', disabled: true },
            { key: 'tags', label: '标签', type: 'checkbox', readonly: true, options: [{ value: 'one', text: '选项' }] },
        ];
        const app = createApp({
            setup: () => () => h(Form, {
                ref: form, fields, values: values.value,
                'onUpdate:values': (value: Record<string, unknown>) => { values.value = value; },
                onSubmit: finish,
            }),
        });
        app.mount(host);
        const rejectsShortName = await form.value.validate().then(() => false, () => true);
        checked.length = 0;
        values.value = { name: '新记录', region: 42, enabled: false, tags: [] };
        await nextTick();
        host.querySelector<HTMLElement>('.van-switch')?.click();
        host.querySelector<HTMLElement>('.van-checkbox')?.click();
        await nextTick();
        const showsRegionLabel = host.textContent?.includes('华东');
        host.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
        const record = await submitted;

        app.unmount();
        host.remove();
        return { rejectsShortName, checked, record, showsRegionLabel };
    }, browserModules(baseURL!, 'C_Form'));
    expect(result).toEqual({
        rejectsShortName: true, checked: [42], showsRegionLabel: true,
        record: { name: '新记录', region: 42, enabled: false, tags: [] },
    });
});
