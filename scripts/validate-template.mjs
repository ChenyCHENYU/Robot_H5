import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function readJson(file) {
  return JSON.parse(await readFile(path.join(root, file), "utf8"));
}

async function main() {
  const [manifest, pkg, config, nvmrc] = await Promise.all([
    readJson("template.manifest.json"),
    readJson("package.json"),
    readJson("project.config.json"),
    readFile(path.join(root, ".nvmrc"), "utf8")
  ]);
  const errors = [];

  if (manifest.id !== "mobile.robot-h5" || manifest.category !== "mobile") {
    errors.push("模板 ID 或 category 不正确");
  }
  if (pkg.version !== manifest.version) {
    errors.push("package.json 与模板清单版本不一致");
  }
  if (pkg.dependencies?.["@robot-h5/core"] !== "^1.2.0") {
    errors.push("@robot-h5/core 必须使用已验证的 ^1.2.0");
  }
  if (pkg.engines?.node !== manifest.runtime?.node) {
    errors.push("Node 版本约束未与模板清单对齐");
  }
  if (pkg.packageManager !== manifest.runtime?.packageManager) {
    errors.push("pnpm 版本未与模板清单对齐");
  }
  if (nvmrc.trim() !== manifest.runtime?.recommendedNode) {
    errors.push(".nvmrc 未与模板清单对齐");
  }
  if (!existsSync(path.join(root, "scripts", "setup-project.mjs"))) {
    errors.push("缺少模板初始化脚本");
  }
  for (const requiredFile of [
    "build/environments.json",
    "scripts/build.mjs",
    "scripts/build-environment.mjs",
    "scripts/verify-build-environment.mjs",
    "scripts/verify-mobile-compat.mjs",
    "src/platform/mbase/index.ts",
    "src/platform/mbase/company-context.ts",
    "src/platform/mbase/navigation.ts",
    "public/vendor/uni.webview.1.5.8.js",
    "docs/mbase-integration.md",
    "docs/pda-compatibility.md"
  ]) {
    if (!existsSync(path.join(root, requiredFile))) {
      errors.push(`缺少模板基础能力文件: ${requiredFile}`);
    }
  }
  for (const deprecatedFile of [".env.test", ".env.integrated"]) {
    if (existsSync(path.join(root, deprecatedFile))) {
      errors.push(`仍存在已废弃环境文件: ${deprecatedFile}`);
    }
  }
  for (const feature of manifest.features ?? []) {
    if (feature.required && !config.features?.includes(feature.id)) {
      errors.push(`必选能力未写入 project.config.json: ${feature.id}`);
    }
    if (config.features?.includes(feature.id) && feature.package && !pkg.devDependencies?.[feature.package]) {
      errors.push(`能力 ${feature.id} 缺少依赖 ${feature.package}`);
    }
  }
  for (const script of ["lint", "lint:check", "type-check"]) {
    if (!pkg.scripts?.[script]) errors.push(`关闭可选 Git 工具后仍须保留 ${script} 校验命令`);
  }
  if (!existsSync(path.join(root, "pnpm-lock.yaml"))) errors.push("生成项目必须保留 pnpm-lock.yaml");
  if (pkg.scripts?.build !== "node scripts/build.mjs") {
    errors.push("兼容 build 命令必须使用纯 H5 统一构建入口");
  }
  if (pkg.scripts?.["build:h5"] !== "node scripts/build.mjs") {
    errors.push("标准 build:h5 命令必须使用纯 H5 统一构建入口");
  }
  for (const legacyScript of [
    "build:sit",
    "build:pre",
    "build:test",
    "build:uat",
    "build:prod",
    "build:integrated"
  ]) {
    if (!pkg.scripts?.[legacyScript]?.includes("scripts/build.mjs")) {
      errors.push(`旧流水线兼容命令未保留: ${legacyScript}`);
    }
  }

  try {
    const bridge = await import("@robot-h5/core/bridge");
    for (const api of [
      "invokeMbaseCapability",
      "postMbaseMessage",
      "waitForMbaseAppBridge",
      "getMbaseTransportStatus"
    ]) {
      if (typeof bridge[api] !== "function") {
        errors.push(`Core bridge 缺少运行时导出: ${api}`);
      }
    }
  } catch (error) {
    errors.push(`Core bridge 运行时导入失败: ${error.message}`);
  }

  if (errors.length) {
    console.error("模板契约校验失败：");
    errors.forEach((error) => console.error(`- ${error}`));
    process.exitCode = 1;
    return;
  }
  console.log(`模板契约校验通过：${manifest.id}@${manifest.version}`);
}

main().catch((error) => {
  console.error(`模板契约校验异常：${error.message}`);
  process.exitCode = 1;
});
