/**
 * Lõi chạy được project chỉ có cấu hình (PR B, S.6): web trên máy (localApp), cấu hình Playwright mặc định,
 * file tùy chọn (flows.json) có thể chưa có, khai báo localApp sai thì báo bằng câu thường.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { resolveAppFile, startLocalApp } from './local-app';
import { playwrightConfigArgs } from '../playwright/config-path';
import { loadFlows } from '../runner/core/steps';
import { validateProject, type ProjectConfig } from '../project';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pf-'));

test('TC-CORE-S14 web trên máy: "/x" trả x.html hoặc x/index.html, chặn đi ra ngoài thư mục web, máy chủ trả trang', async () => {
  const dir = tmp();
  try {
    const app = path.join(dir, 'app');
    fs.mkdirSync(path.join(app, 'customers'), { recursive: true });
    fs.writeFileSync(path.join(app, 'index.html'), 'home');
    fs.writeFileSync(path.join(app, 'customers.html'), 'list');
    fs.writeFileSync(path.join(app, 'customers', 'new.html'), 'form');
    fs.writeFileSync(path.join(dir, 'bi-mat.txt'), 'không được trả');
    assert.equal(resolveAppFile(app, '/'), path.join(app, 'index.html'));
    assert.equal(resolveAppFile(app, '/customers?x=1'), path.join(app, 'customers.html'));
    assert.equal(resolveAppFile(app, '/customers/new'), path.join(app, 'customers', 'new.html'));
    assert.equal(resolveAppFile(app, '/../bi-mat.txt'), null);
    assert.equal(resolveAppFile(app, '/%2e%2e/bi-mat.txt'), null);
    assert.equal(resolveAppFile(app, '/khong-co'), null);
    const cfg = { name: 'p', title: 'P', localApp: { dir: 'app', port: 4399 }, roles: [{ id: 'u', label: 'U', userVar: 'U_USER', passVar: 'U_PASS', required: true }] };
    fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(cfg));
    const srv = await startLocalApp(dir, 0);
    try {
      const r = await fetch(srv.url + '/customers/new');
      assert.equal(r.status, 200);
      assert.equal(await r.text(), 'form');
      assert.match(r.headers.get('content-type') ?? '', /text\/html/);
      assert.equal((await fetch(srv.url + '/%2e%2e/bi-mat.txt')).status, 404);
    } finally { await srv.close(); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('TC-CORE-S15 project không có playwright.config.ts dùng cấu hình mặc định của lõi; có thì giữ của project', () => {
  const dir = tmp();
  try {
    const a = playwrightConfigArgs(dir);
    assert.equal(a[0], '--config');
    assert.ok(fs.existsSync(a[1]) && /default\.config\.(ts|js)$/.test(a[1]), a[1]);
    fs.writeFileSync(path.join(dir, 'playwright.config.ts'), 'export default {}');
    assert.deepEqual(playwrightConfigArgs(dir), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('TC-CORE-S16 project mới chưa có config/flows.json thì coi như không có luồng; localApp khai sai thì báo bằng câu thường', () => {
  const dir = tmp();
  const prev = process.env.QA_PROJECT_DIR;
  process.env.QA_PROJECT_DIR = dir;
  try {
    assert.deepEqual(loadFlows(), {});
    const base: ProjectConfig = { name: 'p', title: 'P', environments: { test: { baseUrl: 'http://127.0.0.1:4310' } }, roles: [{ id: 'u', label: 'U', userVar: 'U_USER', passVar: 'U_PASS', required: true }] };
    assert.deepEqual(validateProject({ ...base, localApp: { dir: 'app', port: 4310 } }).filter((e) => /localApp/.test(e)), []);
    const err = validateProject({ ...base, localApp: { dir: '', port: 80 } });
    assert.ok(err.some((e) => /localApp thiếu "dir"/.test(e)) && err.some((e) => /localApp\.port "80"/.test(e)), err.join(' | '));
  } finally {
    if (prev === undefined) delete process.env.QA_PROJECT_DIR; else process.env.QA_PROJECT_DIR = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
