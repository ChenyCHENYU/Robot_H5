import { showFailToast, showSuccessToast } from 'vant';
import { axios, BrowserType, type AxiosRequestConfig, type AxiosResponse } from '@miracle-web/utils';
import { isIntegratedMode } from '@/utils/auth';
import { ResultEnum } from './httpEnum';
import { useEnv } from '@/hooks/useEnv';
import { useUserStoreWidthOut } from '@/store/modules/user';
import { appProfile } from '@/config/app-profile';
import { beginSessionRequest, SessionChangedError } from '@/utils/auth/session';

export interface ApiRes<T = unknown> {
    code: number;
    message: string;
    data: T;
}

export class ApiError extends Error {
    constructor(message: string, readonly code: number) {
        super(message);
        this.name = 'ApiError';
    }
}

export class HttpStatusError extends Error {
    constructor(readonly status: 401 | 403, readonly cause: unknown) {
        super(status === 401 ? '登录身份已失效' : '当前账号没有访问权限');
        this.name = 'HttpStatusError';
    }
}

export interface HttpOptions {
    apiUrl?: string;
    urlPrefix?: string;
    joinPrefix?: boolean;
    joinTime?: boolean;
    withToken?: boolean;
    retryOptions?: { isRetry?: boolean; retryCount?: number; retryWaitTime?: number };
    isShowMessage?: boolean;
    isShowSuccessMessage?: boolean;
    successMessageText?: string;
    errorMessageText?: string;
    isReturnNativeResponse?: boolean;
    /** 默认返回 data；需要完整业务响应时显式开启。 */
    returnEnvelope?: boolean;
}

const client = axios.create({ timeout: 10000 });
let onSessionExpired: (() => void) | undefined;

export function setSessionExpiryHandler(handler: () => void) {
    onSessionExpired = handler;
}

function resolveUrl(url: string, options: HttpOptions) {
    if (/^https?:\/\//i.test(url)) return url;
    const { getEnvConfig } = useEnv();
    const env = getEnvConfig();
    const prefix = options.joinPrefix === false ? '' : (options.urlPrefix ?? env.urlPrefix ?? '');
    return `${options.apiUrl ?? env.apiUrl ?? ''}${prefix}${url}`;
}

function canAttachToken(url: string) {
    const target = new URL(url, window.location.href);
    const { getEnvConfig } = useEnv();
    const apiOrigin = new URL(getEnvConfig().apiUrl || window.location.origin, window.location.href).origin;
    return target.origin === apiOrigin;
}

function requestHeaders(config: AxiosRequestConfig, options: HttpOptions) {
    const headers = { ...config.headers } as Record<string, string>;
    const token = useUserStoreWidthOut().getToken;
    if (token && options.withToken !== false && canAttachToken(String(config.url || ''))) {
        const scheme = isIntegratedMode() ? 'Bearer' : '';
        headers.Authorization = scheme ? `${scheme} ${token}` : token;
    }
    const { platform, system } = BrowserType();
    headers['mi-platform'] = platform;
    headers['mi-system'] = system;
    return headers;
}

function prepareRequest(config: AxiosRequestConfig, options: HttpOptions): AxiosRequestConfig {
    const params = { ...config.params };
    if ((config.method || 'GET').toUpperCase() === 'GET' && options.joinTime !== false) params._t = Date.now();
    const url = resolveUrl(config.url || '', options);
    return { ...config, url, headers: requestHeaders({ ...config, url }, options), params };
}

function isTransientError(error: unknown) {
    if (!axios.isAxiosError(error) || axios.isCancel(error)) return false;
    const status = error.response?.status;
    return !status || status === 429 || status >= 500;
}

function waitToRetry(delay: number, signal: AbortSignal) {
    return new Promise<void>(resolve => {
        function done() {
            clearTimeout(timer);
            signal.removeEventListener('abort', done);
            resolve();
        }
        const timer = setTimeout(done, delay);
        signal.addEventListener('abort', done, { once: true });
    });
}

function retryPolicy(method: string, options: HttpOptions) {
    const { isRetry = true, retryCount = 2, retryWaitTime = 1000 } = options.retryOptions ?? {};
    // 写操作不自动重试；调用方应在业务层通过幂等契约处理。
    const safe = /^(GET|HEAD)$/i.test(method) && isRetry;
    return {
        count: safe && Number.isFinite(retryCount) ? Math.min(3, Math.max(0, Math.trunc(retryCount))) : 0,
        delay: Number.isFinite(retryWaitTime) ? Math.max(0, retryWaitTime) : 1000,
    };
}

async function sendRequest(config: AxiosRequestConfig, options: HttpOptions, signal: AbortSignal): Promise<AxiosResponse> {
    const { count, delay } = retryPolicy(config.method || 'GET', options);
    let remaining = count;
    for (;;) {
        try { return await client.request(config); } // eslint-disable-line no-await-in-loop -- 同一请求按次重试
        catch (error) {
            if (remaining <= 0 || signal.aborted || !isTransientError(error)) throw error;
            remaining--;
            // eslint-disable-next-line no-await-in-loop -- 等待退避或在取消时立即结束
            await waitToRetry(delay, signal);
            if (signal.aborted) throw error;
        }
    }
}

function isExpired(code: number) {
    return code === ResultEnum.TOKEN_EXPIRED || code === ResultEnum.PLATFORM_TOKEN_EXPIRED;
}

function validateResponse<T>(body: ApiRes<T>, authRelated: boolean) {
    const code = Number(body?.code);
    if (authRelated && isExpired(code)) throw new HttpStatusError(401, new ApiError(body?.message || '登录身份已失效', code));
    if (code !== ResultEnum.SUCCESS && code !== ResultEnum.PLATFORM_SUCCESS) {
        throw new ApiError(body?.message || '请求失败，请稍后重试', code);
    }
}

function decodeResponse<T>(response: AxiosResponse<ApiRes<T>>, options: HttpOptions): T | ApiRes<T> | AxiosResponse<ApiRes<T>> {
    const body = response.data;
    validateResponse(body, options.withToken !== false && canAttachToken(String(response.config.url || '')));
    if (options.isShowSuccessMessage) showSuccessToast(options.successMessageText || body.message);
    if (options.isReturnNativeResponse) return response;
    if (options.returnEnvelope) return body;
    return body.data;
}

function isSilentError(error: unknown, options: HttpOptions) {
    return error instanceof SessionChangedError || axios.isCancel(error) || options.isShowMessage === false;
}

function reportError(error: unknown, options: HttpOptions) {
    if (error instanceof HttpStatusError) {
        if (error.status === 401) { onSessionExpired?.(); return; }
        if (appProfile.permissions === 'required') return;
    }
    if (isSilentError(error, options)) return;
    const message = error instanceof Error ? error.message : '请求失败';
    showFailToast(options.errorMessageText || (message === 'Network Error' ? '网络连接失败，请稍后重试' : message));
}

function normalizeError(error: unknown, options: HttpOptions) {
    if (options.withToken === false || !axios.isAxiosError(error) || !canAttachToken(String(error.config?.url || ''))) return error;
    const status = error.response?.status;
    return status === 401 || status === 403 ? new HttpStatusError(status, error) : error;
}

async function request<T = unknown>(config: AxiosRequestConfig, options: HttpOptions & { isReturnNativeResponse: true }): Promise<AxiosResponse<ApiRes<T>>>;
async function request<T = unknown>(config: AxiosRequestConfig, options: HttpOptions & { returnEnvelope: true }): Promise<ApiRes<T>>;
async function request<T = unknown>(config: AxiosRequestConfig, options?: HttpOptions): Promise<T>;
async function request<T = unknown>(config: AxiosRequestConfig, options: HttpOptions = {}) {
    const sessionRequest = beginSessionRequest(config.signal as AbortSignal | undefined);
    try {
        const response = await sendRequest(prepareRequest({ ...config, signal: sessionRequest.signal }, options), options, sessionRequest.signal);
        sessionRequest.assertCurrent();
        return decodeResponse<T>(response, options);
    } catch (error) {
        sessionRequest.assertCurrent();
        const failure = normalizeError(error, options);
        reportError(failure, options);
        throw failure;
    } finally {
        sessionRequest.dispose();
    }
}

export const http = { request };
export const toast = (msg: string): HttpOptions => ({ isShowSuccessMessage: true, successMessageText: msg });
type DataOptions = Omit<HttpOptions, 'returnEnvelope' | 'isReturnNativeResponse'>;
export const get = <T = unknown>(url: string, params?: object, options?: DataOptions) => request<T>({ url, method: 'GET', params }, options);
export const post = <T = unknown>(url: string, data?: object, options?: DataOptions) => request<T>({ url, method: 'POST', data }, options);
export const put = <T = unknown>(url: string, data?: object, options?: DataOptions) => request<T>({ url, method: 'PUT', data }, options);
export const del = <T = unknown>(url: string, params?: object, options?: DataOptions) => request<T>({ url, method: 'DELETE', params }, options);
