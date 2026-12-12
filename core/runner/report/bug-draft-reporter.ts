import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { env } from '../../env';
import { describeStep } from '../core/describe';
import { KIND_LABEL, kindFromMessage } from '../core/errors';
import { prepare } from '../core/prepare';
import { loadTestCases } from '../excel/load';
import { buildRegistry } from '../keywords';
import { projectRoot, inProject } from '../../paths';
import { loadProject } from '../../project';

/**
 * Soạn bug nháp cho các TC fail do "Nghi bug" (lỗi loại giao diện). QA xác nhận rồi mới gửi.
 * Ghi vào results/<thời điểm>-bug-nhap/: một file .md mỗi TC và _tong-hop.md liệt kê mọi TC fail kèm phân loại.
 * Không soạn cho: lỗi cần sửa TC, thiếu dữ liệu, hạ tầng, và TC Bug-known (dự kiến fail).
 */
const ANSI = /\u001b\[[0-9;]*m/g;
/** Mã nhóm trong ID testcase cũ → tên module (project.json bugModules) */
const MODULE = (): Record<string, string> => loadProject().bugModules ?? {};
const SEVERITY: Record<string, string> = { P1: 'High', P2: 'Medium', P3: 'Low' };

interface Failed {
  test: TestCase;
  result: TestResult;
}

export default class BugDraftReporter implements Reporter {
  private failed = new Map<string, Failed>();

  onTestEnd(test: TestCase, result: TestResult) {
    const id = /^(TC(?:-[A-Z0-9]+)+-\d+)/.exec(test.title)?.[1];
    if (!id) return;
    if (result.status === 'passed' || result.status === 'skipped') {
      this.failed.delete(id);
      return;
    }
    if (test.expectedStatus === 'failed') return; // Bug-known: dự kiến fail
    this.failed.set(id, { test, result });
  }

  async onEnd(_r: FullResult) {
    if (this.failed.size === 0) return;
    const tcs = loadTestCases();
    const reg = buildRegistry();
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    const when = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
    const dir = inProject('results', `${stamp}-bug-nhap`);
    const summary: string[] = [`# Tổng hợp TC fail (${when})`, '', '| TC | Loại lỗi | Bước lỗi | Thông báo | Bug nháp |', '|---|---|---|---|---|'];
    let drafts = 0;

    for (const [id, f] of [...this.failed.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      const msg = (f.result.error?.message ?? '').replace(ANSI, '');
      const kind = kindFromMessage(msg);
      const tc = tcs.find((t) => t.id === id);
      const steps = f.result.steps.filter((s) => s.category === 'test.step');
      const failIdx = steps.findIndex((s) => s.error);
      const prepared = tc ? prepare(tc, reg) : undefined;
      const failDesc = prepared && failIdx >= 0 && prepared.steps[failIdx] ? describeStep(prepared.steps[failIdx]) : steps[failIdx]?.title ?? '';
      // Dòng đầu của thông báo, bỏ tên lớp lỗi và nhãn loại lỗi
      const oneLine = msg.split('\n')[0].replace(/^RunnerError:\s*/, '').replace(/^\[[^\]]*\]\s*/, '').trim().slice(0, 160);
      let link = '—';

      if (kind === 'ui' && tc && prepared) {
        const fileName = `${id}.md`;
        const attach = (name: string) => f.result.attachments.find((a) => a.name === name)?.path;
        const shot = attach('screenshot');
        const trace = attach('trace');
        const rel = (p?: string) => (p ? path.relative(projectRoot(), p) : '(không có)');
        const repro = prepared.steps.slice(0, failIdx >= 0 ? failIdx + 1 : prepared.steps.length).map((s, i) => `${i + 1}. ${describeStep(s)}`);
        const md = [
          `# [${MODULE()[id.split('-')[1]] ?? id.split('-')[1]}] ${tc.summary} — ${oneLine.slice(0, 90)}`,
          '',
          `- **Mã TC:** ${id}`,
          `- **Mức độ gợi ý:** ${SEVERITY[tc.priority] ?? '(chọn)'} (theo ưu tiên ${tc.priority || '-'})`,
          `- **Môi trường:** ${env.name.toUpperCase()} ${env.baseUrl} · tài khoản Operation · giao diện ${env.uiLang.toUpperCase()}`,
          `- **Thời điểm:** ${when}`,
          `- **BugID:** (chưa có)`,
          '',
          '## Tiền điều kiện',
          tc.precondition ? tc.precondition : '(không ghi)',
          '',
          '## Các bước tái hiện',
          ...repro,
          '',
          '## Kết quả mong đợi',
          tc.expected || '(không ghi)',
          '',
          '## Kết quả thực tế',
          `Lỗi ở bước ${failIdx + 1}: ${failDesc}`,
          '',
          '```',
          msg.split('\n').slice(0, 12).join('\n'),
          '```',
          '',
          '## Bằng chứng',
          `- Ảnh chụp màn hình: ${rel(shot)}`,
          `- Trace: ${rel(trace)}${trace ? `  (mở bằng: npx playwright show-trace "${rel(trace)}")` : ''}`,
          '',
          '> Bản nháp tự sinh. QA xác nhận đây là lỗi của hệ thống (không phải TC cũ, dữ liệu hay thay đổi yêu cầu) rồi mới gửi.',
        ].join('\n');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, fileName), md, 'utf8');
        link = fileName;
        drafts++;
      }
      summary.push(`| ${id} | ${KIND_LABEL[kind]} | ${failIdx + 1}. ${failDesc.replace(/\|/g, '/')} | ${oneLine.replace(/\|/g, '/')} | ${link} |`);
    }

    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, '_tong-hop.md'), summary.join('\n') + '\n', 'utf8');
    console.log(`\nTC fail: ${this.failed.size}, bug nháp: ${drafts} → ${path.relative(projectRoot(), dir)}`);
  }
}
