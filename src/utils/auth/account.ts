import type { LoginParams, UserProfile } from '#/User/type';
import { getAppMenus, getUserPermissions } from '@/api/permission';
import { getUserInfo, login, updateUserProfile } from '@/api/user';
import { appProfile } from '@/config/app-profile';
import { useEnv } from '@/hooks/useEnv';
import { usePermissionStoreWidthOut } from '@/store/modules/permission';
import { useUserStoreWidthOut } from '@/store/modules/user';
import { getSessionRevision, SessionChangedError } from './session';

let permissionRequest: { revision: number; task: Promise<void> } | undefined;

export function loadAccountPermissions() {
    const permissions = usePermissionStoreWidthOut();
    const revision = getSessionRevision();
    if (permissions.status === 'loading' && permissionRequest?.revision === revision) return permissionRequest.task;
    permissions.status = 'loading';

    function assertCurrent() {
        if (permissionRequest?.task !== task || revision !== getSessionRevision() || permissions.status !== 'loading') {
            throw new SessionChangedError();
        }
    }

    const task = Promise.resolve().then(async () => {
        try {
            const appId = useEnv().getEnvConfig().appId || 'robot-h5';
            const [menus, buttons] = await Promise.all([getAppMenus(appId), getUserPermissions(appId)]);
            assertCurrent();
            if (!Array.isArray(menus) || !Array.isArray(buttons) || !buttons.every(code => typeof code === 'string')) {
                throw new Error('权限响应格式无效');
            }
            permissions.setPermissions(menus, buttons);
        } catch (error) {
            assertCurrent();
            if (appProfile.permissions === 'demo') {
                permissions.setPermissions([], []);
                return;
            }
            permissions.$patch({ menuList: [], buttonPermissions: [], status: 'error' });
            throw error;
        }
    }).finally(() => {
        if (permissionRequest?.task === task) permissionRequest = undefined;
    });
    permissionRequest = { revision, task };
    return task;
}

export async function refreshAccountProfile() {
    const revision = getSessionRevision();
    const info = await getUserInfo();
    if (revision !== getSessionRevision()) throw new SessionChangedError();
    useUserStoreWidthOut().setUserInfo(info);
    return info;
}

export async function saveAccountProfile(profile: UserProfile) {
    const revision = getSessionRevision();
    const info = await updateUserProfile(profile);
    if (revision !== getSessionRevision()) throw new SessionChangedError();
    useUserStoreWidthOut().setUserInfo(info);
    return info;
}

export async function loginAccount(params: LoginParams) {
    if (appProfile.auth !== 'local') throw new Error('请从移动门户登录');
    const user = useUserStoreWidthOut();
    user.clearLocalSession();
    const { token } = await login(params);
    if (!token) throw new Error('登录响应缺少有效会话');
    user.setToken(token);
    const revision = getSessionRevision();
    try {
        await refreshAccountProfile();
    } catch (error) {
        if (revision === getSessionRevision()) user.clearLocalSession();
        throw error;
    }
}
