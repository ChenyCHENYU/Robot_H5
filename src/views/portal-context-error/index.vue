<template>
    <C_StatusPage
        class="context-error"
        :label="presentation.label"
        :icon="presentation.icon"
        :title="presentation.title"
        :description="errorMessage"
    >
        <template v-if="canRetry || isLocal || portalLink" #actions>
            <VanButton v-if="canRetry" class="status-page__primary" block :loading="retrying" @click="retry">
                <i class="i-ph:arrows-clockwise-bold" aria-hidden="true" />
                {{ errorKind === 'company' ? '重新同步' : '重新校验' }}
            </VanButton>
            <VanButton
                v-if="isLocal"
                :class="canRetry ? 'status-page__secondary' : 'status-page__primary'"
                block
                @click="backToLogin"
            >
                返回登录
            </VanButton>
            <VanButton
                v-else-if="portalLink"
                tag="a"
                :href="portalLink"
                :target="host === 'iframe' ? '_top' : undefined"
                :class="canRetry ? 'status-page__secondary' : 'status-page__primary'"
                block
            >
                返回移动门户
            </VanButton>
        </template>
        <template #details>
            <p v-if="host === 'app'" class="context-error__hint">请使用门户顶部的返回按钮。</p>
            <details class="status-page__details">
                <summary>查看故障信息</summary>
                <p>错误码：{{ errorCode }}</p>
                <p>可将错误码提供给管理员排查。</p>
            </details>
        </template>
    </C_StatusPage>
</template>

<script setup lang="ts">
    import { computed, onMounted, ref, watch } from 'vue';
    import { useRoute, useRouter } from 'vue-router';
    import { PageEnum } from '@/enums/pageEnum';
    import { appProfile } from '@/config/app-profile';
    import { usePermissionStoreWidthOut } from '@/store/modules/permission';
    import { useUserStoreWidthOut } from '@/store/modules/user';
    import { reportPortalPageState } from '@/platform/mbase/page-state';
    import { getMbaseHost } from '@/platform/mbase/host';
    import { errorPresentation } from './data';
    import './index.scss';

    defineOptions({ name: 'PortalContextError' });

    const router = useRouter();
    const route = useRoute();
    const userStore = useUserStoreWidthOut();
    const retrying = ref(false);
    const isLocal = appProfile.auth === 'local';
    const host = getMbaseHost();
    const portalLink = isLocal || host === 'app' ? '' : getPortalLink();
    const errorKind = computed(() => userStore.runtimeError?.kind || (userStore.companyContextError ? 'company' : 'auth'));
    const errorCode = computed(() => userStore.runtimeError?.code || userStore.companyContextError?.code || 'PORTAL_SESSION_REQUIRED');
    const errorMessage = computed(() => userStore.runtimeError?.message || '请从应用入口重新进入，或重新校验当前会话。');
    const presentation = computed(() => errorPresentation[errorKind.value]);
    const canRetry = computed(() => Boolean(userStore.getToken) && (appProfile.auth === 'local' || Boolean(userStore.getCompanyId)));

    function reportState() {
        void reportPortalPageState({
            status: errorKind.value === 'permissions' ? 'access-denied' : 'unavailable',
            title: presentation.value.title, message: errorMessage.value, code: errorCode.value,
        });
    }
    onMounted(reportState);
    watch(errorCode, reportState);

    async function retry() {
        if (retrying.value) return;
        retrying.value = true;
        try {
            const rawTarget = typeof route.query.redirect === 'string' ? route.query.redirect : appProfile.home;
            const target = rawTarget.startsWith('/') && !rawTarget.startsWith('//') && !rawTarget.startsWith(PageEnum.PORTAL_CONTEXT_ERROR)
                ? rawTarget : appProfile.home;
            if (userStore.companyContextStatus === 'error') userStore.setCompanyContextStatus('idle');
            usePermissionStoreWidthOut().resetPermissions();
            await router.replace(target);
        } finally {
            retrying.value = false;
        }
    }

    function backToLogin() {
        userStore.clearLocalSession();
        void router.replace(PageEnum.BASE_LOGIN);
    }

    function getPortalLink(): string {
        const origin = String(import.meta.env.VITE_MBASE_ORIGIN || '');
        try {
            const portal = new URL(origin);
            // 与 vite.config.ts 校验一致。开发环境的预览产物也允许已配置的回环门户。
            const localPortal = import.meta.env.MODE === 'development' && portal.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(portal.hostname);
            return portal.origin === origin && (portal.protocol === 'https:' || localPortal) ? origin : '';
        } catch { return ''; }
    }
</script>
