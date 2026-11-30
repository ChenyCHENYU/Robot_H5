import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const directory = new URL('../dist/static/', import.meta.url);
const identity = JSON.parse(await readFile(new URL('../dist/env.json', import.meta.url), 'utf8'));
const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const favicon = html.match(/<link\b[^>]*rel=["']?icon["']?[^>]*>/i)?.[0] ?? '';
const faviconUrl = favicon.match(/\bhref=["']?([^\s"'>]+)/)?.[1];
assert.equal(faviconUrl, `${identity.runtime.publicPath}logo.svg`, 'favicon 部署前缀必须只添加一次');
assert.ok(html.includes('shell-logo-title'), '启动加载屏必须内联品牌 Logo');
assert.ok(!html.includes('%BASE_URL%') && !/<%[-=]/.test(html), 'HTML 模板必须完成渲染');
const javascript = await readdir(new URL('js/', directory));
const initialResources = new Set([...html.matchAll(/\b(?:src|href)=["']([^"']+\.(?:js|css))["']/g)]
    .map(match => match[1])
    .filter(path => path.startsWith(`${identity.runtime.publicPath}static/`)));
assert.ok(initialResources.size > 0, '缺少首屏脚本与样式');
const initialBytes = await Promise.all([...initialResources].map(async path => {
    const relative = path.slice(identity.runtime.publicPath.length + 'static/'.length);
    return gzipSync(await readFile(new URL(relative, directory))).length;
}));
const initialGzip = initialBytes.reduce((total, bytes) => total + bytes, 0);
// 演示站包含浏览器端 Mock 数据与完整示例，正式预设使用更严格的预算。
const initialBudgetKiB = identity.runtime.profile === 'demo' ? 360 : 300;
assert.ok(initialGzip < initialBudgetKiB * 1024, `首屏 JS/CSS gzip 超出 ${initialBudgetKiB} KiB：${initialGzip}`);
const entries = await Promise.all(javascript.filter(file => /^index-.*\.js$/.test(file)).map(async file => ({ file, data: await readFile(new URL(`js/${file}`, directory)) })));
const entry = entries.sort((a, b) => b.data.length - a.data.length)[0];
assert.ok(entry, '缺少入口脚本');
assert.ok(entry.data.length < 512000, `入口 JS 超出 500 KiB：${entry.data.length}`);
assert.ok(gzipSync(entry.data).length < 163840, '入口 gzip 超出 160 KiB');
const files = await readdir(new URL('css/', directory));
const styles = await Promise.all(files.map(file => readFile(new URL(`css/${file}`, directory), 'utf8')));
assert.equal(styles.filter(css => css.includes('--ds-bg:')).length, 1, '全局主题必须只输出一次');
assert.ok(styles.every(css => !css.includes(':deep(')), '外置样式不能残留 :deep');
assert.ok(styles.every(css => !/@layer\b/.test(css)), 'PDA 样式不能输出 @layer');
console.log(`资源检查通过：入口 ${(entry.data.length / 1024).toFixed(1)} KiB，首屏 JS/CSS gzip ${(initialGzip / 1024).toFixed(1)} KiB，全局主题一份`);
