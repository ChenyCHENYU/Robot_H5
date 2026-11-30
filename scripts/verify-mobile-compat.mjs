import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getViteEnvironmentValues } from './build-environment.mjs';
import { resolveAppProfile } from '../build/app-profiles.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => readFile(path.join(root, file), 'utf8');

const [
  buildSource,
  viteSource,
  viewportSource,
  unoSource,
  htmlSource,
  navigationSource,
  hostSource,
  mbaseEntrySource,
  h5ConfigSource,
  navBarSource,
  companyContextSource,
  permissionApiSource,
  baseRouterSource,
  httpSource,
  httpEnumSource,
] = await Promise.all([
  read('build/vite/build.ts'),
  read('vite.config.ts'),
  read('build/vite/plugin/postcssPxToView.ts'),
  read('uno.config.ts'),
  read('index.html'),
  read('src/platform/mbase/navigation.ts'),
  read('src/platform/mbase/host.ts'),
  read('src/platform/mbase/index.ts'),
  read('src/h5.config.ts'),
  read('src/components/C_NavBar/index.vue'),
  read('src/platform/mbase/company-context.ts'),
  read('src/api/permission.ts'),
  read('src/router/base.ts'),
  read('src/utils/http/index.ts'),
  read('src/utils/http/httpEnum.ts'),
]);

assert.match(buildSource, /target:\s*'es2018'/);
assert.match(buildSource, /cssTarget:\s*'chrome61'/);
assert.match(viewportSource, /enableMediaQuery:\s*true/);
assert.doesNotMatch(viewportSource, /maxDisplayWidth:\s*\d+/);
assert.match(viteSource, /postcssLegacyFallbacks\(\)/);
assert.match(viteSource, /robot-h5:build-identity/);
assert.match(viteSource, /禁止绕过统一构建入口/);
assert.doesNotMatch(viteSource, /return `\$\{use\}@layer components/);
assert.doesNotMatch(unoSource, /outputToCssLayers\s*:/);
assert.match(unoSource, /important:\s*'#app'/);
assert.doesNotMatch(htmlSource, /<style>\s*@layer/);
assert.doesNotMatch(htmlSource, /uni\.webview/);
assert.ok(existsSync(path.join(root, 'public/vendor/uni.webview.1.5.8.js')));

assert.match(hostSource, /detectMbaseHost/);
assert.match(hostSource, /appProfile\.mode !== 'integrated'/);
assert.match(mbaseEntrySource, /@robot-h5\/core\/bridge/);
assert.match(h5ConfigSource, /mbase:\s*\{/);
assert.match(h5ConfigSource, /VITE_MBASE_ORIGIN/);
assert.match(h5ConfigSource, /appSdkUrl/);
assert.match(navigationSource, /router\.afterEach/);
assert.match(navigationSource, /@robot-h5\/core\/bridge/);
assert.match(navigationSource, /navigation:state/);
assert.match(navigationSource, /mbase:navigation-command/);
assert.match(navBarSource, /v-if="!isMbaseHosted\(\)"/);
assert.match(navBarSource, /v-else-if="\$slots\.right"[\s\S]*<slot name="right"/);
// 会话与公司状态顺序由 host-contract、login-transition 和 session-contract 的行为用例验证。
assert.match(companyContextSource, /\/hrms\/user\/changeCompany/);
assert.match(companyContextSource, /withMbaseCompanyContext/);
assert.match(companyContextSource, /getMbaseCompanyScopedKey/);
assert.match(permissionApiSource, /withMbaseCompanyContext/);
assert.match(baseRouterSource, /PortalContextErrorRoute/);
const productionValues = getViteEnvironmentValues('production', resolveAppProfile('production', 'integrated'));
assert.equal(productionValues.VITE_APP_MODE, 'integrated');
assert.equal(productionValues.VITE_MBASE_COMPANY_SYNC_MODE, 'server');
assert.match(httpSource, /isIntegratedMode\(\) \? 'Bearer'/);
assert.match(httpSource, /ResultEnum\.PLATFORM_SUCCESS/);
assert.match(httpSource, /ResultEnum\.PLATFORM_TOKEN_EXPIRED/);
assert.match(httpEnumSource, /PLATFORM_SUCCESS = 2000/);

const distDirectory = path.join(root, 'dist');
const hasDist = existsSync(distDirectory);
if (hasDist) {
  const cssFiles = [];
  const collectCss = async directory => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) await collectCss(entryPath);
      else if (entry.name.endsWith('.css')) cssFiles.push(entryPath);
    }
  };
  await collectCss(distDirectory);
  const css = (await Promise.all(cssFiles.map(file => readFile(file, 'utf8')))).join('\n');
  assert.doesNotMatch(css, /@layer\b/);

  const jsDirectory = path.join(distDirectory, 'static', 'js');
  if (existsSync(jsDirectory)) {
    const jsFiles = (await readdir(jsDirectory, { withFileTypes: true }))
      .filter(entry => entry.isFile() && entry.name.endsWith('.js'))
      .map(entry => path.join(jsDirectory, entry.name));
    const javascript = (await Promise.all(jsFiles.map(file => readFile(file, 'utf8')))).join('\n');
    assert.doesNotMatch(javascript, /WEB_INVOKE_APPSERVICE/);
  }
}

const sourceFiles = [];
const collectSource = async directory => {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await collectSource(entryPath);
    else if (/\.(?:ts|vue)$/.test(entry.name)) sourceFiles.push(entryPath);
  }
};
await collectSource(path.join(root, 'src'));
const source = (await Promise.all(sourceFiles.map(file => readFile(file, 'utf8')))).join('\n');
assert.doesNotMatch(source, /window\.(?:android|webkit)\b/);
assert.doesNotMatch(source, /plus\.webview\b/);
assert.doesNotMatch(source, /postMessage\([^\n]*['"]\*['"]/);
assert.ok(!existsSync(path.join(root, 'src/platform/mbase/transport.ts')));
assert.ok(!existsSync(path.join(root, 'src/platform/mbase/capability.ts')));

console.log(`移动端兼容与 mbase 集成静态校验通过${hasDist ? '，已检查 dist 产物' : '，当前没有 dist 产物'}`);
