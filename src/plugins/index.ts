// 引入 UnoCSS 全局样式；使用 #app 选择器提升优先级，兼容旧 WebView。
import 'virtual:uno.css';
// 引入 svg-icons
import 'virtual:svg-icons-register';
// 引入nprogress样式
import 'nprogress/nprogress.css';
// 引入全局样式
import '@/styles/common.scss';

import { vantPlugins } from './miracleComponents';

import { useDirectives } from '@/utils/directives';
import { useDevtool } from './devtool';
import { setupUpdater } from './updater';
import { setupIconify } from './iconify';
import { setupPermissionDirective } from '@/hooks/usePermission';

import inputTop from '@/utils/inputTop';

// 预注册 Iconify 图标集到运行时，消除首次渲染时的 CDN 网络请求
setupIconify();

export const setupPlugins = (app: import('vue').App) => {
  app.onUnmount(inputTop.init());
  vantPlugins(app); // UI组件
  useDirectives(app); // 指令
  setupPermissionDirective(app); // v-permission 按钮权限指令
  void useDevtool({ enabled: String(import.meta.env.VITE_DISABLE_DEVTOOLS) === 'true' });
  setupUpdater(app);
};
