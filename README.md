# Cloud study platform

Cloud study platform là nền tảng học trực tuyến bằng tiếng Việt. Người học có thể tìm khóa học, đọc bài, làm quiz, theo dõi tiến độ và trò chuyện với tài liệu. Giảng viên có thể tạo khóa học, bài học, quiz và Lab Python. Quản trị viên quản lý tài khoản, duyệt khóa học và theo dõi vận hành.

Phiên bản hiện tại: 1.7.1.

## Bạn có thể làm gì

- Tìm và ghi danh khóa học công khai.
- Học bài đọc, xem video, ghi chú và theo dõi tiến độ.
- Làm quiz, xem kết quả và ôn lại câu chưa vững.
- Tạo mục tiêu học tập, đặt lịch và nhận nhắc nhở.
- Thảo luận trong khóa học và nhắn tin với thành viên cùng khóa.
- Hỏi nội dung trong tài liệu học qua trợ lý tra cứu.
- Chạy bài Lab Python khi dịch vụ thực thi đã được cấu hình.
- Tạo khóa học, nhận phản hồi duyệt và xem báo cáo của khóa mình.
- Dùng ví VND mô phỏng để mua khóa học trong môi trường thử nghiệm.

## Chạy dự án

Yêu cầu Node.js 22.13 trở lên và pnpm.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Các lệnh kiểm tra:

```bash
pnpm test
pnpm typecheck
pnpm build
```

Hướng dẫn thiết lập database, biến môi trường và migration nằm trong [tài liệu dự án](docs/PROJECT.md).

## Tài liệu

- [Tổng quan kỹ thuật và cấu trúc mã nguồn](docs/PROJECT.md)
- [Hướng dẫn nghiệm thu](docs/ACCEPTANCE.md)
- [Cấu hình và vận hành](docs/OPERATIONS.md)
- [Triển khai AWS](docs/AWS-DEPLOYMENT.md)
- [Demo Lab Python và chatbot](docs/DEMO-CLOUD.md)
- [Phiên bản 1.6.1](docs/RELEASE-1.6.1.md), [1.6](docs/RELEASE-1.6.md), [1.5](docs/RELEASE-1.5.md)
