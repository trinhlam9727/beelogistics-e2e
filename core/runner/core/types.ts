import type { Page } from '@playwright/test';
import type { Catalog } from './catalog';
import type { NetTracker } from './settle';
import type { Step } from './steps';

/** Một testcase đọc từ Excel (chưa mở rộng luồng, chưa kiểm tra). */
export interface TestCaseRaw {
  id: string;
  sheet: string;
  row: number;
  summary: string;
  priority: 'P1' | 'P2' | 'P3' | '';
  auto: 'Yes' | 'No' | '';
  bugKnown: boolean;
  lines: string[];
  precondition: string;
  inputData: string;
  expected: string;
  note: string;
}

export interface RunContext {
  page: Page;
  tc: TestCaseRaw;
  vars: Map<string, string>;
  catalog: Catalog;
  net: NetTracker;
  log: (msg: string) => void;
}

export interface KeywordHandler {
  id: string;
  action: string;
  components: string[];
  /** Có chạy được bước này không (ví dụ chỉ hỗ trợ một số điều kiện). Mặc định: có. */
  supports?: (step: Step) => boolean;
  run: (ctx: RunContext, step: Step) => Promise<void>;
}
