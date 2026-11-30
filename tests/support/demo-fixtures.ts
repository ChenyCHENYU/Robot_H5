import type { Page } from '@playwright/test';
import { appTestSettings, appTestUrl } from './settings.mjs';

export function demoModuleUrl(path: string) {
    return new URL(path, appTestUrl).pathname;
}

export function seedDemoSession(page: Page) {
    return page.addInitScript(key => localStorage.setItem(key, JSON.stringify({ token: 'fakeToken1' })), appTestSettings.userStorageKey);
}
