import { readFileSync } from 'node:fs';
import { getEnvironmentFromMode, getViteEnvironmentValues } from '../../scripts/build-environment.mjs';

function getAppTestSettings() {
    if (process.env.E2E_PREVIEW !== '1') {
        const values = getViteEnvironmentValues('development');
        const storagePrefix = `${values.VITE_GLOB_APP_ID}:${values.VITE_APP_MODE}:v2:`;
        return {
            preview: false,
            mode: 'development',
            profile: 'demo',
            appId: values.VITE_GLOB_APP_ID,
            port: values.VITE_PORT,
            publicPath: values.VITE_PUBLIC_PATH,
            apiPrefix: values.VITE_GLOB_API_URL_PREFIX,
            userStorageKey: `${storagePrefix}CURRENT-USER`,
            themeStorageKey: `${storagePrefix}THEME-SETTING`,
            legacyStorageKeys: values.VITE_GLOB_APP_ID === 'robot-h5',
        };
    }

    const identity = JSON.parse(readFileSync(new URL('../../dist/env.json', import.meta.url), 'utf8'));
    const profile = process.env.E2E_PROFILE || 'standalone';
    if (identity.runtime?.profile !== profile) throw new Error(`产物预设为 ${identity.runtime?.profile}，请先构建 ${profile} 再运行 preview smoke`);
    const { mode } = identity.build;
    const { publicPath, apiPrefix } = identity.runtime;
    if (!getEnvironmentFromMode(mode)) throw new Error('产物 build.mode 未注册，拒绝构造 preview 命令');
    return { preview: true, mode, profile, publicPath, apiPrefix, port: 5050 };
}

export const appTestSettings = getAppTestSettings();
const { publicPath, port } = appTestSettings;
if (!/^\/(?:[\w.-]+\/)*$/.test(publicPath) || publicPath.split('/').some(part => part === '..' || part === '.')) {
    throw new Error('publicPath 必须是安全的本地部署前缀');
}
export const appTestUrl = `http://127.0.0.1:${port}${publicPath}`;
