<template>
    <VanPullRefresh class="w-full h-full" :model-value="isRefreshing" :disabled="disabled || isLoading" @refresh="refresh">
        <!-- 自定义下拉刷新插槽 -->
        <template #pulling="props">
            <slot name="pulling" v-bind="props">
                <div class="mi-default-pulling">
                    {{ pullDownPullingText }}
                </div>
            </slot>
        </template>

        <template #loosing>
            <slot name="loosing">
                <div class="mi-default-loosing">{{ pullDownLoosingText }}</div>
            </slot>
        </template>

        <template #loading>
            <slot name="loading">
                <div class="mi-default-loading">
                    <VanLoading size="22px">{{ pullDownLoadingText }}</VanLoading>
                </div>
            </slot>
        </template>

        <template v-if="refreshSucceeded" #success>
            <slot name="success">
                <div class="mi-default-success">{{ pullDownSuccessText }}</div>
            </slot>
        </template>

        <VanList
            :loading="isLoading"
            :finished="finished"
            :error="error"
            :immediate-check="immediateCheck"
            :offset="offset"
            @load="handleLoad"
            @update:error="handleErrorClick"
        >
            <!-- 默认插槽用于列表内容 -->
            <template #default>
                <slot name="list" :list="list"></slot>
            </template>

            <!-- 自定义加载状态插槽 -->
            <template #loading>
                <slot name="load-loading">
                    <div class="mi-default-loading">
                        <VanLoading size="22px" v-if="!isRefreshing">
                            {{ pullUpLoadingText }}
                        </VanLoading>
                    </div>
                </slot>
            </template>

            <template #finished>
                <slot name="load-finished">
                    <div class="mi-default-finished">
                        {{ list.length > showFinishedTextNumber ? pullUpFinishedText : '' }}
                    </div>
                </slot>
            </template>

            <template #error>
                <slot name="load-error">
                    <div class="mi-default-error">
                        {{ pullUpErrorText }}
                    </div>
                </slot>
            </template>
        </VanList>

        <!-- 支持自定义空状态 -->
        <div v-if="!list.length && !isLoading && !isRefreshing">
            <slot name="empty">
                <VanEmpty :description="emptyDataText"> </VanEmpty>
            </slot>
        </div>
    </VanPullRefresh>
</template>

<script setup lang="ts" generic="T extends ListItem">
    import './index.scss';

    import type { ListItem, PullRefreshListProps, PullRefreshListInstance } from '#/PullRefreshList/type';
    import { usePagination, type PageLoad } from '@/hooks/usePagination';

    defineOptions({
        name: 'PullRefreshList',
    });

    const props = withDefaults(defineProps<PullRefreshListProps<T>>(), {
        disabled: false,
        offset: 100,
        immediateCheck: true,
        pageSize: 10,
        showFinishedTextNumber: 6,
        pullDownPullingText: '下拉即可刷新...',
        pullDownLoosingText: '释放立即刷新...',
        pullDownLoadingText: '正在刷新...',
        pullDownSuccessText: '刷新成功',
        pullUpLoadingText: '正在加载...',
        pullUpFinishedText: '没有更多了',
        pullUpErrorText: '加载失败，点击重试',
        emptyDataText: '暂无数据',
    });

    const pagination = usePagination();
    const { loading: isLoading, refreshing: isRefreshing, error } = pagination;
    const finished = ref(false);
    const refreshSucceeded = ref(false);
    const list = shallowRef<T[]>([]);
    let legacyRequest: PageLoad | undefined;
    let queuedRefresh: boolean | undefined;

    const emit = defineEmits<{
        // 旧式调用方通过暴露的方法报告请求结果。
        (e: 'onLoad', page: number, pageSize: number): void;
        // 数据加载完成事件
        (e: 'onLoadSuccess', data: T[], total: number): void;
        // 数据加载失败事件
        (e: 'onLoadError'): void;
    }>();

    async function load(refresh = false) {
        if (legacyRequest) {
            if (!isLoading.value) queuedRefresh = queuedRefresh || refresh;
            return;
        }
        const request = pagination.start(refresh);
        if (!request) return;
        if (request.refresh) {
            refreshSucceeded.value = false;
            finished.value = false;
        }
        if (!props.loadPage) {
            legacyRequest = request;
            emit('onLoad', request.page, props.pageSize);
            return;
        }
        try {
            const { records, total } = await props.loadPage(request.page, props.pageSize, request.refresh);
            applyPage(request, records, total);
        } catch {
            fail(request);
        }
    }
    const handleLoad = () => { void load(); };
    const handleErrorClick = handleLoad;
    const refresh = () => { void load(true); };

    function applyPage(request: PageLoad, data: T[], totalCount?: number) {
        if (pagination.active.value !== request) return;
        if (request.refresh) refreshSucceeded.value = true;
        list.value = request.refresh ? [...data] : [...list.value, ...data];
        finished.value = totalCount === undefined ? data.length < props.pageSize : list.value.length >= totalCount;
        pagination.succeed(request);
        emit('onLoadSuccess', data, totalCount ?? list.value.length);
    }

    function fail(request: PageLoad) {
        if (pagination.fail(request)) emit('onLoadError');
    }

    function settleLegacy(complete: (request: PageLoad) => void) {
        if (!legacyRequest) return;
        const request = legacyRequest;
        const next = queuedRefresh;
        legacyRequest = undefined;
        queuedRefresh = undefined;
        complete(request);
        if (next !== undefined) void load(next);
    }

    function updateList(data: T[], totalCount?: number) {
        settleLegacy(request => applyPage(request, data, totalCount));
    }
    function setError() {
        if (legacyRequest) settleLegacy(fail);
        else if (!props.loadPage) {
            const request = pagination.start();
            if (request) fail(request);
        }
    }
    function reset() {
        list.value = [];
        finished.value = false;
        refreshSucceeded.value = false;
        queuedRefresh = undefined;
        pagination.reset();
    }
    onBeforeUnmount(() => {
        legacyRequest = undefined;
        queuedRefresh = undefined;
        pagination.reset();
    });
    defineExpose<PullRefreshListInstance<T>>({ updateList, setError, reset, refresh, get list() { return list.value; } });
</script>
