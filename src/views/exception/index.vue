<template>
    <div class="not-found">
        <C_NavBar :title="appTitle" />
        <C_StatusPage
            label="404"
            icon="ph:compass-bold"
            title="页面不存在"
            description="这个链接可能已经失效。请检查地址，或回到应用入口继续。"
        >
            <template #artwork>
                <img v-if="!artworkFailed" class="not-found__navigator" :src="navigatorArt" alt="" @error="artworkFailed = true" />
                <span v-else class="status-page__symbol"><C_Icon name="ph:compass-bold" :size="28" /></span>
            </template>
            <template #actions>
                <VanButton class="status-page__primary" block @click="goToEntry">
                    <i :class="needsLogin ? 'i-ph:sign-in-bold' : 'i-ph:house-bold'" aria-hidden="true" />
                    {{ needsLogin ? '前往登录' : '回到首页' }}
                </VanButton>
            </template>
        </C_StatusPage>
    </div>
</template>

<script setup lang="ts">
    import './index.scss';
    import { appProfile } from '@/config/app-profile';
    import { PageEnum } from '@/enums/pageEnum';
    import { useUserStore } from '@/store/modules/user';
    import navigatorArt from '@/assets/images/status-navigator.webp';

    defineOptions({ name: 'NotFound' });

    const appTitle = import.meta.env.VITE_GLOB_APP_TITLE || 'Robot H5';
    const router = useRouter();
    const userStore = useUserStore();
    const artworkFailed = ref(false);
    const needsLogin = computed(() => appProfile.auth === 'local' && !userStore.getToken);

    function goToEntry() {
        void router.replace(needsLogin.value ? PageEnum.BASE_LOGIN : appProfile.home);
    }
</script>
