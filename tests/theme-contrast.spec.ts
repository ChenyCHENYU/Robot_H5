import { expect, test } from '@playwright/test';
import { seedDemoSession } from './support/demo-fixtures';
import { appTestSettings } from './support/settings.mjs';

const { themeStorageKey, legacyStorageKeys } = appTestSettings;

test('主按钮按主题色切换黑白文字，深色模式及刷新后仍然生效', async ({ page }) => {
    await seedDemoSession(page);
    await page.goto('themeSetting');

    const button = page.getByRole('button', { name: '主要按钮' });
    await expect(button).toHaveCSS('background-color', 'rgb(93, 157, 254)');
    await expect(button).toHaveCSS('color', 'rgb(0, 0, 0)');

    const darkAccent = page.getByRole('button', { name: '主题色 #0960bd' });
    await darkAccent.click();
    await expect(darkAccent).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toHaveCSS('background-color', 'rgb(9, 96, 189)');
    await expect(button).toHaveCSS('border-top-color', 'rgb(9, 96, 189)');
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');

    await page.locator('.van-cell').filter({ hasText: '暗黑模式' }).getByRole('switch').click();
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(darkAccent).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');

    await page.getByRole('button', { name: '主题色 #5d9dfe' }).click();
    await page.goto('editNickname');
    const save = page.getByRole('button', { name: '保存' });
    await expect(save).toHaveCSS('background-color', 'rgb(93, 157, 254)');
    await expect(save).toHaveCSS('color', 'rgb(0, 0, 0)');
});

test('320px 窄屏能完整展示主题色选项', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await seedDemoSession(page);
    await page.goto('themeSetting');

    const swatches = page.getByRole('button', { name: /^主题色 / });
    await expect(swatches).toHaveCount(19);
    expect(await swatches.evaluateAll(buttons => buttons.every((button) => {
        const { left, right } = button.getBoundingClientRect();
        const grid = button.parentElement!.getBoundingClientRect();
        return left >= grid.left && right <= grid.right;
    }))).toBe(true);
});

for (const { name, key, color, expected } of [
    { name: '旧缓存的简写主题色', key: 'THEME-SETTING', color: '#AbC', expected: 'rgb(170, 187, 204)' },
    { name: '损坏的主题色', key: themeStorageKey, color: 42, expected: 'rgb(93, 157, 254)' },
]) {
    test(`${name}可渲染正确的主按钮对比色`, async ({ page }) => {
        test.skip(key === 'THEME-SETTING' && !legacyStorageKeys, '旧缓存迁移仅适用于 Robot_H5 初始应用身份');
        await page.addInitScript(({ key, color }) => {
            localStorage.setItem(key, JSON.stringify({ themeColor: color, themeMode: 'dark' }));
        }, { key, color });
        await page.goto('login');

        await expect(page.locator('html')).toHaveClass(/\bdark\b/);
        const login = page.getByRole('button', { name: '登录', exact: true });
        await expect(login).toHaveCSS('background-color', expected);
        await expect(login).toHaveCSS('color', 'rgb(0, 0, 0)');
    });
}

const themePreferences = {
    themeMode: 'dark', themeColor: '#123456', fontScale: 1.15,
    isPageAnimate: false, pageAnimateType: 'scale-transition', followSystem: false,
};
const staleTheme = JSON.stringify({ ...themePreferences, themeColorList: ['#123456'], obsolete: true });
// @miracle-web/utils 的旧版 encryptAES(staleTheme) 用于验证实际解密入口。
const encryptedStaleTheme = '4895c2461b4681b84985d1f6ccebb6ed75bf6bb4e4ccca4c1e2754c937f5eba1c50dad21f2927f5657be31572c6618acbb77e656cff7c143b64b6f203b699d2511f9140914091e44db9e2e89d5fd86babc9ea7ff57f52002ea727d9cfa9d7df13744c97512d443f096078c48f55d41484ecddaeadc87d1e934ca5a0ea2f4f50cf9475bdd607e2df2ca56a06948e5e423053942ac5a6502da11f50638a8b353537426119fae82b3f67f3a45558154df0606b9d208e0bd4c6b70709df7f4b85ab4';

for (const { name, key, payload } of [
    { name: '命名空间缓存', key: themeStorageKey, payload: staleTheme },
    { name: '旧版 JSON', key: 'THEME-SETTING', payload: staleTheme },
    { name: '旧版加密缓存', key: 'THEME-SETTING', payload: encryptedStaleTheme },
]) {
    test(`${name}只恢复主题偏好，色盘由当前版本提供`, async ({ page }) => {
        test.skip(key === 'THEME-SETTING' && !legacyStorageKeys, '旧缓存迁移仅适用于 Robot_H5 初始应用身份');
        await seedDemoSession(page);
        await page.addInitScript(({ key, payload }) => {
            if (!localStorage.getItem(key)) localStorage.setItem(key, payload);
        }, { key, payload });
        await page.goto('themeSetting');

        const preview = page.getByRole('button', { name: '主要按钮' });
        await expect(page.locator('html')).toHaveClass(/\bdark\b/);
        await expect(page.getByText('大号字体', { exact: true })).toBeVisible();
        await expect(preview).toHaveCSS('background-color', 'rgb(18, 52, 86)');
        await expect(page.getByRole('button', { name: /^主题色 / })).toHaveCount(19);
        await expect(page.getByRole('button', { name: '主题色 #123456' })).toHaveCount(0);

        const swatch = page.getByRole('button', { name: '主题色 #0960bd' });
        await swatch.click();
        await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), themeStorageKey))
            .toEqual({ ...themePreferences, themeColor: '#0960bd' });
        await page.reload();
        await expect(swatch).toHaveAttribute('aria-pressed', 'true');
    });
}
