import type { ObjectDirective } from 'vue';

const dragThreshold = 5;
const cleanups = new WeakMap<HTMLElement, () => void>();
type DragEvent = MouseEvent | TouchEvent;

function contact(event: DragEvent, touchId?: number) {
    if (!('changedTouches' in event)) return event;
    if (touchId === undefined) return event.touches.length === 1 ? event.changedTouches[0] : undefined;
    return Array.from(event.changedTouches).find(touch => touch.identifier === touchId);
}

/** v-drag 使用定位容器作为拖动范围。 */
const draggable: ObjectDirective<HTMLElement> = {
    mounted(el) {
        el.style.position = 'absolute';
        el.style.cursor = 'move';
        el.style.touchAction = 'none';
        let stopDragging: (() => void) | undefined;
        let dragged = false;

        function startDrag(event: DragEvent) {
            if ('button' in event && event.button !== 0) return;
            const container = el.offsetParent;
            const start = contact(event);
            if (!start || !(container instanceof HTMLElement)) return;

            stopDragging?.();
            dragged = false;
            const { pageX: startX, pageY: startY } = start;
            const { offsetLeft, offsetTop } = el;
            const touchId = 'identifier' in start ? start.identifier : undefined;
            const [moveEvent, endEvent] = touchId === undefined
                ? ['mousemove', 'mouseup'] as const
                : ['touchmove', 'touchend'] as const;

            const move = (event: DragEvent) => {
                const point = contact(event, touchId);
                if (!point) return;
                const dx = point.pageX - startX;
                const dy = point.pageY - startY;
                if (!dragged && Math.max(Math.abs(dx), Math.abs(dy)) <= dragThreshold) return;
                dragged = true;
                if (event.cancelable) event.preventDefault();
                el.style.left = `${Math.max(0, Math.min(offsetLeft + dx, container.clientWidth - el.offsetWidth))}px`;
                el.style.top = `${Math.max(0, Math.min(offsetTop + dy, container.clientHeight - el.offsetHeight))}px`;
            };

            function endDrag(event: DragEvent) {
                if (contact(event, touchId)) stopDragging?.();
            }

            document.addEventListener(moveEvent, move, { passive: false });
            document.addEventListener(endEvent, endDrag);
            if (touchId !== undefined) document.addEventListener('touchcancel', endDrag);
            stopDragging = () => {
                document.removeEventListener(moveEvent, move);
                document.removeEventListener(endEvent, endDrag);
                document.removeEventListener('touchcancel', endDrag);
                stopDragging = undefined;
            };
        }

        function suppressDragClick(event: MouseEvent) {
            if (!dragged || event.detail === 0) return;
            event.preventDefault();
            event.stopImmediatePropagation();
        }

        el.addEventListener('mousedown', startDrag);
        el.addEventListener('touchstart', startDrag, { passive: true });
        el.addEventListener('click', suppressDragClick, true);
        cleanups.set(el, () => {
            stopDragging?.();
            el.removeEventListener('mousedown', startDrag);
            el.removeEventListener('touchstart', startDrag);
            el.removeEventListener('click', suppressDragClick, true);
        });
    },
    beforeUnmount(el) {
        cleanups.get(el)?.();
        cleanups.delete(el);
    },
};

export default draggable;
