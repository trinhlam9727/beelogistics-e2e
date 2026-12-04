import type { KeywordHandler } from './types';
import type { Step } from './steps';

export class Registry {
  private map = new Map<string, KeywordHandler>();

  register(h: KeywordHandler): this {
    for (const c of h.components) this.map.set(`${h.action}|${c}`, h);
    return this;
  }

  find(action: string, component?: string): KeywordHandler | undefined {
    return component ? this.map.get(`${action}|${component}`) : undefined;
  }

  /** Bước có chạy được không (có keyword và keyword hỗ trợ cả dữ liệu của bước). */
  canRun(step: Step): boolean {
    const h = this.find(step.action, step.component);
    return !!h && (h.supports ? h.supports(step) : true);
  }
}
