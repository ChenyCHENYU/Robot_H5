export const errorPresentation = {
    auth: { label: '会话', title: '会话暂不可用', icon: 'ph:key-bold' },
    company: { label: '公司上下文', title: '公司上下文未就绪', icon: 'ph:buildings-bold' },
    permissions: { label: '访问权限', title: '暂无访问权限', icon: 'ph:shield-check-bold' },
    unavailable: { label: '服务状态', title: '应用暂不可用', icon: 'ph:cloud-slash-bold' },
} as const;
