import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { loadEnvFile } from './env-file';

test('TC-QG-ENV01 sửa file .env khi Workbench đang chạy: lần nạp sau dùng giá trị mới, biến đặt từ ngoài vẫn giữ, biến bị xóa khỏi file thì bỏ', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'envf-'));
  const f = path.join(dir, '.env.test');
  try {
    const env: NodeJS.ProcessEnv = { SECRET_FROM_CI: 'ci' };
    fs.writeFileSync(f, 'APP_USER=a\nAPP_PASS=wrong\nSECRET_FROM_CI=file\nOLD=x\n');
    loadEnvFile(f, env);
    assert.equal(env.APP_PASS, 'wrong');
    assert.equal(env.SECRET_FROM_CI, 'ci', 'biến đặt từ ngoài thắng file (như dotenv)');
    // Tiến trình con kế thừa env của Workbench rồi nạp lại file đã sửa
    const child = { ...env };
    fs.writeFileSync(f, 'APP_USER=a\nAPP_PASS=dung\nSECRET_FROM_CI=file2\n');
    loadEnvFile(f, child);
    assert.equal(child.APP_PASS, 'dung');
    assert.equal(child.SECRET_FROM_CI, 'ci');
    assert.equal(child.OLD, undefined, 'biến không còn trong file thì bỏ');
    // Không có file: chỉ bỏ các biến đã lấy từ file
    fs.rmSync(f);
    loadEnvFile(f, child);
    assert.equal(child.APP_PASS, undefined);
    assert.equal(child.SECRET_FROM_CI, 'ci');
    assert.equal(child.QA_ENV_FILE_KEYS, undefined);
    // Biến lấy từ file nhưng bị đặt lại bằng tay sau đó (test, `set X=…`): coi là đặt từ ngoài, file không ghi đè
    const e2: NodeJS.ProcessEnv = {};
    fs.writeFileSync(f, 'APP_USER=a\n');
    loadEnvFile(f, e2);
    e2.APP_USER = 'tay';
    fs.writeFileSync(f, 'OTHER=1\n');
    loadEnvFile(f, e2);
    assert.equal(e2.APP_USER, 'tay');
    assert.ok(!String(e2.QA_ENV_FILE_KEYS).includes('dung'), 'không ghi giá trị vào biến đánh dấu');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
