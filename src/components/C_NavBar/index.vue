<template>
    <VanNavBar v-if="!isMbaseHosted()" @click-left="onBack" placeholder fixed>
        <template #title>
            {{ getTitle }}
        </template>

        <template #left>
            <button type="button" class="c-navbar__back" aria-label="返回">
                <i class="i-ph:caret-left-bold c-navbar__back-icon" />
            </button>
        </template>

        <template #right>
            <slot name="right" />
        </template>
    </VanNavBar>
    <div v-else-if="$slots.right" class="c-navbar__actions" role="group" :aria-label="`${getTitle || '页面'}操作`">
        <slot name="right" />
    </div>
</template>

<script setup lang="ts">
    import './index.scss';
    import { isMbaseHosted } from '@/platform/mbase';
    import { appProfile } from '@/config/app-profile';

    defineOptions({ name: 'CNavBar' });

    const props = defineProps({
        title: {
            type: String,
            default: '',
        },
    });

    const route = useRoute();

    const getTitle = computed(() => props.title || (route.meta.title as string));

    const router = useRouter();
    const onBack = () => {
        if (window.history.state?.back) router.back();
        else void router.replace(appProfile.home);
    };
</script>
