/**
 * Máy chủ trang tĩnh cho project có web chạy trên máy (project.json → localApp), ví dụ project demo (S.6.1).
 *   qa app                     (trong thư mục project) bật web, giữ cửa sổ mở
 *   npx tsx core/tools/local-app.ts --project projects/demo
 * Đường dẫn "/x" trả x.html, hoặc x/index.html; "/" trả index.html. Chỉ mở trên 127.0.0.1.
 */
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { loadProject } from '../project';
import { projectRoot } from '../paths';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

/** File trả cho một đường dẫn; null nếu không có hoặc đi ra ngoài thư mục web */
export function resolveAppFile(root: string, urlPath: string): string | null {
  let p = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  if (p.endsWith('/')) p += 'index';
  const base = path.resolve(root);
  for (const cand of [p, `${p}.html`, path.join(p, 'index.html')]) {
    const abs = path.resolve(base, '.' + path.sep + cand);
    if (abs !== base && !abs.startsWith(base + path.sep)) return null;
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return abs;
  }
  return null;
}

export function localAppUrl(dir = projectRoot()): string | null {
  const a = loadProject(dir).localApp;
  return a ? `http://127.0.0.1:${a.port}` : null;
}

export function startLocalApp(dir = projectRoot(), port?: number): Promise<{ url: string; close: () => Promise<void> }> {
  const cfg = loadProject(dir).localApp;
  if (!cfg) return Promise.reject(new Error(`project.json của ${dir} không khai localApp`));
  const root = path.resolve(dir, cfg.dir);
  if (!fs.existsSync(root)) return Promise.reject(new Error(`Không có thư mục web ${root}`));
  const srv = http.createServer((q, s) => {
    const f = resolveAppFile(root, q.url ?? '/');
    if (!f) { s.statusCode = 404; s.setHeader('content-type', TYPES['.html']); s.end('<h1>Không tìm thấy trang</h1>'); return; }
    s.setHeader('content-type', TYPES[path.extname(f).toLowerCase()] ?? 'application/octet-stream');
    s.setHeader('cache-control', 'no-store');
    fs.createReadStream(f).pipe(s);
  });
  return new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(port ?? cfg.port, '127.0.0.1', () => {
      const p = (srv.address() as { port: number }).port;
      resolve({ url: `http://127.0.0.1:${p}`, close: () => new Promise<void>((r) => srv.close(() => r())) });
    });
  });
}

if (require.main === module) {
  const i = process.argv.indexOf('--project');
  const dir = i > 0 ? path.resolve(process.argv[i + 1]) : projectRoot();
  startLocalApp(dir).then(
    ({ url }) => console.log(`Web mẫu của ${loadProject(dir).title} đang chạy tại ${url} (đóng cửa sổ là tắt)`),
    (e: NodeJS.ErrnoException) => {
      console.error(e.code === 'EADDRINUSE' ? `Cổng đã có chương trình khác dùng (web mẫu có thể đang chạy rồi): ${e.message}` : String(e.message ?? e));
      process.exit(1);
    },
  );
}
