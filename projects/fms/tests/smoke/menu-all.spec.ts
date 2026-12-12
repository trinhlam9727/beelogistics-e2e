import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Role } from '@fixtures';
import { SideMenu } from '@qa/core/pages/components/SideMenu';

interface KnownMenuIssue {
  label: string;
  pathPattern: string;
  reason: string;
  mode: 'skip' | 'fail';
}

const knownCfg = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'config/menu-known-issues.json'), 'utf8'),
) as { knownIssues: KnownMenuIssue[] };

/**
 * Smoke mọi màn hình (P1 + P3):
 * - GĐ1 mặc định quét bằng `test1` (full quyền); GĐ4 truyền `MENU_ROLE=sales|ops|pricing|manager` để quét từng role.
 * - Truyền `MENU_BASELINE=1` ở lần quét đầu để ghi toàn bộ màn 403/500/Coming soon ra `results/menu-baseline-<role>.json`
 *   và `results/menu-baseline-<role>.md` cho Trinh duyệt thành known-issue (không fail test khi đang ghi baseline).
 */
test('SMOKE-MENU-01 Tự dò toàn bộ menu và mở kiểm tra không lỗi 403/500/Coming soon', { tag: ['@smoke', '@menu'] }, async ({ as }) => {
  test.setTimeout(15 * 60_000);
  const role = (process.env.MENU_ROLE ?? 'test1') as Role;
  const baselineMode = process.env.MENU_BASELINE === '1';

  const page = await as(role);
  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle').catch(() => undefined);

  const items = await new SideMenu(page).discoverAll();
  expect(items.length, 'Phải dò được ít nhất 1 mục menu từ sidebar').toBeGreaterThan(0);
  test.info().annotations.push({ type: 'Role', description: role });
  test.info().annotations.push({ type: 'Menu count', description: String(items.length) });

  const serverErrors: { url: string; status: number }[] = [];
  page.on('response', (res) => {
    if (res.status() >= 500) serverErrors.push({ url: res.url(), status: res.status() });
  });

  const records: { group: string; label: string; path: string; status: 'ok' | 'known-skip' | 'known-fail' | 'issue'; problems: string[] }[] = [];
  const unexpectedFailures: string[] = [];

  for (const item of items) {
    const known = knownCfg.knownIssues.find(
      (k) => new RegExp(k.pathPattern, 'i').test(item.path) || item.label.toLowerCase() === k.label.toLowerCase(),
    );
    if (known?.mode === 'skip') {
      records.push({ ...item, status: 'known-skip', problems: [known.reason] });
      test.info().annotations.push({ type: 'Known skip', description: `${item.label} (${item.path}): ${known.reason}` });
      continue;
    }

    await test.step(`Mở [${item.group}] ${item.label} (${item.path})`, async () => {
      serverErrors.length = 0;
      await page.goto(item.path, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle').catch(() => undefined);

      const url = page.url();
      const bodyText = await page.locator('main, body').first().innerText().catch(() => '');
      const has403 = /403\s*ACCESS DENIED|You do not have permission/i.test(bodyText);
      const has404 = /404\s*Not Found|Không tìm thấy trang/i.test(bodyText);
      const hasComingSoon = /coming soon/i.test(bodyText);
      const isBlank = bodyText.trim().length < 5;
      const redirectedLogin = /\/login/i.test(url);

      const problems: string[] = [];
      if (redirectedLogin) problems.push('redirect về /login');
      if (has403) problems.push('403 Access Denied');
      if (has404) problems.push('404 Not Found');
      if (hasComingSoon) problems.push('Coming soon');
      if (isBlank) problems.push('trang trắng');
      if (serverErrors.length) problems.push(`HTTP 5xx (${serverErrors.map((e) => `${e.status} ${e.url}`).join(', ')})`);

      if (problems.length && known?.mode === 'fail') {
        records.push({ ...item, status: 'known-fail', problems: [...problems, known.reason] });
        test.info().annotations.push({ type: 'Known fail', description: `${item.path}: ${problems.join('; ')} (${known.reason})` });
        return;
      }
      if (problems.length) {
        records.push({ ...item, status: 'issue', problems });
        const msg = `${item.label} (${item.path}): ${problems.join('; ')}`;
        unexpectedFailures.push(msg);
        if (!baselineMode) expect.soft(problems, msg).toEqual([]);
      } else {
        records.push({ ...item, status: 'ok', problems: [] });
      }
    });
  }

  fs.mkdirSync(path.resolve(process.cwd(), 'results'), { recursive: true });
  const jsonOut = path.resolve(process.cwd(), `results/menu-baseline-${role}.json`);
  const mdOut = path.resolve(process.cwd(), `results/menu-baseline-${role}.md`);
  fs.writeFileSync(jsonOut, JSON.stringify({ role, generatedAt: new Date().toISOString(), total: items.length, records }, null, 2), 'utf8');

  const issueRows = records.filter((r) => r.status === 'issue' || r.status === 'known-fail' || r.status === 'known-skip');
  const mdLines = [
    `# Menu Baseline (${role}) — ${items.length} mục`,
    '',
    `- OK: ${records.filter((r) => r.status === 'ok').length}`,
    `- Known skip/fail: ${records.filter((r) => r.status === 'known-skip' || r.status === 'known-fail').length}`,
    `- Cần duyệt known-issue: ${records.filter((r) => r.status === 'issue').length}`,
    '',
    '| Nhóm | Nhãn | Đường dẫn | Trạng thái | Ghi chú / Lỗi |',
    '| --- | --- | --- | --- | --- |',
    ...issueRows.map((r) => `| ${r.group} | ${r.label} | \`${r.path}\` | ${r.status} | ${r.problems.join('; ')} |`),
  ];
  fs.writeFileSync(mdOut, mdLines.join('\n') + '\n', 'utf8');

  if (!baselineMode) {
    expect(unexpectedFailures, `Các màn hình lỗi ngoài danh sách known-issue:\n${unexpectedFailures.join('\n')}`).toEqual([]);
  }
});
