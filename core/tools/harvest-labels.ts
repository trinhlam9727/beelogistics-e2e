/**
 * Lấy nhãn thật từ giao diện và so với danh mục config/labels.json.
 *   npx tsx tools/harvest-labels.ts                 chạy, ghi config/labels.harvested.json và results/labels-diff.md
 *   npx tsx tools/harvest-labels.ts --merge         thêm các nhãn mới vào config/labels.json (không xóa gì)
 *   npx tsx tools/harvest-labels.ts --screen "<tên màn>"   chỉ một màn hình (lặp --screen để chọn nhiều màn)
 *   npx tsx tools/harvest-labels.ts --role sales     dùng phiên của vai khác (mặc định ops)
 * Ngoài bản .md còn ghi results/labels-diff.json (Workbench dùng để liệt kê testcase bị ảnh hưởng, U.8).
 *
 * Dùng phiên đã lưu (.auth/<môi trường>-<vai>.json). G-31: chưa có phiên, hoặc mở ứng dụng mà bị đưa về trang đăng nhập
 * (phiên hết hạn), thì tự đăng nhập vai đó MỘT lần theo project.json và lưu phiên; sai mật khẩu thì dừng, không thử lại
 * (tránh khóa tài khoản).
 * Chỉ đọc: mở màn hình, bấm tab, mở dropdown/popover rồi đóng, không lưu hay đổi dữ liệu.
 */
import { chromium } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { authFile, env } from '../env';
import { ensureEnglish } from '../runner/core/language';
import { inProject } from '../paths';
import { defaultRole, loadProject } from '../project';
import { loginRole } from '../pages/login';
import type { Browser, BrowserContext } from '@playwright/test';

interface El {
  name: string;
  component: string;
  scope?: string;
  note?: string;
}
interface ScreenOut {
  url: string;
  elements: El[];
  options: Record<string, string[]>;
}
interface HarvestScreen {
  name: string;
  url: string;
  kind: 'page' | 'search' | 'detail' | 'form';
  interactions?: string[];
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Đọc các phần tử có tên trong vùng nhìn thấy hiện tại. Gắn data-hv để thao tác tiếp bằng Playwright. */
async function extract(page: Page, kind: HarvestScreen['kind'], scope: string | undefined, nested: boolean) {
  return page.evaluate(
    ({ kind, scope, nested }) => {
      const vis = (e: Element) => !!((e as HTMLElement).offsetWidth || (e as HTMLElement).offsetHeight || e.getClientRects().length);
      const txt = (e: Element) => ((e as HTMLElement).innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
      const main = document.querySelector('main') || document.body;
      const out: { name: string; component: string; scope?: string; hv?: string }[] = [];
      let n = 0;
      const mark = (e: Element) => {
        const id = String(Date.now() % 100000) + '-' + n++;
        e.setAttribute('data-hv', id);
        return id;
      };

      // Nhãn đi kèm ô nhập hoặc dropdown (nhãn không nhất thiết gắn với ô bằng for)
      main.querySelectorAll('label').forEach((l) => {
        if (!vis(l)) return;
        const name = txt(l).replace(/\s*\*$/, '');
        if (!name) return;
        const forEl = l.htmlFor ? document.getElementById(l.htmlFor) : null;
        const root = l.closest('[data-slot="form-item"]') || l.parentElement || l;
        const ctrl = forEl || root.querySelector('input,textarea,select,[role="combobox"]');
        let component = 'label';
        if (ctrl) {
          const role = ctrl.getAttribute('role');
          if (role === 'combobox' || ctrl.tagName === 'SELECT') component = 'dropdown';
          else if (ctrl.tagName === 'TEXTAREA') component = 'textarea';
          else if ((ctrl as HTMLInputElement).type === 'checkbox') component = 'checkbox';
          else component = 'input text';
        }
        if (kind === 'detail') out.push({ name, component: 'trường', scope });
        else out.push({ name, component, scope, hv: ctrl && component === 'dropdown' ? mark(ctrl) : undefined });
      });

      // Nút có tên (bỏ số trang, nút chọn số dòng, nút icon không tên)
      main.querySelectorAll('button').forEach((b) => {
        if (!vis(b)) return;
        if (b.getAttribute('data-slot') === 'select-trigger') {
          if (/^\d+$/.test(txt(b))) out.push({ name: 'Per page', component: 'dropdown', scope, hv: mark(b) });
          return;
        }
        if (b.getAttribute('role') === 'tab' || b.getAttribute('role') === 'checkbox' || b.getAttribute('role') === 'combobox') return;
        const name = b.getAttribute('aria-label') || txt(b);
        if (!name || /\d/.test(name) || name === 'More pages') return;
        out.push({ name, component: 'nút', scope });
      });
      main.querySelectorAll('a[href]').forEach((a) => {
        if (vis(a) && txt(a)) out.push({ name: txt(a), component: 'link', scope });
      });
      // Tab và tab con
      document.querySelectorAll('[role="tab"]').forEach((t) => {
        if (!vis(t) || !txt(t)) return;
        const panel = t.closest('[role="tabpanel"]');
        const parentTab = panel && panel.getAttribute('aria-labelledby') ? txt(document.getElementById(panel.getAttribute('aria-labelledby')!) || panel) : undefined;
        out.push(panel ? { name: txt(t), component: 'tab con', scope: parentTab || scope } : { name: txt(t), component: 'tab' });
      });
      // Checkbox có tên
      main.querySelectorAll('[role="checkbox"]').forEach((c) => {
        const name = c.getAttribute('aria-label');
        if (vis(c) && name) out.push({ name, component: 'checkbox', scope });
      });
      // Cột của các bảng đang hiện: vùng là tiêu đề mục gần nhất, nếu không có thì là tab hiện tại
      const heads = [...main.querySelectorAll('h2,h3,h4')];
      main.querySelectorAll('table').forEach((t) => {
        if (!vis(t)) return;
        let zone: string | undefined;
        for (const h of heads) if (h.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) zone = txt(h);
        const z = zone && !(nested && zone === scope) ? zone : scope;
        t.querySelectorAll('thead th').forEach((th) => {
          const name = txt(th);
          if (name) out.push({ name, component: 'cột', scope: z || 'Result' });
        });
      });
      return out;
    },
    { kind, scope, nested },
  );
}

type Raw = Awaited<ReturnType<typeof extract>>[number];

/** Vùng chỉ quan trọng với cột, checkbox, tab con, mục menu, trường; nút, liên kết, ô nhập, dropdown lặp ở nhiều vùng thì gộp một. */
const SCOPED = new Set(['cột', 'checkbox', 'tab con', 'menu item', 'trường']);
const keyOf = (e: { component: string; name: string; scope?: string }) => (SCOPED.has(e.component) ? `${e.component}|${e.name}|${e.scope ?? ''}` : `${e.component}|${e.name}`);

function add(s: ScreenOut, items: Raw[]) {
  for (const it of items) {
    if (!s.elements.some((e) => keyOf(e) === keyOf(it))) s.elements.push({ name: it.name, component: it.component, ...(it.scope ? { scope: it.scope } : {}) });
  }
}

async function readOptions(page: Page, control: Locator): Promise<string[]> {
  await control.click();
  const opts = page.getByRole('option');
  await opts.first().waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
  const texts = (await opts.allInnerTexts()).map((x) => x.trim()).filter(Boolean);
  await page.keyboard.press('Escape');
  await sleep(150);
  return texts;
}

async function harvestScreen(page: Page, sc: HarvestScreen): Promise<ScreenOut> {
  const out: ScreenOut = { url: sc.url, elements: [], options: {} };
  await page.goto(sc.url);
  await ensureEnglish(page);
  await page.waitForLoadState('networkidle').catch(() => undefined);
  if (/\/login/.test(page.url())) throw new Error('Phiên đã lưu hết hạn (bị chuyển về trang đăng nhập). Chạy `npm run setup:auth` rồi thử lại.');

  if (sc.kind === 'detail') {
    const top = await page.getByRole('tab').allInnerTexts();
    for (const name of [...new Set(top.map((t) => t.trim()).filter(Boolean))]) {
      const tab = page.getByRole('tab', { name, exact: true }).first();
      await tab.click();
      await page.waitForLoadState('networkidle').catch(() => undefined);
      await sleep(300);
      add(out, await extract(page, 'detail', name, false));
      // tab con của tab này
      const subs = await page.getByRole('tabpanel').getByRole('tab').allInnerTexts();
      for (const sub of [...new Set(subs.map((t) => t.trim()).filter(Boolean))]) {
        await page.getByRole('tabpanel').getByRole('tab', { name: sub, exact: true }).first().click();
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await sleep(300);
        add(out, await extract(page, 'detail', sub, true));
      }
      const pp = page.locator('button[data-slot="select-trigger"]').filter({ hasText: /^\d+$/ }).first();
      if ((await pp.count()) && !out.options['Per page']) out.options['Per page'] = await readOptions(page, pp);
    }
    return out;
  }

  if (sc.interactions?.includes('searchFirst')) {
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await sleep(500);
  }
  const items = await extract(page, sc.kind, undefined, false);
  add(out, items);

  if (sc.interactions?.includes('dropdownOptions')) {
    for (const it of items.filter((i) => i.component === 'dropdown' && i.hv)) {
      if (out.options[it.name]) continue;
      out.options[it.name] = await readOptions(page, page.locator(`[data-hv="${it.hv}"]`));
    }
  }
  if (sc.interactions?.includes('showHide')) {
    const b = page.getByRole('button', { name: 'Show/Hide column', exact: true });
    if (await b.count()) {
      await b.click();
      await sleep(400);
      const names = await page.locator('[data-slot*="popover-content"]').getByRole('checkbox').evaluateAll((cs) =>
        cs.map((c) => c.getAttribute('aria-label') || (c.closest('label') as HTMLElement | null)?.innerText.trim() || (c.parentElement as HTMLElement).innerText.trim()),
      );
      for (const name of names.filter(Boolean)) out.elements.push({ name, component: 'checkbox', scope: 'Show/Hide column' });
      await page.keyboard.press('Escape');
      await sleep(200);
    }
  }
  if (sc.interactions?.includes('changeStatus')) {
    const cb = page.getByRole('table').locator('tbody tr').first().getByRole('checkbox', { name: 'Select row' });
    if (await cb.count()) {
      await cb.check();
      await page.getByRole('button', { name: 'Change Status', exact: true }).click();
      await sleep(400);
      const names = (await page.locator('[data-slot*="popover-content"]').getByRole('button').allInnerTexts()).map((x) => x.trim()).filter(Boolean);
      for (const name of names) out.elements.push({ name, component: 'menu item', scope: 'Change Status menu' });
      if (names.length) out.options['Change Status'] = names;
      await page.keyboard.press('Escape');
      await sleep(200);
      await cb.uncheck();
    }
  }
  return out;
}

const key = keyOf;

/** Câu báo khi tự đăng nhập không được (không chứa tên đăng nhập hay mật khẩu) */
function loginFailed(role: string, e: unknown): Error {
  const m = String(e instanceof Error ? e.message : e).split('\n')[0].slice(0, 160);
  return new Error(`Không đăng nhập được vai ${role} để thu nhãn (${m}). Kiểm tra tên đăng nhập và mật khẩu ở Kiểm tra máy → Tài khoản đăng nhập. Chưa thử lại để tránh khóa tài khoản.`);
}

/**
 * G-31: mở phiên cho vai. Có phiên lưu thì dùng; chưa có, hoặc mở ứng dụng bị đưa về trang đăng nhập (hết hạn),
 * thì đăng nhập một lần theo project.json và lưu phiên mới. Không thử lại lần hai.
 */
async function openSession(browser: Browser, role: string): Promise<BrowserContext> {
  const state = authFile(role);
  const make = async (withState: boolean) => {
    const c = await browser.newContext({ ...(withState ? { storageState: state } : {}), locale: 'en-US', baseURL: env.baseUrl });
    // tsx thêm hàm __name vào mã chạy trong trang; định nghĩa sẵn để page.evaluate không lỗi
    await c.addInitScript('window.__name = function (f) { return f; };');
    c.setDefaultTimeout(Number(process.env.HARVEST_LOGIN_TIMEOUT_MS) || 20_000);
    return c;
  };
  const loginPath = loadProject().login?.path;
  const doLogin = async (c: BrowserContext, why: string) => {
    console.log(`${why}: đăng nhập vai ${role} rồi lưu phiên…`);
    const p = await c.newPage();
    try { await loginRole(p, role); } catch (e) { throw loginFailed(role, e); } finally { await p.close(); }
    console.log(`Đã đăng nhập vai ${role} và lưu phiên.`);
  };
  if (!fs.existsSync(state)) {
    const c = await make(false);
    await doLogin(c, 'Chưa có phiên đăng nhập');
    return c;
  }
  const c = await make(true);
  if (loginPath) {
    // Phiên lưu có thể đã hết hạn: mở trang gốc, bị đưa về trang đăng nhập thì đăng nhập lại một lần
    const p = await c.newPage();
    try {
      await p.goto('/', { waitUntil: 'domcontentloaded' });
      await p.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined);
      if (new URL(p.url()).pathname.startsWith(loginPath)) { await p.close(); await doLogin(c, 'Phiên đăng nhập đã hết hạn'); return c; }
    } catch (e) {
      if (String(e).includes('Không đăng nhập được')) throw e;
      /* trang gốc lỗi: để từng màn tự báo */
    }
    await p.close().catch(() => undefined);
  }
  return c;
}

async function main() {
  const a = process.argv.slice(2);
  const only = a.flatMap((x, i) => (x === '--screen' && a[i + 1] ? [a[i + 1]] : []));
  const role = (a.includes('--role') ? a[a.indexOf('--role') + 1] : defaultRole()) as Parameters<typeof authFile>[0];
  const cfg = JSON.parse(fs.readFileSync(inProject('config/harvest.json'), 'utf8')) as { screens: HarvestScreen[] };
  const screens = cfg.screens.filter((s) => !only.length || only.includes(s.name));
  const unknown = only.filter((n) => !cfg.screens.some((s) => s.name === n));
  if (unknown.length) throw new Error(`Màn chưa có trong config/harvest.json (cần đường dẫn): ${unknown.join(', ')}`);
  const exe = process.env.WB_TEST_CHROMIUM || undefined;
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  const ctx = await openSession(browser, String(role));
  const page = await ctx.newPage();
  const result: Record<string, ScreenOut> = {};
  const failed: string[] = [];
  for (const sc of screens) {
    process.stdout.write(`Đang lấy nhãn: ${sc.name} ... `);
    // Một màn lỗi (đường dẫn sai, hết phiên, 403…) không làm hỏng các màn còn lại: ghi lý do rồi chạy tiếp
    try {
      result[sc.name] = await harvestScreen(page, sc);
      console.log(`${result[sc.name].elements.length} phần tử`);
    } catch (e) {
      failed.push(sc.name);
      console.log(`LỖI: ${String(e instanceof Error ? e.message : e).split('\n')[0].slice(0, 200)}`);
    }
  }
  await browser.close();
  if (failed.length === screens.length) throw new Error(`Không lấy được nhãn màn nào (${failed.join(', ')}). Kiểm tra tài khoản ở Kiểm tra máy và đường dẫn các màn.`);

  const harvested = { version: 1, language: 'en', source: `Sinh bởi tools/harvest-labels.ts ngày ${new Date().toISOString().slice(0, 10)} trên ${env.name.toUpperCase()}`, screens: result };
  fs.writeFileSync(inProject('config/labels.harvested.json'), JSON.stringify(harvested, null, 2) + '\n', 'utf8');

  // So với danh mục đã duyệt
  // Project mới chưa có danh mục: coi như rỗng, --merge sẽ tạo file (S.6.3 catalog sinh tự động)
  const EMPTY = { version: 1, language: 'vi', source: 'harvest-labels', screens: {} };
  const readCatalog = () => (fs.existsSync(inProject('config/labels.json')) ? JSON.parse(fs.readFileSync(inProject('config/labels.json'), 'utf8')) : structuredClone(EMPTY));
  const curated = readCatalog() as { screens: Record<string, { elements?: El[]; options?: Record<string, string[]> }> };
  const lines: string[] = [`# So sánh nhãn UI với danh mục (${new Date().toISOString().slice(0, 16).replace('T', ' ')})`, ''];
  let totalNew = 0;
  const mergeAdds: Record<string, El[]> = {};
  const diffJson: Record<string, { fresh: El[]; missing: El[]; matched: number }> = {};
  for (const [name, h] of Object.entries(result)) {
    const cur = curated.screens[name]?.elements ?? [];
    const curKeys = new Set(cur.map(key));
    const hKeys = new Set(h.elements.map(key));
    const fresh = h.elements.filter((e) => !curKeys.has(key(e)));
    const missing = cur.filter((e) => !hKeys.has(key(e)));
    const matched = h.elements.length - fresh.length;
    totalNew += fresh.length;
    mergeAdds[name] = fresh;
    diffJson[name] = { fresh, missing, matched };
    lines.push(`## ${name}`, '', `Khớp ${matched} · Mới trên UI (chưa có trong danh mục) ${fresh.length} · Có trong danh mục nhưng không thấy lần này ${missing.length}`, '');
    if (fresh.length) lines.push('**Mới trên UI**', '', ...fresh.map((e) => `- ${e.component}: ${e.name}${e.scope ? ` (vùng ${e.scope})` : ''}`), '');
    if (missing.length) lines.push('**Có trong danh mục nhưng không thấy** (có thể là nút icon không tên, popover chưa mở, hoặc nhãn đã đổi)', '', ...missing.map((e) => `- ${e.component}: ${e.name}${e.scope ? ` (vùng ${e.scope})` : ''}`), '');
    const curOpt = curated.screens[name]?.options ?? {};
    for (const [k, v] of Object.entries(h.options)) {
      const c = curOpt[k];
      if (!c) lines.push(`- Tùy chọn mới: ${k} = ${v.join('; ')}`);
      else if (c.join('|') !== v.join('|')) lines.push(`- Tùy chọn **khác**: ${k}: danh mục [${c.join('; ')}] ↔ UI [${v.join('; ')}]`);
    }
    lines.push('');
  }
  fs.mkdirSync(inProject('results'), { recursive: true });
  fs.writeFileSync(inProject('results/labels-diff.md'), lines.join('\n'), 'utf8');
  fs.writeFileSync(inProject('results/labels-diff.json'), JSON.stringify({ at: new Date().toISOString(), screens: diffJson }, null, 2) + '\n', 'utf8');
  console.log(`\nMới trên UI: ${totalNew} phần tử. Chi tiết: results/labels-diff.md; dữ liệu thô: config/labels.harvested.json`);

  if (a.includes('--merge')) {
    const file = inProject('config/labels.json');
    fs.mkdirSync(inProject('.runner'), { recursive: true });
    if (fs.existsSync(file)) fs.copyFileSync(file, inProject('.runner', 'labels.json.bak'));
    const doc = readCatalog() as { screens: Record<string, { elements?: (El & { note?: string })[]; options?: Record<string, string[]>; url?: string }> };
    let added = 0;
    for (const [name, fresh] of Object.entries(mergeAdds)) {
      const scr = (doc.screens[name] ??= { url: result[name].url, elements: [] });
      scr.elements ??= [];
      for (const e of fresh) {
        scr.elements.push({ ...e, note: `harvest ${new Date().toISOString().slice(0, 10)}` });
        added++;
      }
      scr.options ??= {};
      for (const [k, v] of Object.entries(result[name].options)) scr.options[k] ??= v;
    }
    fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\n', 'utf8');
    console.log(`Đã thêm ${added} phần tử vào ${file} (bản sao lưu: .runner/labels.json.bak). Không xóa phần tử nào.`);
  }
}

main().catch((e) => {
  console.error(String(e instanceof Error ? e.message : e));
  process.exit(1);
});
