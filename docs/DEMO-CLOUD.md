# Demo lab Python 3 và chatbot trên Cloud study platform

Website tiếp tục chạy trên hosting hiện có. Lab dùng máy riêng trong AWS Academy Learner Lab, còn chatbot gọi Workers AI từ máy chủ của website. Theo dõi tín dụng Learner Lab và giữ Workers ở gói Free để chạy demo với ngân sách 0 ₫.

## Lab Python 3 trên AWS Academy

1. Mở **Learner Lab → Start Lab**. Kiểm tra tín dụng còn lại, thời lượng phiên, quyền tạo EC2 và quy định của lớp về demo qua Internet. Dùng máy riêng cho Judge0 trong sandbox của lớp với cấu hình Linux x86_64 theo lựa chọn EC2 được cấp. Ubuntu 22.04 với 2 vCPU và 4 GiB RAM là cấu hình khởi đầu nếu lớp cho phép. Tính cả đĩa và địa chỉ IPv4 công khai, nếu dùng, trong tín dụng còn lại.
2. Giới hạn truy cập quản trị ở IP của bạn theo cách kết nối EC2 được lớp hỗ trợ. Để cổng Judge0 2358 đóng ở security group. Trên Ubuntu, thêm `systemd.unified_cgroup_hierarchy=0` vào giá trị `GRUB_CMDLINE_LINUX` hiện có trong `/etc/default/grub`, chạy `sudo update-grub`, rồi khởi động lại. Cài Docker Engine và plugin Docker Compose theo hướng dẫn chính thức. [Judge0 CE v1.13.1](https://github.com/judge0/judge0/releases/tag/v1.13.1) · [Docker Engine trên Ubuntu](https://docs.docker.com/engine/install/ubuntu/).
3. Chép `scripts/judge0-demo.sh` từ bộ mã nguồn lên EC2. Trong thư mục chứa script, chạy:

   ```bash
   sudo apt-get update
   sudo apt-get install -y curl unzip python3
   sudo bash judge0-demo.sh setup
   ```

   Script cài Judge0 CE v1.13.1, tạo secret trên EC2 và buộc API lắng nghe ở localhost. Phép thử kiểm tra xác thực, mạng của bài nộp và kết quả của hai test Python. Có thể chạy lại bằng `sudo bash judge0-demo.sh check`.

4. Sau khi phép thử qua và lớp cho phép đường HTTPS công khai có xác thực, cài `cloudflared` rồi chạy `bash judge0-demo.sh tunnel` trong phiên riêng. Quick Tunnel tạo URL HTTPS tạm thời và hoạt động khi tiến trình còn chạy. Lấy URL này cho `JUDGE0_URL`. Dùng giá trị `AUTHN_TOKEN` trong tệp root `/opt/cloud-study-judge0/judge0.conf` làm secret `JUDGE0_TOKEN` của hosting. [Cài cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) · [Quick Tunnels](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/).
5. Khi buổi demo kết thúc, dừng tunnel và EC2 theo quy trình của lớp. Kiểm tra tài nguyên và tín dụng trong Learner Lab. Lần mở Quick Tunnel mới có URL mới. Cập nhật `JUDGE0_URL` cho buổi demo tiếp theo.

## Chatbot trên Cloudflare Free

1. Tạo tài khoản Cloudflare và giữ gói Workers Free. Mở **Workers AI → Use REST API** trong dashboard để lấy Account ID và tạo API token bằng mẫu Workers AI cho đúng tài khoản. [Thiết lập REST API](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) · [Hạn mức gói Free](https://developers.cloudflare.com/workers-ai/platform/pricing/).
2. Đặt `CLOUDFLARE_ACCOUNT_ID` và secret `CLOUDFLARE_AI_TOKEN` trong môi trường production của website. Giữ token Judge0, token Workers AI và SSH private key trong công cụ quản lý secret hoặc máy quản trị. Chỉ chia sẻ Account ID và URL HTTPS khi cần bàn giao.

## Kích hoạt và nghiệm thu

1. Lưu các giá trị runtime trong phần cấu hình của hosting rồi triển khai lại phiên bản 1.7.1. Kiểm tra trạng thái ở **Quản trị → Vận hành**.
2. Tạo lab Python cho một khóa đã xuất bản với đề **Đọc hai số nguyên và in tổng**. Thêm công khai đầu vào `2 3`, đầu ra `5` và một test ẩn khác. Dùng tài khoản đã ghi danh nộp đoạn mã mẫu:

   ```python
   a, b = map(int, input().split())
   print(a + b)
   ```

   Chờ điểm và xác nhận test ẩn chỉ hiển thị trạng thái chấm. Nộp một bài sai và xác nhận điểm phản ánh kết quả từng test.

3. Trong **Hỏi học liệu**, hỏi một khái niệm có trong bài đọc. Kiểm tra câu trả lời hiển thị **Trợ lý AI**, có trích dẫn và mở đúng bài học. Thử một từ không có trong khóa để kiểm tra trạng thái tra cứu khi thiếu nguồn.
