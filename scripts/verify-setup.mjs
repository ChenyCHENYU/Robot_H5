import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applySetupPlan, createSetupPlan, parseArgs } from './setup-project.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workspace = await mkdtemp(path.join(tmpdir(), 'robot-h5-setup-'));
const ignored = new Set(['.git', 'node_modules', 'dist', 'test-results', 'playwright-report', '.jhlc']);
const protectedFiles = ['pnpm-lock.yaml', 'eslint.config.ts', '.husky/pre-commit', '.husky/commit-msg'];
const digest = async file => createHash('sha256').update(await readFile(file)).digest('hex');
const run = (cwd, script, args = [], env = {}) => {
    const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', env: { ...process.env, CI: '1', ...env } });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    return result.stdout;
};
async function fixture(name) {
    const directory = path.join(workspace, name);
    await cp(root, directory, { recursive: true, filter: source => !ignored.has(path.relative(root, source).split(path.sep)[0]) });
    await symlink(path.join(root, 'node_modules'), path.join(directory, 'node_modules'), 'dir');
    return directory;
}
async function snapshot(directory) {
    const files = ['project.config.json', 'src/brand.config.json', 'package.json', 'build/environments.json', 'index.html', 'README.md', '.npmrc', ...protectedFiles];
    return Promise.all(files.map(async file => [file, await digest(path.join(directory, file))]));
}
try {
    assert.throws(() => parseArgs(['--porject-name', 'oops']), /未知参数/);
    assert.throws(() => parseArgs(['--title']), /缺少值/);
    assert.throws(() => parseArgs(['--dry-run=false']), /不接受值/);
    const invalid = await fixture('invalid');
    const changedPort = await createSetupPlan(invalid, { port: '9123' });
    assert.equal(JSON.parse(changedPort.files.get('build/environments.json')).environments.development.values.VITE_MBASE_ORIGIN, 'http://localhost:9123');
    const independent = await fixture('independent-portal');
    const independentEnvironment = JSON.parse(await readFile(path.join(independent, 'build/environments.json'), 'utf8'));
    independentEnvironment.environments.development.values.VITE_MBASE_ORIGIN = 'https://portal.example.test';
    independentEnvironment.environments.production.values.VITE_MBASE_ORIGIN = 'https://portal.example.test';
    await writeFile(path.join(independent, 'build/environments.json'), JSON.stringify(independentEnvironment));
    const overrides = { environments: {
        dev: { webUrl: 'http://localhost:12001', apiPrefix: 'custom-api' },
        prd: { webUrl: 'https://api.example.test' },
    } };
    const independentPlan = await createSetupPlan(independent, { port: '9123' }, overrides);
    const plannedEnvironments = JSON.parse(independentPlan.files.get('build/environments.json')).environments;
    const plannedConfig = JSON.parse(independentPlan.files.get('project.config.json'));
    assert.equal(plannedEnvironments.development.values.VITE_MBASE_ORIGIN, 'https://portal.example.test');
    assert.equal(plannedEnvironments.production.values.VITE_MBASE_ORIGIN, 'https://portal.example.test');
    assert.equal(plannedEnvironments.production.values.VITE_GLOB_API_URL, 'https://api.example.test');
    assert.equal(plannedConfig.localBackendUrl, 'http://localhost:12001');
    assert.equal(plannedConfig.environments.dev.webUrl, plannedConfig.localBackendUrl);
    assert.deepEqual(JSON.parse(plannedEnvironments.development.values.VITE_PROXY)[0], ['/custom-api', 'http://localhost:12001/custom-api']);
    const tiedPlan = await createSetupPlan(invalid, {}, overrides);
    assert.equal(JSON.parse(tiedPlan.files.get('build/environments.json')).environments.production.values.VITE_MBASE_ORIGIN, 'https://api.example.test');
    const cliPlan = await createSetupPlan(invalid, { 'local-backend': 'http://localhost:13001' }, overrides);
    assert.equal(JSON.parse(cliPlan.files.get('project.config.json')).environments.dev.webUrl, 'http://localhost:13001');
    const original = await snapshot(invalid);
    for (const input of [
        { environments: { pre: { webUrl: 'not-a-url' } } },
        { environments: { dev: { webUrl: 'ftp://example.test' } } },
        { environments: { sit: { apiPrefix: '../escape' } } },
        { environments: { typo: {} } },
        { moduleName: '../../escape' },
        { features: ['typo'] },
        { devServerPort: 80 },
        { title: '' }
    ]) {
        await assert.rejects(createSetupPlan(invalid, {}, input));
        assert.deepEqual(await snapshot(invalid), original, '预检失败不得产生部分写入');
    }
    const dryOutput = run(invalid, 'scripts/setup-project.mjs', ['--yes', '--dry-run', '--title', 'Dry run']);
    assert.match(dryOutput, /未修改任何文件/);
    assert.deepEqual(await snapshot(invalid), original, 'dry-run 不得写入文件');
    assert.ok(!(await readdir(invalid)).includes('.jhlc'));
    const plan = await createSetupPlan(invalid, { title: 'Rollback' });
    let writes = 0;
    await assert.rejects(applySetupPlan(plan, async (file, content) => {
        await writeFile(file, content);
        if (++writes === 2) throw new Error('simulated disk write failure');
    }), /已回滚/);
    assert.deepEqual(await snapshot(invalid), original, '中途写入失败须恢复原始字节');
    assert.ok(!(await readdir(invalid)).includes('.jhlc'));
    await symlink(workspace, path.join(invalid, '.jhlc'), 'dir');
    await assert.rejects(applySetupPlan(plan), /普通目录/);
    await rm(path.join(invalid, '.jhlc'));
    assert.deepEqual(await snapshot(invalid), original, '拒绝通过符号链接写到项目外');
    await writeFile(path.join(invalid, '.git'), 'gitdir: existing-worktree');
    await assert.rejects(createSetupPlan(invalid, { 'no-standards': true }), /已有仓库的 hooks/);
    await rm(path.join(invalid, '.git'));
    for (const enabled of [true, false]) {
        const directory = await fixture(enabled ? 'with-git-tools' : 'without-git-tools');
        const before = new Map(await Promise.all(protectedFiles.map(async file => [file, await digest(path.join(directory, file))])));
        const projectName = enabled ? 'generated-full' : 'generated-light';
        const environmentFile = path.join(directory, 'build/environments.json');
        const environments = JSON.parse(await readFile(environmentFile, 'utf8'));
        environments.environments.development.values.VITE_PUBLIC_PATH = '/generated-demo/';
        await writeFile(environmentFile, JSON.stringify(environments));
        const options = ['--yes', '--project-name', projectName, '--port', '9123', '--title', 'Safe <Mobile> & "App" $&'];
        if (!enabled) options.push('--no-standards');
        run(directory, 'scripts/setup-project.mjs', options);
        // 不让包管理器接触源码共享的 node_modules；真正验证冻结锁文件安装入口。
        await rm(path.join(directory, 'node_modules'));
        const install = spawnSync('pnpm', ['install', '--lockfile-only', '--frozen-lockfile', '--ignore-scripts', '--offline'], {
            cwd: directory, encoding: 'utf8', timeout: 60000, env: { ...process.env, CI: '1' },
        });
        assert.equal(install.status, 0, `${install.error?.message ?? ''}\n${install.stdout}${install.stderr}`);
        await symlink(path.join(root, 'node_modules'), path.join(directory, 'node_modules'), 'dir');
        const pkg = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8'));
        const config = JSON.parse(await readFile(path.join(directory, 'project.config.json'), 'utf8'));
        assert.equal(!!pkg.scripts.prepare, enabled);
        assert.equal(config.features.includes('git-standards'), enabled);
        for (const script of ['lint', 'lint:check', 'type-check']) assert.ok(pkg.scripts[script]);
        for (const file of protectedFiles) assert.equal(await digest(path.join(directory, file)), before.get(file), `${file} 必须原样保留`);
        assert.deepEqual(pkg.devDependencies, JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).devDependencies);
        const brand = JSON.parse(await readFile(path.join(directory, 'src/brand.config.json'), 'utf8'));
        assert.equal(brand.title, 'Safe <Mobile> & "App" $&');
        assert.match(await readFile(path.join(directory, 'index.html'), 'utf8'), /__ROBOT_BRAND_TITLE__/);
        run(directory, 'scripts/validate-template.mjs');
        const testSettings = JSON.parse(run(directory, '--input-type=module', ['-e',
            'import { appTestSettings, appTestUrl } from "./tests/support/settings.mjs"; console.log(JSON.stringify({ ...appTestSettings, appTestUrl }));',
        ], { E2E_PREVIEW: '0' }));
        assert.equal(testSettings.appTestUrl, 'http://127.0.0.1:9123/generated-demo/');
        assert.equal(testSettings.userStorageKey, `${projectName}:standalone:v2:CURRENT-USER`);
        assert.equal(testSettings.legacyStorageKeys, false);
        console.log(`生成项目 smoke 通过：${enabled ? '启用' : '关闭'} Git 工具，锁文件/ESLint/hooks 源文件不变`);
    }
    console.log('初始化预检、dry-run、写入回滚、HTML 转义与两种生成配置校验通过');
} finally { await rm(workspace, { recursive: true, force: true }); }
