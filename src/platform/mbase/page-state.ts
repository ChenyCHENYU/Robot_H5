import { postMbaseMessage } from '@robot-h5/core/bridge';
import { isMbaseHosted } from './host';

export interface PortalPageState {
    status: 'ready' | 'access-denied' | 'unavailable';
    title?: string;
    message?: string;
    code?: string;
}

/** 与 wl-mbase 的 page:state 协议一致，内容只使用稳定编号和用户可读文案。 */
export async function reportPortalPageState(state: PortalPageState): Promise<void> {
    if (!isMbaseHosted()) return;
    try {
        await postMbaseMessage({
            source: 'mbase-subapp',
            type: 'page:state',
            protocol: 1,
            status: state.status,
            title: state.title?.slice(0, 100),
            message: state.message?.slice(0, 300),
            code: state.code?.slice(0, 64),
        });
    } catch {
        // 本地状态页是第一责任层；宿主失联不能阻止用户看到恢复动作。
    }
}
