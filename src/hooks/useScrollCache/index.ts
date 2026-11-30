import { onActivated, onDeactivated, onMounted, ref, unref, watch, type Ref } from 'vue';

/** 显式传入目标或绑定 page ref，仅管理额外的自定义滚动区域。 */
export function useScrollCache(target?: HTMLElement | Ref<HTMLElement | null> | null, smooth = false) {
    const page = ref<HTMLElement | null>(null);
    const position = ref({ top: 0, left: 0 });
    const active = ref(false);
    watch([() => unref(target) || page.value, active], ([element, enabled], _previous, onCleanup) => {
        const container = element?.closest<HTMLElement>('[data-page-scroll]');
        if (!enabled || !container || container.hasAttribute('data-router-scroll')) return;
        const save = () => { position.value = { top: container.scrollTop, left: container.scrollLeft }; };
        container.addEventListener('scroll', save, { passive: true });
        const frame = requestAnimationFrame(() => container.scrollTo({ ...position.value, behavior: smooth ? 'smooth' : 'auto' }));
        onCleanup(() => {
            cancelAnimationFrame(frame);
            container.removeEventListener('scroll', save);
        });
    }, { flush: 'post' });
    onMounted(() => { active.value = true; });
    onActivated(() => { active.value = true; });
    onDeactivated(() => { active.value = false; });
    return { page, position };
}
