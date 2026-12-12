import readXlsxFile from 'read-excel-file/node';

export interface PermissionRuleRow {
  id: string;
  module: string;
  screen: string;
  url: string;
  actionLabel: string;
  role: string;
  allowed: boolean;
  ruleRef: string;
  bugId: string;
  note: string;
  auto: boolean;
}

export interface PermissionsBundle {
  file: string;
  permissions: PermissionRuleRow[];
}

const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const isYes = (v: unknown) => {
  const s = txt(v).toLowerCase();
  return s === 'yes' || s === 'y' || s === 'true';
};

function indexMap(headers: unknown[]) {
  const m = new Map<string, number>();
  headers.forEach((h, i) => {
    const key = txt(h).toLowerCase();
    if (key) m.set(key, i);
  });
  return (name: string) => m.get(name.toLowerCase()) ?? -1;
}

export async function loadPermissions(file = 'rules/permissions.xlsx'): Promise<PermissionsBundle> {
  const sheets = (await readXlsxFile(file)) as { sheet: string; data: unknown[][] }[];
  const byName = new Map(sheets.map((s) => [s.sheet.trim().toLowerCase(), s.data]));
  const data = byName.get('permissionsmatrix') ?? [];

  const permissions: PermissionRuleRow[] = [];
  if (data.length > 1) {
    const col = indexMap(data[0]);
    for (let r = 1; r < data.length; r++) {
      const row = data[r];
      const id = txt(row[col('ID')]);
      if (!id) continue;
      permissions.push({
        id,
        module: txt(row[col('Module')]),
        screen: txt(row[col('Screen')]),
        url: txt(row[col('Url')]),
        actionLabel: txt(row[col('ActionLabel')]),
        role: txt(row[col('Role')]),
        allowed: isYes(row[col('Allowed')]),
        ruleRef: txt(row[col('RuleRef')]),
        bugId: txt(row[col('BugID')]),
        note: txt(row[col('Note')]),
        auto: isYes(row[col('Auto')]),
      });
    }
  }

  return { file, permissions };
}
