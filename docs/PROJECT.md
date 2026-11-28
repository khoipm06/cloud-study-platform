# Tổng quan dự án

Cloud study platform là ứng dụng học trực tuyến bằng tiếng Việt. Mã nguồn dùng Next.js, React, TypeScript và Vinext.

Phiên bản 1.7.1 có thể chạy với D1 và R2 trên Cloudflare khi phát triển portable, hoặc PostgreSQL và S3 trên AWS khi triển khai production.

## Vai trò chính

- **Người học**: ghi danh, học bài, làm quiz, ghi chú, đặt lịch và trò chuyện trong khóa học.
- **Người tạo khóa học**: soạn bài và quiz, đặt giá, gửi duyệt, xem phản hồi và theo dõi khóa của mình.
- **Mentor**: mở hồ sơ, đặt khung giờ, nhận yêu cầu và đánh giá buổi tư vấn.
- **Quản trị**: duyệt tài khoản và khóa học, cấp quyền, quản lý danh mục, ví và nhật ký vận hành.
- **Chủ nền tảng**: xem trước, khôi phục backup, quản lý secret và thực hiện tác vụ vận hành.

## Tính năng

### Học tập

Thư viện công khai hỗ trợ tìm kiếm, lọc, phân trang và xem khóa học. Người học ghi danh khóa miễn phí hoặc mua khóa bằng ví VND mô phỏng.

Nội dung gồm bài đọc, video HTTPS, PDF và hình ảnh. Tiến độ tính theo bài bắt buộc. Ghi chú được lưu riêng cho từng tài khoản.

### Quiz và Lab

Quiz có thể thuộc khóa học hoặc chủ đề. Hệ thống lưu lượt làm bài, đáp án, snapshot câu hỏi và kết quả chấm trên máy chủ.

Lab Python hỗ trợ ví dụ công khai, test ẩn, mã khởi đầu và lịch sử nộp bài. Lab cần kết nối Judge0 riêng; mã không được chạy trực tiếp trong Worker.

### Lịch và cộng đồng

Người học có thể tạo mục tiêu, phiên học theo múi giờ, nhắc trong ứng dụng và xuất lịch `.ics`. Hệ thống không tự đồng bộ lịch ngoài.

Trong khóa học, thành viên có thể đăng bài, bình luận, báo cáo và nhắn tin riêng với người cùng khóa. Tệp đính kèm PDF hoặc ảnh đi qua trạng thái cách ly và được duyệt thủ công hoặc scanner trước khi tải.

### Tài khoản và quyền

Tài khoản riêng dùng email và mật khẩu. Tài khoản mới mặc định là người học đang chờ duyệt. Quản trị xác minh tư cách thành viên bằng quy trình duyệt.

Phiên đăng nhập được lưu bằng token hash. Mật khẩu được băm bằng scrypt. Đổi mật khẩu, khôi phục hoặc khôi phục nền tảng sẽ kết thúc phiên cũ.

Quyền được kiểm tra ở máy chủ. Trình duyệt không được gửi vai trò quản trị hoặc danh tính nền tảng.

### Ví, duyệt khóa và chứng nhận

Ví VND mô phỏng cấp 500.000 ₫ lần đầu. Mua khóa chuyển số dư cho người tạo và mở quyền học trong cùng giao dịch.

Người tạo khóa gửi bản nháp để duyệt. Quản trị kiểm tra nội dung, rồi duyệt hoặc trả lại kèm lý do.

Chứng nhận được cấp khi hoàn thành bài bắt buộc và đạt ít nhất 70 điểm ở quiz. Chứng nhận mặc định riêng tư, có thể chia sẻ công khai và có thể bị thu hồi kèm lý do.

### Hỗ trợ học liệu

Trợ lý tra cứu lấy trích đoạn thuộc khóa học mà người dùng có quyền truy cập. Khi AI chưa được cấu hình hoặc không phản hồi, hệ thống vẫn có thể trả kết quả tra cứu trích đoạn.

Các nguồn được kiểm tra lại quyền khi mở lịch sử hội thoại.

### Vận hành

Hệ thống cung cấp health, readiness, backup, khôi phục, dọn học liệu và tác vụ nền. Backup portable dùng AES-256-GCM và gói `.mohoc`.

Web Push chỉ hoạt động khi người học đăng ký từng thiết bị. Cấu hình VAPID là bắt buộc khi bật thông báo đẩy.

## Cấu trúc mã nguồn

| Khu vực                                      | Vai trò                                           |
| -------------------------------------------- | ------------------------------------------------- |
| `app/page.tsx`                               | Điều hướng chính, dashboard và màn hình học tập   |
| `app/*-client.tsx`                           | Giao diện theo từng nhóm chức năng                |
| `app/api/[...path]/route.ts`                 | API và kiểm tra phân quyền                        |
| `lib/*-services.ts`                          | Logic nghiệp vụ                                   |
| `lib/operations.ts`                          | Backup, khôi phục và tác vụ vận hành              |
| `db/schema.ts`, `drizzle/`                   | Schema và migration cho portable database         |
| `db/postgres/`, `drizzle.postgres.config.ts` | Schema và migration PostgreSQL                    |
| `lib/aws/`                                   | Adapter PostgreSQL, S3 và dịch vụ AWS             |
| `public/`                                    | Manifest, service worker, font và tài nguyên tĩnh |
| `tests/`                                     | Kiểm thử API, migration và adapter                |
| `infra/`                                     | Cấu hình Terraform cho AWS                        |
| `docs/`                                      | Hướng dẫn thiết lập, vận hành và nghiệm thu       |

## Chạy trên máy cá nhân

Yêu cầu Node.js 22.13 trở lên. Phiên bản pnpm được ghi trong `package.json`.

```bash
pnpm install --frozen-lockfile
```

Tạo `.dev.vars` nếu cần email quản trị khởi tạo cho database portable:

```text
BOOTSTRAP_ADMIN_EMAIL=seedy@sites.test
```

Giá trị này chỉ dùng trong môi trường phát triển portable. Không commit `.dev.vars` hoặc secret.

Sau khi build, áp dụng các migration D1 theo thứ tự tên tệp:

```bash
pnpm build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_cultured_thunderbird.sql
```

Tiếp tục thay `--file` cho từng migration kế tiếp. Mỗi migration chỉ chạy một lần.

Chạy ứng dụng và kiểm tra dự án:

```bash
pnpm dev
pnpm test
pnpm typecheck
pnpm build
```

Với triển khai AWS, xem [AWS-DEPLOYMENT.md](AWS-DEPLOYMENT.md).
