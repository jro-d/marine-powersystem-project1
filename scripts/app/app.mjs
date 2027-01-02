// Builds and installs the two Windows apps. They have their own names, IDs, icons and saved data, so both can be open at once.
//   node scripts/app/app.mjs build preview     the files of this folder as they are now, committed or not
//   node scripts/app/app.mjs build stable      a clean copy of main on GitHub, nothing else
//   node scripts/app/app.mjs install preview   closes the open Preview, installs the new one and opens it
//   node scripts/app/app.mjs install stable    installs the stable app; stops if it is open
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const [, , what, which] = process.argv, here = resolve(import.meta.dirname, '../..');
const APPS = { stable: { name: 'Keel to Bridge', exe: 'keel-to-bridge.exe' }, preview: { name: 'Keel to Bridge Preview', exe: 'keel-to-bridge-preview.exe' } };
const app = APPS[which]; if (!app || !['build', 'install'].includes(what)) { console.error('Use: app.mjs build|install preview|stable'); process.exit(1); }
/** Outside the project: the app builder, the compiled parts and the finished installers. */
const HOME = join(homedir(), '.keel-to-bridge'), CLI = '2.13.1', installer = join(HOME, 'installers', `${app.name} setup.exe`);
const env = { ...process.env, NODE_OPTIONS: '' };
const run = (cmd, args, cwd, more = {}) => { const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...env, ...more } }); if (r.status !== 0) { console.error(`Failed: ${cmd} ${args.join(' ')}`); process.exit(r.status ?? 1); } };
const npm = (args, cwd) => run('cmd.exe', ['/d', '/s', '/c', 'npm', ...args], cwd);
const git = (...args) => execFileSync('git', args, { cwd: here, encoding: 'utf8', env }).trim();
const running = () => execFileSync('tasklist', ['/FI', `IMAGENAME eq ${app.exe}`, '/NH', '/FO', 'CSV'], { encoding: 'utf8' }).toLowerCase().includes(app.exe);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** The newest main from GitHub in a folder of its own, without any unfinished work. */
function cleanMain() {
  git('fetch', 'origin', 'main'); const commit = git('rev-parse', 'origin/main'), base = join(HOME, 'stable'), to = join(base, 'copy'), tar = join(base, 'main.tar');
  fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true });
  git('archive', '--format=tar', '-o', tar, commit); run(join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-xf', tar, '-C', to], base); fs.rmSync(tar);
  // The packages lie one folder up, so they are only fetched again when the list changes
  const lock = fs.readFileSync(join(to, 'package-lock.json'), 'utf8'), old = join(base, 'installed-lock.json');
  if (!fs.existsSync(old) || fs.readFileSync(old, 'utf8') !== lock) { for (const f of ['package.json', 'package-lock.json']) fs.copyFileSync(join(to, f), join(base, f)); npm(['ci', '--prefer-offline', '--no-audit', '--no-fund'], base); fs.writeFileSync(old, lock); }
  return { from: to, label: '', commit };
}

function build() {
  const tool = join(HOME, 'tools'), cli = join(tool, 'node_modules/@tauri-apps/cli/tauri.js');
  if (!fs.existsSync(cli)) { fs.mkdirSync(tool, { recursive: true }); npm(['install', '--prefix', tool, '--no-audit', '--no-fund', `@tauri-apps/cli@${CLI}`], tool); }
  const stable = which === 'stable', { from, label, commit } = stable ? cleanMain() : { from: here, commit: git('rev-parse', 'HEAD'), label: `${git('branch', '--show-current') || 'no branch'}, ${new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` };
  const target = join(HOME, 'target', which), bundles = join(target, 'release/bundle/nsis'), toml = join(from, 'src-tauri/Cargo.toml'), before = fs.readFileSync(toml);
  fs.rmSync(bundles, { recursive: true, force: true });
  // The Preview is made often: it skips the slow last step that makes the program a little smaller
  const quick = stable ? {} : { CARGO_PROFILE_RELEASE_LTO: 'false', CARGO_PROFILE_RELEASE_CODEGEN_UNITS: '16', KEEL_BUILD: label };
  const r = spawnSync(process.execPath, [cli, 'build', '--bundles', 'nsis', ...(stable ? [] : ['--config', join(from, 'src-tauri/preview.json')]), '--', '-j', '6'], { cwd: from, stdio: 'inherit', env: { ...env, CARGO_TARGET_DIR: target, ...quick } });
  if (!fs.readFileSync(toml).equals(before)) fs.writeFileSync(toml, before); // the app builder rewrites this file
  if (r.status !== 0) { console.error('The app was not built'); process.exit(r.status ?? 1); }
  const made = fs.readdirSync(bundles).filter((f) => f.endsWith('.exe')); if (made.length !== 1) throw new Error(`Expected one installer, found ${made.length}`);
  fs.mkdirSync(join(HOME, 'installers'), { recursive: true }); fs.copyFileSync(join(bundles, made[0]), installer);
  console.log(`Built ${app.name} from ${stable ? 'main' : 'this folder'} at ${commit.slice(0, 7)}${label && ` (${label})`}: ${installer}, ${(fs.statSync(installer).size / 1e6).toFixed(0)} MB`);
}

async function install() {
  if (!fs.existsSync(installer)) { console.error(`Build it first: ${installer} is missing`); process.exit(1); }
  if (running()) {
    if (which === 'stable') { console.error('Keel to Bridge is open. Close it first, then run this again.'); process.exit(2); }
    spawnSync('taskkill', ['/IM', app.exe]); for (let i = 0; i < 20 && running(); i++) await wait(250); // closed like with the X, so it remembers its window
    if (running()) { spawnSync('taskkill', ['/F', '/IM', app.exe]); await wait(500); }
  }
  run(installer, ['/S'], HOME); const exe = join(process.env.LOCALAPPDATA, app.name, app.exe);
  if (!fs.existsSync(exe)) { console.error(`Not installed: ${exe} is missing`); process.exit(1); }
  console.log(`Installed ${app.name}: ${exe}`);
  if (which === 'preview') { spawn(exe, [], { detached: true, stdio: 'ignore' }).unref(); await wait(4000); console.log(running() ? 'Keel to Bridge Preview is open' : 'Keel to Bridge Preview did not stay open'); if (!running()) process.exit(1); }
}
await (what === 'build' ? build() : install());
