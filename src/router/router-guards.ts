import { type Router, type RouteLocationNormalized } from 'vue-router';
import NProgress from 'nprogress';
import { useRouteStoreWidthOut } from '@/store/modules/route';
import { useUserStore } from '@/store/modules/user';
import { usePermissionStoreWidthOut } from '@/store/modules/permission';
import { PageEnum } from '@/enums/pageEnum';
import { appProfile } from '@/config/app-profile';
import { cleanPortalParamsFromUrl, getPortalRedirect, getRecoveryTarget, markPortalSource, readPortalHandoff } from '@/utils/auth';
import { getSessionRevision, SessionChangedError } from '@/utils/auth/session';
import { loadAccountPermissions, refreshAccountProfile } from '@/utils/auth/account';
import { initializeMbaseCompanyContext } from '@/platform/mbase/company-context';
import { reportPortalPageState } from '@/platform/mbase/page-state';
import { isRouteAccessDenied } from './session-navigation';

NProgress.configure({ parent: '#app', showSpinner: false, minimum: 0.3, speed: 200 });
let npTimer: ReturnType<typeof setTimeout>;

type RuntimeError = NonNullable<ReturnType<typeof useUserStore>['runtimeError']>;
let sessionInitialization: { revision: number; task: Promise<'auth' | 'company' | 'ready'> } | undefined;

function finishProgress() {
    clearTimeout(npTimer);
    NProgress.done();
}

function errorRoute(to: RouteLocationNormalized, error: RuntimeError) {
    useUserStore().setRuntimeError(error);
    const redirect = getRecoveryTarget(to.fullPath);
    return { path: PageEnum.PORTAL_CONTEXT_ERROR, query: { redirect }, replace: true };
}

function consumePortalHandoff() {
    const userStore = useUserStore();
    const { token, companyId, companyName } = readPortalHandoff();
    if (token) {
        // 每次门户入口都重新建立身份，不继承上一个账号或公司的缓存。
        userStore.clearLocalSession();
        userStore.setToken(token);
        userStore.setCompanyContext(companyId, companyName);
        markPortalSource();
        cleanPortalParamsFromUrl();
    }
    return Boolean(token);
}

async function prepareHostSession() {
    consumePortalHandoff();
    const revision = getSessionRevision();
    if (sessionInitialization?.revision === revision) return sessionInitialization.task;
    const task = initializeCurrentHostSession().finally(() => {
        if (sessionInitialization?.task === task) sessionInitialization = undefined;
    });
    sessionInitialization = { revision, task };
    return task;
}

async function initializeCurrentHostSession(): Promise<'auth' | 'company' | 'ready'> {
    const userStore = useUserStore();
    if (!userStore.getToken) return 'auth';
    if (userStore.companyContextStatus === 'error') return 'company';
    const needsCompany = userStore.companyContextStatus !== 'ready';
    if (needsCompany) {
        await initializeMbaseCompanyContext({ companyId: userStore.getCompanyId, companyName: userStore.getCompanyName });
    }
    if (needsCompany || !userStore.getUserInfo?.userId) await refreshAccountProfile();
    return 'ready';
}

async function checkPermissions(to: RouteLocationNormalized) {
    const permissionStore = usePermissionStoreWidthOut();
    if (permissionStore.status === 'error') throw new Error('权限初始化失败');
    if (permissionStore.status === 'idle' || permissionStore.status === 'loading') await loadAccountPermissions();
    return permitsRoute(to, permissionStore);
}

function permitsRoute(to: RouteLocationNormalized, permissions: ReturnType<typeof usePermissionStoreWidthOut>) {
    if (appProfile.permissions === 'demo') return true;
    if (permissions.status !== 'ready') return false;
    const { permissionPath, permissionAction: actions } = to.meta;
    if (permissionPath && !permissions.isRouteAllowed(permissionPath)) return false;
    const action = to.query.id ? actions?.edit : actions?.create;
    return !action || permissions.hasPermission(action);
}

function syncRouteCache(route: RouteLocationNormalized) {
    if (typeof route.name !== 'string') return;
    const routeStore = useRouteStoreWidthOut();
    const names = new Set(routeStore.keepAliveComponents);
    if (route.meta.keepAlive) names.add(route.name);
    else names.delete(route.name);
    routeStore.setKeepAliveComponents([...names]);
}

async function resolveHostNavigation(to: RouteLocationNormalized) {
    const result = await prepareHostSession();
    if (result === 'auth') return errorRoute(to, { kind: 'auth', code: 'PORTAL_SESSION_REQUIRED', message: '请从移动门户进入此应用，当前没有可用的门户会话。' });
    if (result === 'company') return errorRoute(to, { kind: 'company', code: 'COMPANY_CONTEXT_NOT_READY', message: '公司上下文尚未就绪，请重新同步后再继续。' });
    const redirect = getPortalRedirect(to);
    if (redirect) return redirect;
    if (to.path === PageEnum.BASE_LOGIN) return { path: appProfile.home, replace: true };
    return undefined;
}

async function resolveNavigation(to: RouteLocationNormalized) {
    const userStore = useUserStore();
    if (to.path === PageEnum.PORTAL_CONTEXT_ERROR) return true;
    const localPublicPage = to.path === PageEnum.BASE_LOGIN || to.name === PageEnum.ERROR_PAGE_NAME;
    if (appProfile.auth === 'local' && localPublicPage) return true;
    if (appProfile.auth === 'host') {
        const result = await resolveHostNavigation(to);
        if (result !== undefined) return result;
    } else if (!userStore.getToken) {
        return { path: PageEnum.BASE_LOGIN, query: { redirect: to.fullPath }, replace: true };
    }
    if (!(await checkPermissions(to))) {
        return errorRoute(to, { kind: 'permissions', code: 'ACCESS_DENIED', message: '当前账号在所选公司下没有此应用或页面的访问权限。' });
    }
    userStore.setRuntimeError(null);
    return true;
}

export function createRouterGuards(router: Router) {
    // 宿主识别和状态管理已完成。先清理 Router 的原始入口，避免根路由重定向先解码 %26。
    if (appProfile.auth === 'host' && consumePortalHandoff()) {
        const { history } = router.options;
        const target = getRecoveryTarget(history.location);
        history.replace(target.replace(/^\/(?=[?#]|$)/, appProfile.home));
    }
    router.beforeEach(async to => {
        clearTimeout(npTimer);
        npTimer = setTimeout(() => NProgress.start(), 80);
        try {
            return await resolveNavigation(to);
        } catch (error) {
            if (error instanceof SessionChangedError) return false;
            const userStore = useUserStore();
            if (userStore.companyContextStatus === 'error') {
                return errorRoute(to, { kind: 'company', code: userStore.companyContextError?.code || 'COMPANY_CONTEXT_FAILED', message: '公司上下文初始化失败，请重新同步或返回门户。' });
            }
            if (isRouteAccessDenied(error)) {
                return errorRoute(to, { kind: 'permissions', code: 'HTTP_403', message: '当前账号没有访问权限，请重新校验或联系管理员。' });
            }
            return errorRoute(to, { kind: 'unavailable', code: 'INITIALIZATION_FAILED', message: '应用初始化暂时失败，请检查网络后重试。' });
        }
    });

    router.afterEach((to, _from, failure) => {
        finishProgress();
        if (failure) return;
        document.title = (to.meta.title as string) || document.title;
        syncRouteCache(to);
        if (to.path !== PageEnum.PORTAL_CONTEXT_ERROR) requestAnimationFrame(() => {
            if (router.currentRoute.value.fullPath === to.fullPath) void reportPortalPageState({ status: 'ready', title: document.title });
        });
    });
    router.onError(finishProgress);
}
