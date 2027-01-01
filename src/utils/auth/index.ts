import type { RouteLocationNormalized } from 'vue-router';
import { appProfile } from '@/config/app-profile';
import { appStorageKey } from './session';
import { MBASE_PORTAL_SESSION_KEY, postMbaseMessage } from '@robot-h5/core/bridge';

export const portalHandoffKeys = ['portal_token', 'from', 'companyId', 'companyName'] as const;

/** 是否为集成模式（作为 mbase 子应用） */
export function isIntegratedMode(): boolean {
    return appProfile.mode === 'integrated';
}

function hashSearch(hash: string) {
    const index = hash.indexOf('?');
    return index < 0 ? '' : hash.slice(index + 1);
}

function stripPortalHash(hash: string) {
    const search = hashSearch(hash);
    if (!search) return hash;
    const keep = search.split('&').filter(part => {
        const field = new URLSearchParams(part);
        return !portalHandoffKeys.some(key => field.has(key));
    });
    return hash.slice(0, hash.indexOf('?')) + (keep.length ? '?' + keep.join('&') : '');
}

/** 普通 query 优先于 hash query，companyName 仅供展示。 */
export function readPortalHandoff() {
    const search = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(hashSearch(window.location.hash));
    const read = (key: (typeof portalHandoffKeys)[number]) => search.get(key) || hash.get(key) || '';
    return { token: read('portal_token'), companyId: read('companyId'), companyName: read('companyName') };
}

// ─── 门户来源标记（sessionStorage）───────────────────────────────────
// 清除地址栏 portal 参数后仍可判断是否来自 mbase 门户，
// 用于 token 失效等场景决定是否通知基座（而非跳自身登录页）。
const PORTAL_FROM_KEY = appStorageKey('PORTAL-SOURCE');
const PORTAL_FROM_VALUE = 'portal';

/** 标记当前访问来源为 mbase 门户 */
export function markPortalSource(): void {
    sessionStorage.setItem(PORTAL_FROM_KEY, PORTAL_FROM_VALUE);
    // Core 1.2 的 iframe 刷新识别使用此兼容标记；认证判断仍只读取应用隔离的 key。
    sessionStorage.setItem(MBASE_PORTAL_SESSION_KEY, PORTAL_FROM_VALUE);
}

/** 清除门户来源标记 */
export function clearPortalSource(): void {
    sessionStorage.removeItem(PORTAL_FROM_KEY);
    sessionStorage.removeItem(MBASE_PORTAL_SESSION_KEY);
}

/** 是否由 mbase 门户嵌入（from=portal） */
export function isFromPortal(): boolean {
    return sessionStorage.getItem(PORTAL_FROM_KEY) === PORTAL_FROM_VALUE;
}

// ─── URL 参数清理 ─────────────────────────────────────────────────────
/**
 * 从地址栏移除已经落入本地状态的门户参数，避免 token 暴露，
 * 也避免刷新时误把旧 companyId 当成本次新上下文重复消费。
 * 调用时机：子应用读取并应用 portal_token/companyId 之后。
 */
function omitPortalParams(url: URL): string {
    for (const key of portalHandoffKeys) url.searchParams.delete(key);
    const search = url.searchParams.toString();
    return url.pathname + (search ? `?${search}` : '') + stripPortalHash(url.hash);
}

/** 守卫完成后 Router 会再次写入地址栏，必须同时清理原始路由的 query 和 hash。 */
export function getPortalRedirect(to: RouteLocationNormalized) {
    // to.hash 已经解码，参数值里的 %26 会变成分隔符。先在原始地址剔除交接值，再交给路由编码。
    const rawHash = to.hash ? to.fullPath.slice(to.fullPath.indexOf('#')) : '';
    if (!('portal_token' in to.query) && !new URLSearchParams(hashSearch(rawHash)).has('portal_token')) return;
    const query = { ...to.query };
    for (const key of portalHandoffKeys) delete query[key];
    let hash = stripPortalHash(rawHash);
    try { hash = decodeURIComponent(hash); } catch { /* 异常编码只保留已脱敏的业务片段 */ }
    return { path: to.path, query, hash, replace: true };
}

/** 保留恢复业务页所需的 query/hash，移除门户交接参数。 */
export function getRecoveryTarget(fullPath: string): string {
    return omitPortalParams(new URL(fullPath, window.location.origin));
}

export function cleanPortalParamsFromUrl(): void {
    window.history.replaceState(window.history.state, '', omitPortalParams(new URL(window.location.href)));
}

// ─── 子应用 → 基座 通信 ───────────────────────────────────────────────
/**
 * 通知 mbase 基座子应用登录态失效（token 过期/拒绝，被动失效）。
 *
 * 集成模式下 token 由基座统一签发，子应用不应在 iframe 内跳自身登录页，
 * 而是通知基座（postMessage {action:'logout'}），由基座重新签发 token 或
 * 跳转登录页。基座 webview 页的 onMessage 会消费此消息。
 */
export async function notifyPortalLogout(): Promise<void> {
    await postMbaseMessage({ action: 'logout' }).catch(e => {
        console.warn('[auth] notifyPortalLogout failed:', e);
        throw e;
    });
}

/**
 * 通知 mbase 基座用户主动退出登录（区别于 token 失效的被动退出）。
 *
 * 子应用"退出登录"按钮触发时调用。基座收到 {action:'user-logout'} 后
 * 执行完整退出流程（调退出接口 + 跳登录页），避免子应用 iframe 退出后
 * 基座会话残留。
 */
export async function notifyPortalUserLogout(): Promise<void> {
    await postMbaseMessage({ action: 'user-logout' }).catch(e => {
        console.warn('[auth] notifyPortalUserLogout failed:', e);
        throw e;
    });
}

