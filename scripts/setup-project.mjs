import { existsSync } from "node:fs";
import { lstat, mkdir, readFile, rename, rm, rmdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENVIRONMENTS = [
  ["development", "dev"],
  ["sit", "sit"],
  ["uat", "uat"],
  ["pre", "pre"],
  ["production", "prd"],
  ["vercel", "vercel"]
];
const VALUE_OPTIONS = new Set(["project-name", "title", "port", "local-backend", "npm-registry", "jhlc-registry", "config", "created-by"]);
const FLAG_OPTIONS = new Set(["yes", "help", "dry-run", "no-standards"]);
const INPUT_FIELDS = new Set(["projectName", "moduleName", "title", "devServerPort", "localBackendUrl", "localPublicUrl", "npmRegistry", "jhlcRegistry", "features", "environments"]);

const readJson = async file => JSON.parse(await readFile(file, "utf8"));
const json = value => `${JSON.stringify(value, null, 2)}\n`;

export function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") continue;
    if (!arg.startsWith("--")) throw new Error(`未知参数：${arg}`);
    const [key, inline] = arg.slice(2).split(/=(.*)/s, 2);
    if (FLAG_OPTIONS.has(key)) {
      if (inline !== undefined) throw new Error(`--${key} 不接受值`);
      options[key] = true;
    } else if (VALUE_OPTIONS.has(key)) {
      const value = inline ?? argv[++index];
      if (!value || value.startsWith("--")) throw new Error(`--${key} 缺少值`);
      options[key] = value;
    } else throw new Error(`未知参数：--${key}`);
  }
  return options;
}

function object(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label}必须是对象`);
  return value;
}

function required(value, label) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label}必须是非空字符串`);
  return value.trim();
}

function name(value, label) {
  const result = required(value, label);
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(result) || result === "." || result === "..") {
    throw new Error(`${label}只能包含小写字母、数字、点、下划线和连字符`);
  }
  return result;
}

function url(value, label, httpsOnly = false) {
  const result = required(value, label).replace(/\/+$/, "");
  let parsed;
  try { parsed = new URL(result); } catch { throw new Error(`${label}不是有效 URL`); }
  if (!["http:", "https:"].includes(parsed.protocol) || (httpsOnly && parsed.protocol !== "https:")) {
    throw new Error(`${label}必须使用${httpsOnly ? " HTTPS" : " HTTP/HTTPS"}`);
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error(`${label}不可包含凭证、query 或 hash`);
  return result;
}

function prefix(value, label) {
  const result = required(value, label).replace(/^\/+|\/+$/g, "");
  if (!result || !/^[a-zA-Z0-9_./-]+$/.test(result) || result.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error(`${label}必须是无 query、hash、空段或相对跳转的 API 路径`);
  }
  return result;
}

function portalOrigin(value, previousOrigin, nextOrigin, label, httpsOnly = false) {
  if (!value) return nextOrigin;
  const origin = url(value, label, httpsOnly);
  if (new URL(origin).origin !== origin) throw new Error(`${label}不可包含路径`);
  return origin === previousOrigin ? nextOrigin : origin;
}

const escapeHtml = value => value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

function disableGitTooling(pkg) {
  const next = structuredClone(pkg);
  delete next.scripts?.prepare;
  delete next.scripts?.cz;
  delete next["lint-staged"];
  if (next.config) {
    delete next.config.commitizen;
    delete next.config["cz-customizable"];
    if (!Object.keys(next.config).length) delete next.config;
  }
  // 保留依赖与 lockfile，使 --frozen-lockfile 和 ESLint/类型校验继续可用。
  // 生成项目不安装 Husky，既有 .husky 源文件保持原样，不解绑已有仓库 hooks。
  return next;
}

/** Read and validate every input before producing a complete, side-effect-free plan. */
export async function createSetupPlan(projectRoot, options = {}, suppliedInput) {
  const [manifest, sourceConfig, sourcePackage, environmentDocument] = await Promise.all([
    readJson(path.join(projectRoot, "template.manifest.json")),
    readJson(path.join(projectRoot, "project.config.json")),
    readJson(path.join(projectRoot, "package.json")),
    readJson(path.join(projectRoot, "build/environments.json"))
  ]);
  const input = object(suppliedInput ?? (options.config ? await readJson(path.resolve(process.cwd(), options.config)) : {}), "输入配置");
  for (const key of Object.keys(input)) if (!INPUT_FIELDS.has(key)) throw new Error(`未知配置字段：${key}`);
  const inputEnvironments = object(input.environments ?? {}, "environments");
  const directoryName = path.basename(projectRoot).toLowerCase();
  const inferredName = /^[a-z0-9][a-z0-9._-]*$/.test(directoryName) ? directoryName : manifest.defaults.projectName;
  const projectName = name(options["project-name"] ?? input.projectName ?? (sourceConfig.projectName === "robot-h5" ? inferredName : sourceConfig.projectName), "项目名称");
  const moduleName = name(input.moduleName ?? sourceConfig.moduleName, "模块名称");
  const title = required(options.title ?? input.title ?? sourceConfig.title, "应用标题");
  const port = Number(options.port ?? input.devServerPort ?? sourceConfig.devServerPort);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("开发端口必须是 1024 到 65535 之间的整数");
  const localBackendUrl = url(options["local-backend"] ?? input.localBackendUrl ?? inputEnvironments.dev?.webUrl ??
    sourceConfig.localBackendUrl ?? sourceConfig.environments?.dev?.webUrl, "本地 API 地址");
  const publicAddress = new URL(url(input.localPublicUrl ?? sourceConfig.localPublicUrl ?? `http://localhost:${port}`, "本地访问地址"));
  if (!input.localPublicUrl) publicAddress.port = String(port);
  const localPublicUrl = publicAddress.toString().replace(/\/+$/, "");
  const npmRegistry = url(options["npm-registry"] ?? input.npmRegistry ?? manifest.defaults.npmRegistry, "npm registry");
  const jhlcRegistry = url(options["jhlc-registry"] ?? input.jhlcRegistry ?? manifest.defaults.jhlcRegistry, "@jhlc registry");
  let features = input.features ?? sourceConfig.features ?? [];
  if (!Array.isArray(features) || features.some(feature => typeof feature !== "string" || !manifest.features.some(item => item.id === feature))) {
    throw new Error("features 必须是模板清单内的能力 ID 数组");
  }
  features = [...new Set(features)].filter(feature => !options["no-standards"] || feature !== "git-standards");
  for (const feature of manifest.features) if (feature.required && !features.includes(feature.id)) throw new Error(`缺少必选能力：${feature.id}`);
  if (!features.includes("git-standards") && existsSync(path.join(projectRoot, ".git"))) {
    throw new Error("--no-standards 只适用于尚未初始化 Git 的生成副本；不会修改已有仓库的 hooks");
  }
  const knownEnvironments = new Set(ENVIRONMENTS.map(([, key]) => key));
  for (const key of Object.keys(inputEnvironments)) if (!knownEnvironments.has(key)) throw new Error(`未知环境：${key}`);
  const environments = {};
  const nextEnvironment = structuredClone(environmentDocument);
  nextEnvironment.shared.VITE_GLOB_APP_TITLE = title;
  nextEnvironment.shared.VITE_GLOB_APP_ID = projectName;
  delete nextEnvironment.shared.VITE_APP_MODE;
  delete nextEnvironment.shared.VITE_USE_MOCK;
  for (const [environmentName, key] of ENVIRONMENTS) {
    if (!nextEnvironment.environments?.[environmentName]) throw new Error(`环境表缺少 ${environmentName}`);
    const override = object(inputEnvironments[key] ?? {}, `${key} 环境`);
    for (const property of Object.keys(override)) if (!["webUrl", "apiPrefix"].includes(property)) throw new Error(`${key} 环境未知字段：${property}`);
    const combined = { webUrl: localBackendUrl, apiPrefix: "api", ...sourceConfig.environments?.[key], ...override };
    const online = ["sit", "uat", "pre", "prd"].includes(key);
    const backend = key === "dev" ? localBackendUrl : url(combined.webUrl, `${key} API 地址`, online);
    const apiPrefix = prefix(combined.apiPrefix, `${key} API 前缀`);
    environments[key] = { webUrl: backend, apiPrefix };
    const values = nextEnvironment.environments[environmentName].values;
    delete values.VITE_APP_MODE;
    delete values.VITE_USE_MOCK;
    values.VITE_GLOB_API_URL_PREFIX = `/${apiPrefix}`;
    if (key === "dev") {
      values.VITE_PORT = String(port);
      values.VITE_PROXY = JSON.stringify([[`/${apiPrefix}`, `${localBackendUrl}/${apiPrefix}`], ["/upload", `${localBackendUrl}/upload`]]);
      values.VITE_GLOB_API_URL = "";
      values.VITE_GLOB_UPLOAD_URL = "";
      const oldPublicOrigin = new URL(url(sourceConfig.localPublicUrl ?? `http://localhost:${sourceConfig.devServerPort}`, "原本地访问地址")).origin;
      // 默认同源开发门户随新访问地址迁移；显式配置的独立门户保留。
      values.VITE_MBASE_ORIGIN = portalOrigin(values.VITE_MBASE_ORIGIN, oldPublicOrigin, new URL(localPublicUrl).origin, "开发门户 Origin");
    } else if (key === "vercel") {
      values.VITE_PUBLIC_PATH = "/";
      values.VITE_GLOB_API_URL = "";
      values.VITE_GLOB_UPLOAD_URL = "";
    } else {
      const segment = new Set(["app", "robot-h5"]).has(moduleName) ? projectName.replace(/^wl-app-/, "") : moduleName;
      const oldBackend = values.VITE_GLOB_API_URL || nextEnvironment.shared.VITE_GLOB_API_URL;
      const oldBackendOrigin = URL.canParse(oldBackend) ? new URL(oldBackend).origin : "";
      values.VITE_MBASE_ORIGIN = portalOrigin(values.VITE_MBASE_ORIGIN, oldBackendOrigin, new URL(backend).origin, `${key} 门户 Origin`, true);
      values.VITE_PUBLIC_PATH = `/mbase/${segment}/`;
      values.VITE_GLOB_API_URL = backend;
      values.VITE_GLOB_UPLOAD_URL = `${backend}/${apiPrefix}/upload`;
    }
  }
  const nextConfig = { ...sourceConfig, projectName, moduleName, title, devServerPort: port, localBackendUrl, localPublicUrl, features, environments };
  const nextPackage = features.includes("git-standards") ? structuredClone(sourcePackage) : disableGitTooling(sourcePackage);
  nextPackage.name = projectName;
  delete nextPackage.repository;
  const files = new Map([
    ["project.config.json", json(nextConfig)],
    ["package.json", json(nextPackage)],
    ["build/environments.json", json(nextEnvironment)],
    [".npmrc", ["# 由 Robot H5 模板初始化脚本生成", "auto-install-peers=true", "strict-peer-dependencies=false", `registry=${npmRegistry}/`, `@jhlc:registry=${jhlcRegistry}/`, "save-exact=true", ""].join("\n")]
  ]);
  const indexFile = path.join(projectRoot, "index.html");
  if (existsSync(indexFile)) files.set("index.html", (await readFile(indexFile, "utf8")).replace(/<div class="shell-brand">.*?<\/div>/, () => `<div class="shell-brand">${escapeHtml(title)}</div>`));
  const readmeFile = path.join(projectRoot, "README.md");
  if (existsSync(readmeFile)) files.set("README.md", (await readFile(readmeFile, "utf8")).replace(/^# .+$/m, `# ${projectName}`));
  files.set(".jhlc/project.json", json({
    schemaVersion: 1, template: { id: manifest.id, version: manifest.version }, platformVersion: null,
    createdAt: new Date().toISOString(), createdBy: required(options["created-by"] ?? "git-clone", "创建来源"),
    parameters: { projectName, title, devServerPort: port, localBackendUrl, features }
  }));
  return { root: projectRoot, projectName, title, port, features, localBackendUrl, npmRegistry, jhlcRegistry, files };
}

async function atomicWrite(file, content, mode = 0o644) {
  const temporary = `${file}.setup-${process.pid}-${Math.random().toString(36).slice(2)}.tmp`;
  try {
    await writeFile(temporary, content, { mode });
    await rename(temporary, file);
  } finally { await rm(temporary, { force: true }); }
}

/** Snapshot all destinations, then write sequentially; roll back originals on any error. */
export async function applySetupPlan(plan, write = atomicWrite) {
  const snapshots = new Map();
  for (const [relative] of plan.files) {
    const file = path.join(plan.root, relative);
    let parent = path.dirname(file);
    while (parent !== plan.root) {
      try {
        const stat = await lstat(parent);
        if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`目标目录必须为项目内普通目录：${path.relative(plan.root, parent)}`);
      } catch (error) { if (error.code !== "ENOENT") throw error; }
      parent = path.dirname(parent);
    }
    try {
      const stat = await lstat(file);
      if (!stat.isFile()) throw new Error(`目标必须是普通文件，拒绝覆盖目录或符号链接：${relative}`);
      snapshots.set(file, { content: await readFile(file), mode: stat.mode & 0o777 });
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      snapshots.set(file, null);
    }
  }
  const metadataDirectory = path.join(plan.root, ".jhlc");
  const directoryExisted = existsSync(metadataDirectory);
  const completed = [];
  try {
    await mkdir(metadataDirectory, { recursive: true });
    for (const [relative, content] of plan.files) {
      const file = path.join(plan.root, relative);
      completed.push(file);
      await write(file, content, snapshots.get(file)?.mode);
    }
  } catch (error) {
    const rollbackErrors = [];
    for (const file of completed.reverse()) {
      try {
        const original = snapshots.get(file);
        if (original) await atomicWrite(file, original.content, original.mode);
        else await rm(file, { force: true });
      } catch (rollbackError) { rollbackErrors.push(`${path.relative(plan.root, file)}: ${rollbackError.message}`); }
    }
    if (!directoryExisted) await rmdir(metadataDirectory).catch(rollbackError => { if (!["ENOTEMPTY", "ENOENT"].includes(rollbackError.code)) rollbackErrors.push(rollbackError.message); });
    if (rollbackErrors.length) throw new Error(`${error.message}；回滚未完成，请核查：${rollbackErrors.join("；")}`);
    throw new Error(`${error.message}；已回滚本次写入`);
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log("Robot H5 模板初始化\n用法：pnpm setup -- --yes --config ./project-input.json [--dry-run]\n参数：--project-name --title --port --local-backend --npm-registry --jhlc-registry --no-standards --config --created-by --yes --dry-run\n--no-standards 仅关闭生成项目的 Git 工具启用配置，保留 ESLint、依赖、锁文件和 hooks 源文件。");
    return;
  }
  let input = options.config ? await readJson(path.resolve(process.cwd(), options.config)) : {};
  if (process.stdin.isTTY && process.stdout.isTTY && !options.yes) {
    const initial = await createSetupPlan(root, options, input);
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      console.log("\nRobot H5 模板初始化，回车接受默认值。\n");
      const answer = async (label, fallback) => (await rl.question(`${label} [${fallback}]: `)).trim() || String(fallback);
      input = {
        ...input,
        projectName: await answer("项目名称", initial.projectName),
        title: await answer("应用标题", initial.title),
        devServerPort: await answer("开发端口", initial.port),
        localBackendUrl: await answer("本地 API 地址", initial.localBackendUrl),
        npmRegistry: await answer("npm registry", initial.npmRegistry),
        jhlcRegistry: await answer("@jhlc registry", initial.jhlcRegistry),
      };
      const enabled = initial.features.includes("git-standards");
      const gitTools = (await answer("启用 Git 工具（仅无 Git 的生成副本可关闭）Y/n", enabled ? "y" : "n")).toLowerCase();
      if (!["y", "yes", "n", "no"].includes(gitTools)) throw new Error("Git 工具选择必须为 y 或 n");
      input.features = ["y", "yes"].includes(gitTools)
        ? [...new Set([...initial.features, "git-standards"])]
        : initial.features.filter(feature => feature !== "git-standards");
    } finally { rl.close(); }
  }
  const plan = await createSetupPlan(root, options, input);
  console.log(`\n${options["dry-run"] ? "预览" : "初始化"}：${plan.projectName} / ${plan.title} / 端口 ${plan.port}`);
  console.log(`Git 工具：${plan.features.includes("git-standards") ? "启用" : "不安装（保留代码质量检查）"}`);
  console.log(`计划写入：${[...plan.files.keys()].join(", ")}`);
  if (options["dry-run"]) { console.log("预检通过，未修改任何文件。\n"); return; }
  await applySetupPlan(plan);
  console.log("初始化完成。下一步：pnpm install --frozen-lockfile && pnpm dev\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(`\n初始化失败：${error.message}\n`); process.exitCode = 1; });
}
