import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyAppProfile, resolveAppProfile } from '../build/app-profiles.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const environmentFile = resolve(root, 'build', 'environments.json')
const environmentDocument = JSON.parse(readFileSync(environmentFile, 'utf8'))

export const ENVIRONMENTS = Object.freeze(environmentDocument.environments)
export const ENVIRONMENT_NAMES = Object.freeze(Object.keys(ENVIRONMENTS))

const SHARED_VALUES = Object.freeze(environmentDocument.shared || {})

function readBoolean(value, key) {
  if (value === true || value === 'true') return true
  if (value === false || value === 'false') return false
  throw new Error(`${key} 必须为 true 或 false`)
}

function readProxy(value = []) {
  let proxy
  try { proxy = typeof value === 'string' ? JSON.parse(value) : value }
  catch { throw new Error('VITE_PROXY 必须是有效的 JSON 数组') }
  if (!Array.isArray(proxy) || !proxy.every(entry => Array.isArray(entry) && entry.length === 2 &&
    typeof entry[0] === 'string' && entry[0].startsWith('/') &&
    typeof entry[1] === 'string' && /^https?:\/\//.test(entry[1]))) {
    throw new Error('VITE_PROXY 每项必须为 [路径前缀, HTTP/HTTPS 地址]')
  }
  return proxy
}

/** @returns {ViteEnv} */
export function parseViteEnvironmentValues(values) {
  const port = Number(values.VITE_PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('VITE_PORT 必须是 1 到 65535 的整数')
  }

  return {
    ...values,
    VITE_PORT: port,
    VITE_HASH_ROUTE: readBoolean(values.VITE_HASH_ROUTE, 'VITE_HASH_ROUTE'),
    VITE_USE_MOCK: readBoolean(values.VITE_USE_MOCK, 'VITE_USE_MOCK'),
    VITE_DISABLE_DEVTOOLS: readBoolean(values.VITE_DISABLE_DEVTOOLS ?? false, 'VITE_DISABLE_DEVTOOLS'),
    VITE_PROXY: readProxy(values.VITE_PROXY),
  }
}

/**
 * 返回某环境的全部 VITE_* 配置（共享默认值 + 环境差异覆盖），
 * @param {string} name 环境名（development/sit/uat/pre/production/vercel）
 */
export function getViteEnvironmentValues(name, profile = resolveAppProfile(name)) {
  const environment = ENVIRONMENTS[name]
  if (!environment) {
    throw new Error(`未注册的环境：${name || '空值'}`)
  }
  return parseViteEnvironmentValues(applyAppProfile({ ...SHARED_VALUES, ...environment.values }, profile))
}

function readGitValue(args, cwd = root) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

export function normalizeBranchName(value) {
  return String(value || '')
    .trim()
    .replace(/^refs\/heads\//, '')
    .replace(/^refs\/remotes\//, '')
    .replace(/^(origin|gitee)\//, '')
}

export function detectBranchName(env = process.env, cwd = root) {
  const ciBranch = [
    env.CI_COMMIT_REF_NAME,
    env.CI_COMMIT_BRANCH,
    env.BRANCH_NAME,
    env.GITHUB_HEAD_REF,
    env.GITHUB_REF_NAME,
    env.BUILD_SOURCEBRANCHNAME,
    env.GIT_LOCAL_BRANCH,
    env.GIT_BRANCH,
  ].find(value => String(value || '').trim())

  return normalizeBranchName(
    ciBranch || readGitValue(['rev-parse', '--abbrev-ref', 'HEAD'], cwd)
  )
}

export function getEnvironment(value) {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
  const entry = Object.entries(ENVIRONMENTS).find(
    ([name, config]) =>
      name === normalized || config.aliases.includes(normalized)
  )
  if (!entry) {
    throw new Error(
      `不支持的构建环境：${value || '空值'}，可选 dev / sit / uat / pre / prd / vercel`
    )
  }
  return { name: entry[0], ...entry[1] }
}

export function getEnvironmentFromMode(mode) {
  const entry = Object.entries(ENVIRONMENTS).find(
    ([, config]) => config.mode === mode
  )
  return entry ? { name: entry[0], ...entry[1] } : null
}

export function getEnvironmentFromBranch(value) {
  const branch = normalizeBranchName(value)
  const entry = Object.entries(ENVIRONMENTS).find(([, config]) =>
    config.branches.includes(branch)
  )
  return entry ? { name: entry[0], ...entry[1] } : null
}

export function resolveBuildEnvironment({
  explicitEnvironment,
  branch,
  allowDemo = false,
}) {
  const branchName = normalizeBranchName(branch)
  const branchEnvironment = getEnvironmentFromBranch(branchName)
  const explicitConfig = explicitEnvironment
    ? getEnvironment(explicitEnvironment)
    : null

  // Vercel 是模板演示站专用构建，不属于企业标准发布分支。
  if (explicitConfig?.name === 'vercel') {
    if (!allowDemo) {
      throw new Error('DEMO 环境只能通过 pnpm build:vercel 专用入口构建')
    }
    return explicitConfig
  }

  if (!branchEnvironment) {
    throw new Error(
      `无法从分支 ${branchName || '未知'} 自动识别 H5 环境；请使用 dev / sit / uat / pre / main 标准发布分支`
    )
  }

  // 标准 H5 环境只由分支决定；显式参数和 CI 变量只能做一致性断言。
  if (explicitConfig && branchEnvironment.name !== explicitConfig.name) {
    throw new Error(
      `H5 环境与分支冲突：当前 ${branchName} 分支固定对应 ${branchEnvironment.label}，流水线却声明 ${explicitConfig.label}`
    )
  }

  return branchEnvironment
}

export function readGitCommit(env = process.env, cwd = root) {
  return (
    [env.CI_COMMIT_SHA, env.GIT_COMMIT].map(value => value?.trim()).find(Boolean) ||
    readGitValue(['rev-parse', 'HEAD'], cwd)
  )
}

export function isGitDirty(cwd = root) {
  return Boolean(readGitValue(['status', '--porcelain'], cwd))
}
