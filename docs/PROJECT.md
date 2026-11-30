# Tổng quan dự án

Cloud study platform là ứng dụng học trực tuyến bằng tiếng Việt. Mã nguồn dùng Next.js, React, TypeScript và Vinext.

Ứng dụng dùng PostgreSQL và S3 khi chạy trên AWS. Công cụ nhập dữ liệu hỗ trợ chuyển cơ sở dữ liệu SQLite sang PostgreSQL.

## Vai trò chính

- **Người học**: tham gia khóa học, học bài, làm quiz, ghi chú, đặt lịch và trò chuyện trong khóa học.
- **Người tạo khóa học**: soạn bài và quiz, đặt giá, gửi duyệt, xem phản hồi và theo dõi khóa của mình.
- **Mentor**: mở hồ sơ, đặt khung giờ, nhận yêu cầu và đánh giá buổi tư vấn.
- **Quản trị**: duyệt tài khoản và khóa học, cấp quyền, quản lý danh mục, ví và nhật ký vận hành.
- **Chủ nền tảng**: xem trước, khôi phục backup, quản lý secret và thực hiện tác vụ vận hành.

## Tính năng

### Học tập

Thư viện công khai hỗ trợ tìm kiếm, lọc, phân trang và xem khóa học. Người học có thể tham gia khóa miễn phí hoặc mua khóa bằng ví VND mô phỏng.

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

Chuẩn bị PostgreSQL 16 có pgvector và TLS, một bucket S3 riêng và thông tin truy cập trong môi trường chạy container. Chép `.env.production.example` thành `.env.production` và điền cấu hình. Đặt `APP_ORIGIN=http://localhost:3000` để mở ứng dụng trên máy hiện tại. Nếu PostgreSQL dùng CA khác, gắn tệp CA vào container và đặt `DATABASE_CA_FILE` tương ứng.

```bash
docker compose -f docker-compose.prod.yml build app
docker compose -f docker-compose.prod.yml run --rm --no-deps app node scripts/migrate-postgres.mjs
docker compose -f docker-compose.prod.yml run --rm --no-deps \
  -e OWNER_EMAIL -e OWNER_NAME -e OWNER_PASSWORD app node scripts/provision-owner.mjs
docker compose -f docker-compose.prod.yml up -d app
```

Cấp ba biến `OWNER_*` từ môi trường shell khi khởi tạo chủ nền tảng. Mở [localhost:3000](http://localhost:3000) để đăng nhập. Xem [triển khai AWS](AWS-DEPLOYMENT.md) để cấu hình tác vụ nền và các dịch vụ tích hợp.
