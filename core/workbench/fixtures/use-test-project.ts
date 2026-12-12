import * as path from 'node:path';
/**
 * Test lõi tạm chạy trên dữ liệu project FMS (S.6 sẽ chuyển sang project demo).
 * Phải là import đầu tiên của workbench.test.ts: chuyển thư mục chạy vào project trước khi các module lõi đọc cấu hình.
 * Đặt QA_TEST_PROJECT để chạy trên project khác.
 */
process.chdir(path.resolve(__dirname, '..', '..', '..', process.env.QA_TEST_PROJECT || 'projects/fms'));
