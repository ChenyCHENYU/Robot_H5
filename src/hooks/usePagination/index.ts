import { computed, shallowRef } from 'vue';

export interface PageLoad {
    readonly page: number;
    readonly refresh: boolean;
}

/** 请求拥有独立身份，过期完成回调不能推进当前页。 */
export function usePagination(initialPage = 0) {
    let page = initialPage;
    const active = shallowRef<PageLoad>();
    const failed = shallowRef<PageLoad>();
    const loading = computed(() => !!active.value);
    const refreshing = computed(() => !!active.value?.refresh);
    const error = computed(() => !!failed.value);

    function start(refresh = false): PageLoad | undefined {
        if (active.value) return;
        const retry = refresh ? undefined : failed.value;
        const request = { page: refresh ? 1 : (retry?.page ?? page + 1), refresh: refresh || !!retry?.refresh };
        active.value = request;
        failed.value = undefined;
        return request;
    }

    function succeed(request: PageLoad) {
        if (active.value !== request) return false;
        ({ page } = request);
        active.value = undefined;
        return true;
    }

    function fail(request: PageLoad) {
        if (active.value !== request) return false;
        failed.value = request;
        active.value = undefined;
        return true;
    }

    function reset() {
        active.value = undefined;
        failed.value = undefined;
        page = 0;
    }

    function syncPage(knownPage: number) {
        if (!active.value && !failed.value) page = knownPage;
    }

    return { active, loading, refreshing, error, start, succeed, fail, reset, syncPage };
}
