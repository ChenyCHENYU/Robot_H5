import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { applyAppProfile, resolveAppProfile, validateProfileRoutes } from '../build/app-profiles.mjs'
import {
  ENVIRONMENTS,
  detectBranchName,
  getEnvironment,
  getEnvironmentFromBranch,
  getEnvironmentFromMode,
  getViteEnvironmentValues,
  parseViteEnvironmentValues,
  resolveBuildEnvironment,
} from './build-environment.mjs'

const projectConfig = JSON.parse(readFileSync(resolve('project.config.json'), 'utf8'))

assert.equal(getEnvironment('test').name, 'sit')
assert.equal(getEnvironment('prd').name, 'production')
assert.equal(getEnvironmentFromMode('pre')?.name, 'pre')
assert.equal(getEnvironmentFromBranch('origin/sit')?.name, 'sit')
assert.equal(detectBranchName({ GITHUB_REF_NAME: 'uat' }), 'uat')
assert.equal(detectBranchName({ GIT_BRANCH: 'origin/main' }), 'main')
assert.equal(resolveBuildEnvironment({ branch: 'main' })?.name, 'production')
assert.equal(getEnvironmentFromBranch('prd'), null, 'prd 不是生产发布分支')
assert.deepEqual(ENVIRONMENTS.production.branches, ['main'])
assert.throws(
  () => resolveBuildEnvironment({ branch: 'prd' }),
  /dev \/ sit \/ uat \/ pre \/ main/
)
assert.equal(
  resolveBuildEnvironment({
    branch: 'main',
    explicitEnvironment: 'prd',
  }).name,
  'production',
  'prd 可作为环境参数别名，但生产分支必须是 main'
)
assert.throws(
  () =>
    resolveBuildEnvironment({
      branch: 'sit',
      explicitEnvironment: 'uat',
    }),
  /H5 环境与分支冲突/
)
assert.throws(
  () =>
    resolveBuildEnvironment({
      branch: 'feature/demo',
      explicitEnvironment: 'prd',
    }),
  /dev \/ sit \/ uat \/ pre \/ main/
)
assert.equal(
  resolveBuildEnvironment({
    branch: 'main',
    explicitEnvironment: 'vercel',
    allowDemo: true,
  }).name,
  'vercel',
  'Vercel DEMO 保留独立显式构建入口'
)
assert.throws(
  () =>
    resolveBuildEnvironment({
      branch: 'main',
      explicitEnvironment: 'vercel',
    }),
  /pnpm build:vercel/,
  '标准 build:h5 不能被环境变量切换成 DEMO'
)

for (const name of Object.keys(ENVIRONMENTS)) {
  const values = getViteEnvironmentValues(name)
  assert.equal(values.VITE_ENV, name, `${name} 的 VITE_ENV 必须与环境名一致`)
  assert.match(values.VITE_GLOB_APP_ID, /\S+/, `${name} 缺少 VITE_GLOB_APP_ID`)
  assert.equal(values.VITE_OUTPUT_DIR, 'dist', `${name} 的输出目录必须是 dist`)

  if (['sit', 'uat', 'pre', 'production'].includes(name)) {
    const standalone = getViteEnvironmentValues(name, resolveAppProfile(name, 'standalone'))
    const integrated = getViteEnvironmentValues(name, resolveAppProfile(name, 'integrated'))
    assert.equal(standalone.VITE_APP_MODE, 'standalone')
    assert.equal(integrated.VITE_APP_MODE, 'integrated')
    assert.equal(standalone.VITE_PUBLIC_PATH, integrated.VITE_PUBLIC_PATH)
    assert.equal(standalone.VITE_USE_MOCK, false)
    assert.equal(integrated.VITE_USE_MOCK, false)
    assert.equal(standalone.VITE_MBASE_ORIGIN, undefined)
    assert.match(integrated.VITE_MBASE_ORIGIN || '', /^https:\/\//)
  }
}

assert.throws(() => resolveAppProfile('production', 'demo'), /只能在 development/)
assert.throws(() => resolveAppProfile('development', 'unknown'), /未知应用预设/)
assert.equal(resolveAppProfile('development', 'integrated').auth, 'host')
assert.equal(getViteEnvironmentValues('vercel').VITE_USE_MOCK, true)

const development = getViteEnvironmentValues('development')
assert.equal(parseViteEnvironmentValues({ ...development, VITE_GLOB_APP_TITLE: 'false' }).VITE_GLOB_APP_TITLE, 'false')
assert.equal(parseViteEnvironmentValues({ ...development, VITE_HASH_ROUTE: 'true' }).VITE_HASH_ROUTE, true)
assert.throws(() => parseViteEnvironmentValues({ ...development, VITE_PORT: 'invalid' }), /VITE_PORT/)
assert.throws(() => parseViteEnvironmentValues({ ...development, VITE_PROXY: 'broken' }), /VITE_PROXY/)
assert.throws(() => parseViteEnvironmentValues({ ...development, VITE_PROXY: [['/api']] }), /VITE_PROXY/)
const customApi = { ...development, VITE_GLOB_API_URL: 'https://api.example.test', VITE_GLOB_API_URL_PREFIX: '/custom' }
assert.equal(applyAppProfile(customApi, resolveAppProfile('development', 'demo')).VITE_GLOB_API_URL_PREFIX, '/api')
assert.equal(applyAppProfile(customApi, resolveAppProfile('development', 'standalone')).VITE_GLOB_API_URL_PREFIX, '/custom')

const integratedProfile = resolveAppProfile('development', 'integrated')
assert.throws(
  () => validateProfileRoutes({ ...integratedProfile, home: '/not-registered' }),
  /integrated 的首页路由未注册或未启用：\/not-registered/
)
assert.throws(
  () => validateProfileRoutes({ ...integratedProfile, home: '/dashboard' }),
  /integrated 的首页路由未注册或未启用：\/dashboard/
)
assert.throws(
  () => validateProfileRoutes({ ...integratedProfile, account: false, demos: false, tabs: ['/mine', '/hooks'] }),
  /integrated 的 Tab 路由未注册或未启用：\/mine、\/hooks/
)
assert.doesNotThrow(
  () => validateProfileRoutes({ ...integratedProfile, account: true, demos: true, home: '/mine', tabs: ['/hooks'] })
)

for (const name of ['sit', 'uat', 'pre', 'prd']) {
  const environment = projectConfig.environments?.[name]
  assert.ok(environment, `project.config.json 缺少 ${name} 环境`)
  assert.match(environment.webUrl, /^https:\/\//)
  assert.match(environment.apiPrefix, /^\/?[\w-]+(?:\/[\w-]+)*\/?$/)
}

console.log('Robot_H5 环境选择、分支锁与配置契约校验通过')
