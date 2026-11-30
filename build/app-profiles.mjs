import { readFileSync } from 'node:fs';
import { accountRoutes, businessRoutes, demoRoutes, standaloneRoutes } from '../src/router/modules.mjs';

const config = JSON.parse(readFileSync(new URL('./app-profiles.json', import.meta.url), 'utf8'));
const profileNames = ['demo', 'standalone', 'integrated'];
const demoEnvironments = new Set(['development', 'vercel']);
const isRoutePath = path => typeof path === 'string' && /^\/(?:[\w-]+\/)*[\w-]+$/.test(path);

function getProfileOptions(id) {
    const { home, tabs, account, demos } = config.profiles[id] || {};
    const validTabs = Array.isArray(tabs) && tabs.length <= 5 && tabs.every(isRoutePath) && new Set(tabs).size === tabs.length;
    if (!isRoutePath(home) || !validTabs) {
        throw new Error(`应用预设 ${id} 必须配置首页路径和最多 5 个不重复的 Tab 路径。`);
    }
    if (typeof account !== 'boolean' || typeof demos !== 'boolean') throw new Error(`应用预设 ${id} 缺少 account 或 demos 开关。`);
    return { home, tabs, account, demos };
}

export function resolveAppProfile(environment, requested) {
    const id = selectProfile(environment, requested);
    const integrated = id === 'integrated';
    const profile = {
        id,
        mode: integrated ? 'integrated' : 'standalone',
        auth: integrated ? 'host' : 'local',
        permissions: id === 'demo' ? 'demo' : 'required',
        ...getProfileOptions(id),
    };
    validateProfileRoutes(profile);
    return profile;
}

export function validateProfileRoutes(profile) {
    const paths = new Set([
        ...(profile.auth === 'local' ? standaloneRoutes : []),
        ...businessRoutes,
        ...(profile.account ? accountRoutes : []),
        ...(profile.demos ? demoRoutes : []),
    ].map(route => route.path));
    if (!paths.has(profile.home)) {
        throw new Error(`应用预设 ${profile.id} 的首页路由未注册或未启用：${profile.home}（build/app-profiles.json）`);
    }
    const unavailableTabs = profile.tabs.filter(path => !paths.has(path));
    if (unavailableTabs.length) {
        throw new Error(`应用预设 ${profile.id} 的 Tab 路由未注册或未启用：${unavailableTabs.join('、')}（build/app-profiles.json）`);
    }
}

function selectProfile(environment, requested) {
    const allowsDemo = demoEnvironments.has(environment);
    const id = requested || (allowsDemo ? 'demo' : config.defaultDeployment);
    if (!profileNames.includes(id)) throw new Error(`未知应用预设：${id}。可选 standalone、integrated、demo。`);
    if (id === 'demo' && !allowsDemo) throw new Error('demo 预设只能在 development / vercel 使用。');
    if (environment === 'vercel' && id !== 'demo') throw new Error('vercel 环境仅用于 demo 预设。');
    return id;
}

export function applyAppProfile(values, profile) {
    const mock = profile.id === 'demo';
    const next = { ...values, VITE_APP_MODE: profile.mode, VITE_USE_MOCK: mock };
    if (mock) Object.assign(next, {
        VITE_GLOB_API_URL: '',
        VITE_GLOB_API_URL_PREFIX: '/api',
        VITE_GLOB_UPLOAD_URL: '',
    });
    if (profile.auth !== 'host') delete next.VITE_MBASE_ORIGIN;
    return next;
}
