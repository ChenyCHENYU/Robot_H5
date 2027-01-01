import { ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { getCustomerDetail } from '@/api/customer';
import { useRouteAccessRecovery } from '@/router/session-navigation';
import type { Customer } from '#/Customer/type';
import { hasCustomerId } from './data';

export function useCustomerRecord() {
    const { currentRoute } = useRouter();
    const pageName = currentRoute.value.name;
    const recoverAccess = useRouteAccessRecovery();
    const customer = shallowRef<Customer>();
    const status = ref<'loading' | 'new' | 'ready' | 'error'>('loading');
    const attempt = ref(0);

    watch([
        () => currentRoute.value.name === pageName,
        () => currentRoute.value.query.id,
        attempt,
    ], async ([active, rawId], _previous, onCleanup) => {
        if (!active) return;
        customer.value = undefined;
        if (!rawId) {
            status.value = 'new';
            return;
        }
        const id = typeof rawId === 'string' ? Number(rawId) : NaN;
        if (!Number.isSafeInteger(id) || id <= 0) {
            status.value = 'error';
            return;
        }

        status.value = 'loading';
        const origin = currentRoute.value;
        const controller = new AbortController();
        onCleanup(() => controller.abort());
        const isCurrent = () => !controller.signal.aborted && currentRoute.value.name === pageName && currentRoute.value.query.id === rawId;
        try {
            const record = await getCustomerDetail(id, controller.signal);
            if (!isCurrent()) return;
            if (!hasCustomerId(record, id)) throw new Error('客户详情与当前记录不匹配');
            customer.value = record;
            status.value = 'ready';
        } catch (error) {
            if (!isCurrent()) return;
            status.value = 'error';
            recoverAccess(error, origin);
        }
    }, { immediate: true });

    return { customer, status, load: () => { attempt.value++; }, recoverAccess };
}
