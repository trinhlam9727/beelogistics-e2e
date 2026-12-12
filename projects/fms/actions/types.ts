import type { Page } from '@playwright/test';
import type { Role } from '@fixtures';
import type { ScenarioChargeRow, ScenarioPartyRow, ScenarioRow } from '../runner/scenario/load';

export interface ActionContext {
  tag: string;
  dates: { crd: string; etd: string; eta: string; transitDays: number };
  scenario: ScenarioRow;
  charges: ScenarioChargeRow[];
  parties: ScenarioPartyRow[];
  docs: Record<string, string>;
  note: (key: string, value: string) => void;
  as?: (role: Role) => Promise<Page>;
}

export type ActionHandler = (page: Page, ctx: ActionContext) => Promise<void>;

export interface FlowStepDef {
  action: string;
  role: Role;
  title: string;
}

export type FlowMap = Record<string, FlowStepDef[]>;
