import { acceptHMRUpdate, defineStore, type StateTree } from 'pinia';
import { store } from '@/store';
import { encryptAES, decryptAES } from '@miracle-web/utils';
import { useEnv } from '@/hooks/useEnv';
import { usePermissionStoreWidthOut } from './permission';
import { useRouteStoreWidthOut } from './route';
import { clearPortalSource } from '@/utils/auth';
import { appProfile } from '@/config/app-profile';
import { appStorageKey, invalidateSessionRequests } from '@/utils/auth/session';

import type { UserInfo } from '#/User/type';
interface IUserState {
    token?: string;
    // 集成模式下从 mbase 透传的公司 ID（后端权限校验必需）
    companyId?: string;
    // 仅用于展示；权限与数据范围只认 companyId
    companyName?: string;
    companyContextStatus: 'idle' | 'syncing' | 'ready' | 'error';
    companyContextError: {
        code: string;
        message: string;
        endpoint?: string;
    } | null;
    userInfo: UserInfo;
    runtimeError: {
        kind: 'auth' | 'company' | 'permissions' | 'unavailable';
        code: string;
        message: string;
    } | null;
}

const { isProdMode } = useEnv();
const sessionStorageKey = appStorageKey('CURRENT-USER');
const sessionStorageBackend = appProfile.auth === 'host' ? window.sessionStorage : window.localStorage;

function decodeSession(value: string): StateTree {
    try {
        const parsed = JSON.parse(value);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    }
    catch {
        try {
            const parsed = JSON.parse(decryptAES(value));
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        }
        catch { return {}; }
    }
}

// 只迁移独立应用的旧会话；门户永远不继承旧全局 token 或旧公司的状态。
if (appProfile.auth === 'local' && import.meta.env.VITE_GLOB_APP_ID === 'robot-h5' && !sessionStorageBackend.getItem(sessionStorageKey)) {
    const legacy = window.localStorage.getItem('CURRENT-USER');
    if (legacy) {
        const previous = decodeSession(legacy);
        sessionStorageBackend.setItem(sessionStorageKey, JSON.stringify({ token: previous.token || '', userInfo: previous.userInfo }));
    }
}

const createEmptyUserInfo = (): UserInfo => ({
    userId: '',
    username: '',
    nickname: '',
    avatar: '',
    cover: '',
    gender: 0,
    phone: '',
});

export const useUserStore = defineStore('app-user-store', {
    state: (): IUserState => ({
        userInfo: createEmptyUserInfo(),
        token: '',
        companyId: '',
        companyName: '',
        companyContextStatus: 'idle',
        companyContextError: null,
        runtimeError: null,
    }),
    getters: {
        getUserInfo: state => state.userInfo,
        getToken: state => state.token,
        getCompanyId: state => state.companyId || '',
        getCompanyName: state => state.companyName || '',
    },
    actions: {
        setToken(token: string) {
            if (this.token !== (token || '')) invalidateSessionRequests();
            this.token = token || '';
        },
        setCompanyId(companyId: string) {
            this.setCompanyContext(companyId);
        },
        setCompanyContext(companyId: string, companyName = '') {
            if (this.companyId !== (companyId || '')) {
                invalidateSessionRequests();
                usePermissionStoreWidthOut().resetPermissions();
                this.companyContextStatus = 'idle';
                this.companyContextError = null;
            }
            this.companyId = companyId || '';
            this.companyName = companyName || '';
        },
        setCompanyContextStatus(
            status: IUserState['companyContextStatus'],
            error: IUserState['companyContextError'] = null
        ) {
            this.companyContextStatus = status;
            this.companyContextError = error;
        },
        setUserInfo(info: UserInfo) {
            this.userInfo = info;
        },
        setRuntimeError(error: IUserState['runtimeError']) {
            this.runtimeError = error;
        },
        clearLocalSession() {
            invalidateSessionRequests();
            this.$patch({
                token: '', companyId: '', companyName: '', companyContextStatus: 'idle',
                companyContextError: null, runtimeError: null, userInfo: createEmptyUserInfo(),
            });
            usePermissionStoreWidthOut().resetPermissions();
            useRouteStoreWidthOut().setKeepAliveComponents([]);
            clearPortalSource();
        },

    },
    // 开启数据缓存
    persist: {
        key: sessionStorageKey,
        storage: sessionStorageBackend,
        pick: ['token', 'companyId', 'companyName', 'userInfo'],
        serializer: {
            serialize: isProdMode()
                ? (value: StateTree) => {
                      return encryptAES(value);
                  }
                : JSON.stringify,
            deserialize: decodeSession,
        },
    },
});

if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useUserStore, import.meta.hot));
}

// Need to be used outside the setup
export function useUserStoreWidthOut() {
    return useUserStore(store);
}
