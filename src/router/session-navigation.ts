import { showDialog } from 'vant';
import { useRouter, type RouteLocationNormalized, type RouteLocationNormalizedLoaded, type Router } from 'vue-router';
import { doLogout } from '@/api/user';
import { appProfile } from '@/config/app-profile';
import { PageEnum } from '@/enums/pageEnum';
import { useUserStoreWidthOut } from '@/store/modules/user';
import { getRecoveryTarget, isFromPortal, notifyPortalLogout, notifyPortalUserLogout } from '@/utils/auth';
import { getSessionRevision } from '@/utils/auth/session';
import { HttpStatusError, setSessionExpiryHandler } from '@/utils/http';

let pendingNavigation: RouteLocationNormalized | undefined;
let recoveringRoute: RouteLocationNormalizedLoaded | undefined;

export function isRouteAccessDenied(error: unknown) {
    return error instanceof HttpStatusError && error.status === 403;
}

function reportAccessDenied(router: Router, origin: RouteLocationNormalizedLoaded) {
    const user = useUserStoreWidthOut();
    user.setRuntimeError({ kind: 'permissions', code: 'HTTP_403', message: '当前账号没有访问权限，请重新校验或联系管理员。' });
    return router.replace({ path: PageEnum.PORTAL_CONTEXT_ERROR, query: { redirect: getRecoveryTarget(origin.fullPath) } });
}

/** 业务请求只允许替换它发起时的页面，守卫中的错误由守卫直接决定。 */
export function useRouteAccessRecovery() {
    const router = useRouter();
    return (error: unknown, origin: RouteLocationNormalizedLoaded): boolean => {
        if (appProfile.permissions !== 'required' || !isRouteAccessDenied(error)) return false;
        if (pendingNavigation || recoveringRoute === origin || router.currentRoute.value !== origin) return true;
        recoveringRoute = origin;
        void reportAccessDenied(router, origin).catch(() => undefined).finally(() => {
            if (recoveringRoute === origin) recoveringRoute = undefined;
        });
        return true;
    };
}

async function endHostedSession(router: Router, expired: boolean) {
    const user = useUserStoreWidthOut();
    const fromPortal = isFromPortal();
    user.clearLocalSession();
    const revision = getSessionRevision();
    user.setRuntimeError(expired
        ? { kind: 'auth', code: 'SESSION_EXPIRED', message: '登录会话已失效，请返回移动门户重新进入。' }
        : { kind: 'auth', code: 'SESSION_ENDED', message: '当前会话已结束，请返回移动门户重新进入。' });
    await router.replace(PageEnum.PORTAL_CONTEXT_ERROR);
    if (!fromPortal || revision !== getSessionRevision()) return;
    try {
        await (expired ? notifyPortalLogout() : notifyPortalUserLogout());
    } catch {
        if (revision !== getSessionRevision()) return;
        user.setRuntimeError({ kind: 'auth', code: 'HOST_UNAVAILABLE', message: '暂时无法联系移动门户，请返回门户重新进入。' });
    }
}

export async function logoutAccount(router: Router) {
    if (appProfile.auth === 'host') return endHostedSession(router, false);
    const user = useUserStoreWidthOut();
    const revision = getSessionRevision();
    if (user.getToken) await doLogout().catch(() => console.warn('注销Token失败'));
    if (revision !== getSessionRevision()) return;
    user.clearLocalSession();
    await router.replace(PageEnum.BASE_LOGIN);
}

export function setupSessionNavigation(router: Router) {
    router.beforeEach(to => { pendingNavigation = to; });
    function clearPending(to: RouteLocationNormalized) {
        if (pendingNavigation === to) pendingNavigation = undefined;
    }
    router.afterEach(clearPending);
    router.onError((_error, to) => clearPending(to));

    let expiringRevision: number | undefined;
    setSessionExpiryHandler(() => {
        const user = useUserStoreWidthOut();
        if (!user.getToken || expiringRevision === getSessionRevision()) return;
        if (appProfile.auth === 'host') {
            void endHostedSession(router, true).catch(() => undefined);
            return;
        }
        user.clearLocalSession();
        const revision = getSessionRevision();
        expiringRevision = revision;
        void showDialog({ title: '提示', message: '登录身份已失效，请重新登录!' }).then(() => {
            if (revision === getSessionRevision()) return router.replace(PageEnum.BASE_LOGIN);
        }).catch(() => undefined).finally(() => {
            if (expiringRevision === revision) expiringRevision = undefined;
        });
    });
}
