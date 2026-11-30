import { appProfile } from '@/config/app-profile';

let revision = 0;
const pending = new Set<AbortController>();

export class SessionChangedError extends Error {
    constructor() {
        super('会话已切换，已忽略旧请求');
        this.name = 'SessionChangedError';
    }
}

export const getSessionRevision = () => revision;

/** 账号或公司变化时终止旧请求，迟到的响应也不得写回新会话。 */
export function invalidateSessionRequests() {
    revision++;
    pending.forEach(controller => controller.abort());
    pending.clear();
}

export function beginSessionRequest(signal?: AbortSignal) {
    const controller = new AbortController();
    const requestRevision = revision;
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
    pending.add(controller);
    return {
        signal: controller.signal,
        assertCurrent() {
            if (requestRevision !== revision) throw new SessionChangedError();
        },
        dispose() {
            pending.delete(controller);
            signal?.removeEventListener('abort', abort);
        },
    };
}

export function appStorageKey(key: string) {
    return `${String(import.meta.env.VITE_GLOB_APP_ID || 'robot-h5')}:${appProfile.mode}:v2:${key}`;
}
