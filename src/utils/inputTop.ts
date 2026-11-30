/** 跟随可视视口与焦点变化，让输入框保持在真实滚动容器的可见范围内。 */
class InputVisibility {
    private input: HTMLElement | null = null;
    private frame = 0;
    private dispose: (() => void) | undefined;

    private isEditable(element: EventTarget | null): element is HTMLElement {
        if (!(element instanceof HTMLElement)) return false;
        if (element instanceof HTMLTextAreaElement) return !element.disabled;
        if (element instanceof HTMLInputElement) {
            return !element.disabled && /^(text|search|password|email|url|tel|number)$/.test(element.type);
        }
        return element.isContentEditable;
    }

    private scrollContainer(element: HTMLElement): HTMLElement {
        let parent = element.parentElement;
        while (parent && parent !== document.body) {
            const overflow = getComputedStyle(parent).overflowY;
            if (parent.clientHeight > 0 && (parent.hasAttribute('data-page-scroll') ||
                (/auto|scroll|overlay/.test(overflow) && parent.scrollHeight > parent.clientHeight))) return parent;
            parent = parent.parentElement;
        }
        return (document.scrollingElement || document.documentElement) as HTMLElement;
    }

    private visibleBounds(container: HTMLElement) {
        const viewport = window.visualViewport;
        const viewportTop = viewport ? viewport.offsetTop : 0;
        const viewportBottom = viewportTop + (viewport ? viewport.height : window.innerHeight);
        const bounds = container.getBoundingClientRect();
        let top = Math.max(viewportTop, bounds.top) + 8;
        const bottom = Math.min(viewportBottom, bounds.bottom) - 8;
        const navbar = document.querySelector('.van-nav-bar--fixed')?.getBoundingClientRect();
        if (navbar && navbar.height > 0 && navbar.top <= viewportTop + 1) top = Math.max(top, navbar.bottom + 8);
        return { top, bottom };
    }

    private adjust = () => {
        this.frame = 0;
        const { input } = this;
        if (!input || !input.isConnected || document.activeElement !== input) return;
        const container = this.scrollContainer(input);
        const { top, bottom } = this.visibleBounds(container);
        if (bottom <= top) return;
        const rect = input.getBoundingClientRect();
        // 高于可视范围的 textarea 对齐顶部，避免上下补偿来回振荡。
        const delta = rect.height > bottom - top || rect.top < top
            ? rect.top - top
            : Math.max(0, rect.bottom - bottom);
        if (Math.abs(delta) >= 1) container.scrollTop += delta;
    };

    private schedule = () => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(this.adjust);
    };

    private focusIn = (event: FocusEvent) => {
        this.input = this.isEditable(event.target) ? event.target : null;
        if (this.input) this.schedule();
    };

    private focusOut = () => {
        this.input = null;
        cancelAnimationFrame(this.frame);
    };

    init = (): (() => void) => {
        if (this.dispose) return this.dispose;
        const viewport = window.visualViewport;
        document.addEventListener('focusin', this.focusIn);
        document.addEventListener('focusout', this.focusOut);
        window.addEventListener('resize', this.schedule);
        viewport?.addEventListener('resize', this.schedule);
        viewport?.addEventListener('scroll', this.schedule);
        this.dispose = () => {
            document.removeEventListener('focusin', this.focusIn);
            document.removeEventListener('focusout', this.focusOut);
            window.removeEventListener('resize', this.schedule);
            viewport?.removeEventListener('resize', this.schedule);
            viewport?.removeEventListener('scroll', this.schedule);
            this.focusOut();
            this.dispose = undefined;
        };
        return this.dispose;
    };
}

export default new InputVisibility();
