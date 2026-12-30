<template>
    <div class="login-title">
        <img v-if="robotBrand.logo" class="logo login-title__logo" :src="robotBrand.logo" width="64" height="64" alt="" />
        <C_Logo v-else class="login-title__logo" :size="64" />
        <h1 class="login-title__heading">{{ robotBrand.title }}</h1>
        <p class="login-title__sub">{{ robotBrand.subtitle || '企业级移动应用框架' }}</p>
    </div>
</template>

<script setup lang="ts">
    import './index.scss';
    import { robotBrand } from '@/robot-brand';

    defineOptions({ name: 'LoginTitle' });
</script>
