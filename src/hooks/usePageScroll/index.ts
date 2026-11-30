import { onActivated, onDeactivated, onMounted, onScopeDispose, type Ref } from 'vue';
import { useRouter } from 'vue-router';

/** 每个路由出口只管理自己的滚动容器；位置随页面 DOM 实例缓存和淘汰。 */
export function usePageScroll(container: Ref<HTMLElement | null>) {
    const router = useRouter();
    const positions = new WeakMap<Element, { top: number; left: number }>();
    let active = true;

    const save = () => {
        const element = container.value;
        const page = element?.firstElementChild;
        if (!active || !element?.isConnected || !page) return;
        positions.set(page, { top: element.scrollTop, left: element.scrollLeft });
    };

    const restorePageScroll = (page?: Element) => {
        const element = container.value;
        if (!active || !element || !element.isConnected) return;
        const target = page || element.firstElementChild;
        if (!target || target.parentElement !== element) return;
        const position = positions.get(target) || { top: 0, left: 0 };
        element.scrollTop = position.top;
        element.scrollLeft = position.left;
    };

    // 此时懒加载和鉴权均已完成，旧页仍在 DOM 中；卸载后读取会得到被夹到 0 的位置。
    const removeGuard = router.beforeResolve(save);
    onScopeDispose(removeGuard);
    onMounted(() => restorePageScroll());
    onActivated(() => {
        active = true;
        restorePageScroll();
    });
    onDeactivated(() => { active = false; });

    // 绑定 Transition.enter：等目标 DOM 插入后、首帧绘制前恢复，不猜动画时长。
    return { restorePageScroll };
}
