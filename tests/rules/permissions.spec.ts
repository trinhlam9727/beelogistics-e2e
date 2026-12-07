import { expect, test } from '@fixtures';
import type { Role } from '@fixtures';
import { loadPermissionsSync } from '../../runner/rules/permissions-sync';

/**
 * Spec động kiểm tra ma trận phân quyền RBAC (GĐ4.4).
 * Nguồn: rules/permissions.xlsx
 */
const bundle = loadPermissionsSync();

test.describe('RBAC Permissions Matrix (GĐ4.4)', { tag: ['@rules', '@permissions', '@regression'] }, () => {
  for (const r of bundle.permissions) {
    test(`${r.id} [${r.role}] ${r.screen} → ${r.actionLabel} (Allowed: ${r.allowed ? 'Yes' : 'No'})`, async ({ as }) => {
      test.skip(!r.auto, `${r.id}: Auto = No`);

      if (r.bugId) {
        test.info().annotations.push({ type: 'BugID', description: r.bugId });
        test.fail(true, `Bug đã ghi nhận (${r.bugId}): ${r.note}`);
      }

      const page = await as(r.role as Role);
      await page.goto(r.url);
      await page.waitForLoadState('networkidle').catch(() => {});

      if (!r.allowed) {
        // Should be forbidden (403, redirect to dashboard/login, or button disabled/hidden)
        const url = page.url();
        const isForbidden = /403|unauthorized|forbidden|dashboard/i.test(url) || !(await page.getByRole('button', { name: new RegExp(r.actionLabel, 'i') }).isVisible().catch(() => false));
        expect(isForbidden, `Vai trò ${r.role} không được phép thực hiện ${r.actionLabel} trên ${r.screen}`).toBe(true);
      } else {
        const hasAccess = !page.url().includes('403') && !page.url().includes('/login');
        expect(hasAccess, `Vai trò ${r.role} phải truy cập được ${r.screen}`).toBe(true);
      }
    });
  }
});
