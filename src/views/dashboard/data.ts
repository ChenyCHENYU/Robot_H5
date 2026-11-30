import { menuItems } from '@/views/demo/data';
import { hookCategories } from '@/views/hooks/data';

export interface Quote {
    text: string;
    author: string;
}

export interface QuickAction {
    icon: string;
    label: string;
    desc: string;
    route: string;
    color: string;
    tint: string;
}

export interface Feature {
    icon: string;
    title: string;
    desc: string;
    color: string;
}

export const quotes: Quote[] = [
    { text: '构建有温度的产品，让每一行代码都有意义。', author: '金恒' },
    { text: '保持好奇，保持谦逊，把想法一步步变成现实。', author: '敏捷团队' },
    { text: '好的设计是看不见的，好的代码也是。', author: '金恒' },
    { text: '把复杂的事做简单，把简单的事做极致。', author: '敏捷团队' },
    { text: '每一个像素，都应该值得被认真对待。', author: '金恒' },
];

const customerAction: QuickAction = { icon: 'ph:address-book-bold', label: '客户档案', desc: '查询 · 新增 · 编辑', route: '/customerArchive', color: 'var(--ds-violet)', tint: 'var(--ds-violet-light)' };
export const quickActions: QuickAction[] = __ROBOT_DEMOS__ ? [
    { icon: 'ph:wrench-bold', label: '工单表单', desc: '多步骤 · 动态验证', route: '/formDemo', color: 'var(--ds-warning)', tint: 'var(--ds-bg-secondary)' },
    customerAction,
    { icon: 'ph:chart-bar-bold', label: '数据图表', desc: '多种图表 · 数据展示', route: '/chart', color: 'var(--ds-accent)', tint: 'var(--ds-accent-light)' },
    { icon: 'ph:pen-nib-bold', label: '手写签名', desc: '手写笔迹 · 撤销保存', route: '/hooks/signature', color: 'var(--ds-danger)', tint: 'var(--ds-bg-secondary)' },
] : [customerAction];

export interface StatItem {
    label: string;
    value: string;
    color?: string;
}

export const statsItems: StatItem[] = __ROBOT_DEMOS__ ? [
    { label: '组件', value: String(menuItems.length), color: 'var(--ds-accent)' },
    { label: '能力', value: String(hookCategories.reduce((count, category) => count + category.items.length, 0)), color: 'var(--ds-warning)' },
    { label: 'TypeScript', value: '100%', color: 'var(--ds-success)' },
] : [];

export const heroOrbCount = 4;

export const features: Feature[] = [
    { icon: 'ph:lightning-bold', title: 'Vite 7', desc: '极速构建与热更新', color: 'var(--ds-warning)' },
    { icon: 'ph:paint-brush-bold', title: 'UnoCSS', desc: '原子化 CSS 引擎', color: 'var(--ds-danger)' },
    { icon: 'ph:shield-check-bold', title: 'TypeScript', desc: '全量类型安全', color: 'var(--ds-violet)' },
    { icon: 'ph:database-bold', title: 'Pinia', desc: '响应式状态管理', color: 'var(--ds-success)' },
    { icon: 'ph:chart-bar-bold', title: 'ECharts', desc: '可视化图表引擎', color: 'var(--ds-accent)' },
    { icon: 'ph:atom-bold', title: 'Core Hooks', desc: '15 个设备能力 Hook', color: 'var(--ds-violet)' },
];
