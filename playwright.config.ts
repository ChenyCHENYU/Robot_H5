import { defineConfig, devices } from '@playwright/test';
import { appTestSettings, appTestUrl } from './tests/support/settings.mjs';

const { preview, mode, profile, port } = appTestSettings;
const browser = process.env.E2E_BROWSER || 'chromium';
if (!['chromium', 'webkit', 'all'].includes(browser)) throw new Error('E2E_BROWSER 必须是 chromium、webkit 或 all');
const reportName = `${preview ? `preview-${mode}-${profile}` : 'demo'}-${browser}`;

export default defineConfig({
    testDir: './tests',
    testMatch: preview ? ['**/preview-smoke.spec.ts', ...(profile === 'integrated' ? ['**/host-contract.spec.ts'] : [])] : '**/*.spec.ts',
    testIgnore: preview ? [] : ['**/preview-smoke.spec.ts', '**/host-contract.spec.ts'],
    fullyParallel: false,
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    outputDir: `test-results/${reportName}`,
    reporter: [['list'], ['html', { open: 'never', outputFolder: `playwright-report/${reportName}` }]],
    use: { baseURL: appTestUrl, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
    projects: [
        ...(browser !== 'webkit' ? [{ name: 'chromium-mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' as const } }] : []),
        ...(browser !== 'chromium' ? [{ name: 'webkit-mobile', use: { ...devices['iPhone 13'], browserName: 'webkit' as const } }] : []),
    ],
    webServer: {
        command: `node node_modules/vite/bin/vite.js ${preview ? 'preview' : '--open false'} --mode ${mode} --host 127.0.0.1 --port ${port} --strictPort`,
        url: `${appTestUrl}${preview ? 'env.json' : 'login'}`,
        env: { ROBOT_H5_PROFILE: profile },
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
    },
});
