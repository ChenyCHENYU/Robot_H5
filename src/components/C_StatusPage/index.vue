<template>
    <main class="status-page">
        <section class="status-page__card" :aria-labelledby="headingId">
            <div class="status-page__hero" :class="{ 'status-page__hero--art': $slots.artwork }" aria-hidden="true">
                <div class="status-page__orbit" />
                <span class="status-page__label"><span />{{ label }}</span>
                <slot name="artwork">
                    <span class="status-page__symbol">
                        <C_Icon :name="icon" :size="28" />
                    </span>
                </slot>
            </div>
            <div class="status-page__body">
                <div aria-live="polite" aria-atomic="true">
                    <h1 :id="headingId" class="status-page__title">{{ title }}</h1>
                    <p class="status-page__description">{{ description }}</p>
                </div>
                <div v-if="$slots.actions" class="status-page__actions">
                    <slot name="actions" />
                </div>
                <slot name="details" />
            </div>
        </section>
    </main>
</template>

<script setup lang="ts">
    import { useId } from 'vue';
    import './index.scss';

    defineOptions({ name: 'CStatusPage' });
    defineProps<{ label: string; icon: string; title: string; description: string }>();

    const headingId = useId();
</script>
