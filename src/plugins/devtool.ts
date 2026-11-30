/** 调试限制是项目显式选择的体验策略，不能承担鉴权或安全边界。 */
export async function useDevtool(options: { enabled?: boolean } = {}): Promise<void> {
    if (!options.enabled || !import.meta.env.PROD) return;
    try {
        const { default: disableDevtool } = await import('disable-devtool');
        disableDevtool({
            disableMenu: false,
            // 允许项目观察状态，但不关闭页面、阻塞弹窗或跳转 about:blank。
            ondevtoolopen() { console.warn('[diagnostics] 开发者工具已打开'); },
        });
    } catch {
        // 诊断增强不可阻断业务启动。
        console.warn('[diagnostics] 调试策略加载失败');
    }
}
