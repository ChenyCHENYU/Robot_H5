import { shallowRef, watchEffect, type App, type Directive, type DirectiveBinding } from 'vue';
import { usePermissionStoreWidthOut } from '@/store/modules/permission';

/**
 * 权限校验 Hook
 *
 * @example
 * ```ts
 * const { hasPermission } = usePermission();
 * const canAdd = hasPermission('customer:add');
 * ```
 */
export function usePermission() {
    const permissionStore = usePermissionStoreWidthOut();

    /** 检查是否拥有指定按钮权限 */
    function hasPermission(code: string): boolean {
        return permissionStore.hasPermission(code);
    }

    /** 检查是否拥有任一权限 */
    function hasAnyPermission(codes: string[]): boolean {
        return codes.some(code => permissionStore.hasPermission(code));
    }

    return { hasPermission, hasAnyPermission };
}

/**
 * v-permission 指令
 *
 * 用于按钮级权限控制，无权限时移除 DOM 元素。
 *
 * @example
 * ```html
 * <van-button v-permission="'customer:add'">新增客户</van-button>
 * <van-button v-permission="['customer:edit', 'customer:admin']">编辑</van-button>
 * ```
 */
const directiveStates = new WeakMap<HTMLElement, { value: ReturnType<typeof shallowRef<string | string[]>>; stop: () => void }>();
const permissionDirective: Directive<HTMLElement, string | string[]> = {
    mounted(el: HTMLElement, binding: DirectiveBinding<string | string[]>) {
        const value = shallowRef(binding.value);
        const permissionStore = usePermissionStoreWidthOut();
        const originalDisplay = el.style.display;
        const stop = watchEffect(() => {
            const codes = Array.isArray(value.value) ? value.value : [value.value];
            const allowed = !value.value || codes.some(code => permissionStore.hasPermission(code));
            el.style.display = allowed ? originalDisplay : 'none';
        });
        directiveStates.set(el, { value, stop });
    },
    updated(el, binding) { const state = directiveStates.get(el); if (state) state.value.value = binding.value; },
    unmounted(el) { directiveStates.get(el)?.stop(); directiveStates.delete(el); },
};

/** 注册 v-permission 指令 */
export function setupPermissionDirective(app: App) {
    app.directive('permission', permissionDirective);
}
