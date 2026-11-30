import type { RouteRecordRaw } from 'vue-router';
import { PageEnum } from '@/enums/pageEnum';
import { appProfile } from '@/config/app-profile';

export const RootRoute: RouteRecordRaw = {
    path: '/',
    name: 'Root',
    redirect: appProfile.home,
    meta: {
        title: 'Root',
    },
};

export const LoginRoute: RouteRecordRaw = {
    path: PageEnum.BASE_LOGIN,
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: {
        title: '登录',
        mbaseRoot: true,
    },
};

export const PortalContextErrorRoute: RouteRecordRaw = {
    path: PageEnum.PORTAL_CONTEXT_ERROR,
    name: 'PortalContextError',
    component: () => import('@/views/portal-context-error/index.vue'),
    meta: {
        title: '无法继续访问',
        mbaseRoot: true,
    },
};

export const ErrorPageRoute: RouteRecordRaw = {
    path: '/:path(.*)*',
    name: PageEnum.ERROR_PAGE_NAME,
    alias: '/404',
    component: () => import('@/views/exception/index.vue'),
    meta: {
        title: '页面不存在',
    },
};
