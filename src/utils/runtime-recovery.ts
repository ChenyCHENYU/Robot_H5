export interface RecoveryOptions {
    title?: string;
    message?: string;
    retry?: () => Promise<unknown> | unknown;
    dismiss?: () => void;
}

/** 面板在 HTML 中实现，主应用或异步分包不可用时仍可操作。 */
export function showRuntimeRecovery(options: RecoveryOptions = {}): void {
    document.dispatchEvent(new CustomEvent('robot:recovery', { detail: options }));
}

export function clearRuntimeRecovery(options: RecoveryOptions): void {
    document.dispatchEvent(new CustomEvent('robot:recovery-clear', { detail: options }));
}

/** 由启动 HTML 统一判断是否提示保留输入，再执行刷新。 */
export function requestAppReload(): void {
    document.dispatchEvent(new Event('robot:reload'));
}
