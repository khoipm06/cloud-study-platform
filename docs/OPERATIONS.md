# Vận hành Cloud Study Platform trên AWS

## Cấu hình runtime

| Biến                    | Cách dùng                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `BACKUP_ENCRYPTION_KEY` | Secret base64 đúng 32 byte, lưu trong môi trường hosting; không đưa vào source hoặc lời nhắc tự động                   |
| `EMAIL_GATEWAY_URL`     | Endpoint HTTPS nhận POST gửi email theo hợp đồng bên dưới                                                              |
| `EMAIL_GATEWAY_TOKEN`   | Bearer secret của gateway email                                                                                        |
| `EMAIL_FROM`            | Địa chỉ gửi đã được nhà cung cấp cho phép                                                                              |
| `AV_SCAN_URL`           | Endpoint HTTPS scanner riêng theo hợp đồng bên dưới                                                                    |
| `AV_SCAN_TOKEN`         | Secret Bearer của scanner nếu có                                                                                       |
| `JUDGE0_URL`            | URL HTTPS của dịch vụ Judge0 CE do nhóm quản lý hoặc đã được phép sử dụng; không mặc định gửi mã đến dịch vụ công cộng |
| `JUDGE0_TOKEN`          | Secret xác thực X-Auth-Token nếu provider yêu cầu                                                                      |
| `VAPID_PRIVATE_JWK`     | Secret JSON JWK EC/P-256 có d/x/y, chỉ dùng ký Web Push ES256                                                          |
| `VAPID_SUBJECT`         | URI liên hệ HTTPS hoặc mailto của đơn vị vận hành; website hiện dùng origin HTTPS                                      |

Khi triển khai mới, tạo khóa backup bằng `crypto.randomBytes(32).toString('base64')` trong Node rồi lưu trong AWS Secrets Manager. Giữ khóa trong kho secret do người vận hành kiểm soát. Không đổi hoặc xóa khóa khi còn cần khôi phục backup cũ; quy trình khôi phục sử dụng một khóa. Không có khóa thì không giải mã được bản sao lưu.

## Sao lưu và khôi phục

Vào Quản trị → Vận hành & sao lưu. Nút Tạo bản sao lưu đọc dữ liệu nghiệp vụ từ PostgreSQL và tạo bản sao các object học liệu READY/DETACHED/retired trên S3. Cả snapshot JSON và từng bản sao tệp được mã hóa AES-256-GCM bằng IV mới; manifest lưu SHA-256 để kiểm tra toàn vẹn. Phiên đăng nhập, đăng ký push/khóa thiết bị, hàng đợi push, giới hạn tần suất đăng nhập, audit, nhật ký tác vụ, khóa tác vụ và danh sách backup nằm ngoài snapshot để giữ dấu vết vận hành.

Giới hạn đồ án: 3.000 bản ghi, 8 MiB metadata, 100 tệp, 10 MiB/tệp. Bản vượt giới hạn thất bại rõ ràng. Backup thiếu object cũng thất bại; không đánh dấu READY khi thiếu tệp. Nút tải manifest cũ chỉ tải metadata mã hóa: các bản sao học liệu vẫn nằm trong bucket S3 của ứng dụng. Đây không phải bản sao ở tài khoản cloud độc lập. Bản 1.6 bổ sung nút tải **gói .mohoc đầy đủ** gồm cả snapshot và các bản sao tệp. Gói này không chứa khóa mã hóa; cần giữ khóa riêng. Hiện chưa tự động chuyển gói sang tài khoản cloud khác.

Chỉ owner được khôi phục toàn nền tảng. Chọn Xem trước khôi phục, kiểm tra thời điểm/số bản ghi/tệp, nhập `KHOI PHUC` trong 10 phút. Token xem trước gắn người dùng và dùng một lần. Checksum, schema và quyền owner phải khớp. Bản khác schema cần chuyển đổi trước, không tự khôi phục qua nhiều phiên bản.

Khôi phục giữ khóa vận hành và khóa bảo trì; từ chối khi còn request đang hoạt động. API nghiệp vụ tạm trả 503 khi khôi phục. Tệp bị thiếu được lấy lại từ bản sao; tệp cùng key nhưng sai checksum làm dừng thao tác để đối soát. Thay thế các bảng nghiệp vụ trong một giao dịch PostgreSQL; lỗi DB rollback toàn bộ. Object mới thêm vào khi khôi phục lỗi được dọn; object mới hơn snapshot được đưa vào hàng đợi giữ thêm 7 ngày. Audit của lần khôi phục ghi cùng transaction. Khôi phục cũng xóa mọi phiên tài khoản riêng và đăng ký thiết bị push, buộc đăng nhập và bật lại nhắc thiết bị. Backup schema 4 lưu cả sổ giao dịch ví và lịch sử duyệt khóa học. Backup schema 2 và 3 được nạp với bảng mới để trống. Token email nằm ngoài snapshot. Khôi phục cũng xóa token email. Backup 1.3 có schema khác, được giữ nhưng cần chuyển đổi trước khi khôi phục ở 1.4. Backup 1.4 đánh dấu schema_version=2 và được tạo lại dù hôm nay đã có backup 1.3.

Thao tác thay thế dữ liệu sẽ mất các thay đổi sau snapshot. Nên tạo backup mới và thử khôi phục trên môi trường riêng trước khi dùng trên production. Không thực hiện khôi phục production để kiểm tra bản bàn giao này. Các kiểm thử khôi phục chạy trên fixture riêng.

Tác vụ vận hành chỉ tạo tối đa một backup READY mỗi ngày UTC nếu cần. Dọn backup READY cũ hơn 7 ngày, luôn giữ ít nhất 7 bản gần nhất; backup FAILED cũ hơn 1 ngày được dọn phần object còn lại. Xử lý tối đa 3 backup cũ mỗi lần, 30 học liệu detached và 30 object retired. Tệp đang gắn vào bài không được dọn.

## Nhắc nền và tác vụ cloud

EventBridge Scheduler khởi chạy task Fargate mỗi 15 phút. Task xác thực bằng token dịch vụ ngắn hạn, gọi `run_operations` qua `/mcp` rồi thoát. Mỗi lượt xử lý nhắc học đến hạn, hết hạn lịch mentor, dọn tệp và tạo backup nếu đến hạn. Ứng dụng dùng khóa chống chạy chồng và khóa chống tạo thông báo trùng.

Quy tắc mentor: yêu cầu giữ chỗ tối đa 24 giờ hoặc tới giờ bắt đầu, tùy mốc đến trước. Mentor cần xác nhận và cung cấp link họp HTTPS. Yêu cầu hết hạn giải phóng slot tương lai; không tự gia hạn. Người tham gia hủy trước giờ bắt đầu và ghi lý do. Mentor đánh dấu hoàn tất sau giờ kết thúc; chỉ học viên được đánh giá một lần.

## Kết nối lab

Chuẩn bị dịch vụ Judge0 CE riêng có Python 3 (language ID 71), API `/config_info`, `/submissions/batch`. Cấu hình URL và token qua secret/runtime. Provider phải cho phép `enable_network:false` hoặc đã mặc định tắt mạng. Worker từ chối chạy nếu không tắt được mạng; không thực thi mã người học trong Worker.

Mỗi test gửi giới hạn CPU 2 giây, wall 5 giây, bộ nhớ 64 MiB, stack 32 MiB, tệp 512 KiB, một process và một lần chạy. Dịch vụ thực thi phải thực sự áp dụng giới hạn/cách ly; adapter không thay thế cấu hình bảo mật hay cập nhật của provider. Mỗi lab tối đa 5 test. Hai lượt mới/phút/người, 50 lượt/ngày, một lượt đang chạy/người/lab. Chờ kết quả tối đa 2 phút; poll không nhanh hơn 3 giây. Test ẩn không trả input, expected output, stdout hoặc stderr cho người học. Lịch sử mã/kết quả chỉ chủ lượt đọc được.

Các luồng lỗi/kết quả và payload provider đã kiểm thử bằng giả lập. Kiểm tra một lượt chạy Python 3 có xác thực trên Judge0 trước khi kết nối website. [Tài liệu API Judge0 CE](https://ce.judge0.com/docs).

## Kết nối trợ lý AI

Chọn Amazon Bedrock, Gemini hoặc API tương thích OpenAI theo [hướng dẫn triển khai AWS](AWS-DEPLOYMENT.md). Dịch vụ lấy trích đoạn từ học liệu được phép truy cập, kết hợp tra cứu văn bản với pgvector khi có embeddings phù hợp. Mỗi câu trả lời có tham chiếu nguồn. Khi nhà cung cấp chưa sẵn sàng, ứng dụng có thể trả trích đoạn theo từ khóa.

## Theo dõi

`GET /api/health` kiểm tra tiến trình. `GET /api/health?probe=ready` kiểm tra PostgreSQL và bucket S3, trả 503 nếu một thành phần chưa sẵn sàng. Dùng CloudWatch Logs để kiểm tra task ứng dụng và tác vụ nền. Cấu hình cảnh báo CloudWatch và đích SNS theo [hướng dẫn triển khai AWS](AWS-DEPLOYMENT.md).

## Tài khoản riêng

Tạo tài khoản qua màn hình đăng ký. Quản trị viên duyệt yêu cầu tham gia, còn xác minh địa chỉ email là bước riêng. Tài khoản tự đăng ký có vai trò học viên. Mã khôi phục xuất hiện một lần, được lưu dưới dạng băm và dùng được một lần. Quản trị viên không xem được mật khẩu hoặc mã gốc.

Trên AWS, người đã đăng nhập có thể thêm hoặc xóa passkey trong hồ sơ sau khi nhập lại mật khẩu. Passkey gắn với tên miền HTTPS đã cấu hình.

Cookie `__Host-mohoc-session` có HttpOnly, Secure, SameSite=Lax, hạn 7 ngày. DB chỉ giữ hash token. Mật khẩu scrypt N32768/r8/p3, salt riêng, so sánh constant-time; giới hạn một phép băm mỗi tiến trình để tránh nhân bộ nhớ, trả 503 nếu bận. Tần suất đăng nhập giới hạn theo IP và email; đăng ký theo IP. Đổi mật khẩu, khôi phục, vô hiệu hóa hoặc khôi phục toàn nền tảng đều kết thúc phiên. Tài khoản quản trị trên giao diện riêng có phiên một giờ.

Nguồn kỹ thuật: [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Ví VND, duyệt khóa học và chứng nhận

Migration `0011_course_marketplace.sql` thêm bảng `wallet_transactions` và `course_review_events`. Ví tính số dư từ tổng tiền vào và tiền ra. Số VND khởi đầu được cấp một lần khi người dùng mở ví. Admin cấp thêm từ **Tài khoản và cấp VND** và nhập lý do.

POST `/api/wallet-buy` nhận ID và phiên bản khóa học. Máy chủ kiểm tra người mua, giá, trạng thái duyệt và số dư. Giao dịch ghi sổ, ghi danh và ghi nhật ký quản trị trong một giao dịch PostgreSQL. Ràng buộc người mua và khóa học chống ghi nợ lặp. POST `/api/wallet-grant` gắn yêu cầu cấp VND với ID riêng để gửi lại an toàn.

Người tạo gửi bản nháp và mở trang khóa học để xem trạng thái. Admin kiểm tra nội dung trong hàng chờ trước khi quyết định. Nhật ký cá nhân hiển thị phản hồi. Các endpoint của màn hình đơn hàng cũ trả 410. Các đơn lịch sử và quyền học đã cấp vẫn có trong dữ liệu sao lưu.

Chứng nhận cần ghi danh, hoàn thành tất cả bài bắt buộc (ít nhất 1) và một quiz đạt ≥70. Tên, khóa và kết quả được chụp lúc cấp. Mặc định riêng tư; chủ chứng nhận tự bật/tắt chia sẻ sau thông báo dữ liệu công khai. Có bản in để lưu PDF và trang xác thực trạng thái thu hồi. Quản trị thu hồi kèm lý do/audit. Đây là chứng nhận hoàn thành nội bộ, không phải chứng chỉ nghề nghiệp.

## Tin nhắn và tệp cộng đồng

Tin nhắn chỉ hai thành viên trong cùng khóa được đọc; quản trị không tham gia không được đọc. Hỗ trợ tắt nhận tin, chặn hai chiều, gỡ tin của mình, đã đọc, phân trang. Cập nhật bằng polling 5 giây khi trang hiển thị, không phải WebSocket hoặc push ngoài ứng dụng.

Tệp PDF/PNG/JPEG tối đa 5 MiB, 3 tệp mỗi bài/tin và 20 tệp/ngày/người. Kiểm tra chữ ký/đuôi rồi lưu PENDING trong S3. PENDING/REJECTED không tải qua đường thông thường. Quản trị có đường riêng để tải tệp cách ly nhằm duyệt thủ công, gồm cả tệp đính kèm tin riêng; giao diện nêu rõ điều này trước upload. Duyệt thủ công lưu người, lý do và provenance MANUAL_APPROVED, không giả là quét mã độc. Tệp bị gỡ giữ 7 ngày; tệp bị từ chối cũ hơn 7 ngày từ upload được dọn.

Scanner riêng nhận POST octet-stream, header `X-File-SHA256`, tùy chọn Bearer token. Phải trả JSON `{clean:boolean,sha256:string,engine:string}`. Hash phải khớp đúng byte đã gửi; lỗi/kết quả không hợp lệ giữ PENDING. Tác vụ vận hành xử lý tối đa 3 tệp/lần. Chưa có scanner production, nên dùng duyệt thủ công. Cần bảo đảm scanner được vận hành riêng và thực sự quét; hợp đồng API không tự chứng minh độ an toàn của scanner.

## Web Push và xuất lịch (1.5)

Người học mở Kế hoạch học → Nhắc học trên thiết bị. Chỉ gọi quyền Notification/Push sau khi nhấn Bật trên thiết bị này. Tối đa 5 thiết bị/người; tên thiết bị có thể chọn để dễ thu hồi. Dùng Gửi thử để tự kiểm tra; mỗi thiết bị tối đa một lần/phút. API chỉ trả device ID/tên/trạng thái, không trả endpoint, auth secret hoặc private key. Đăng xuất không tự thu hồi nhắc vì lịch vẫn có thể chạy khi đóng trang; máy dùng chung cần tắt đăng ký trước khi rời máy.

Mỗi tác vụ chạy tạo outbox cho nhắc STUDY còn hiệu lực, chưa đọc và được tạo sau khi thiết bị đăng ký. Chỉ gửi nếu người học còn ghi danh, chưa bị khóa, khóa học còn hiển thị, mục tiêu ACTIVE, phiên PLANNED chưa kết thúc và cài đặt nhắc đang bật. Không gửi thông báo tin nhắn/cộng đồng. Kiểm tra điều kiện lại ngay trước HTTP; nếu người dùng thay đổi đúng lúc provider đã nhận thì không thể thu hồi thông báo đã gửi.

Giới hạn: tối đa 20 lần gửi/tick, 5 request song song, mỗi request timeout 8 giây. Atomic claim chống hai tick lấy cùng item; lease gửi 2 phút. Thử lại lỗi mạng/408/429/5xx với backoff 1–16 giờ, tối đa 5 lần gửi. Lỗi HTTP 4xx khác dừng item; 404/410 xóa đăng ký và các item liên quan. SENT nghĩa provider chấp nhận HTTP 2xx, không chứng minh thiết bị nhận/hiện thông báo. Outbox cũ hơn 7 ngày được dọn. Nếu chấp nhận nhưng mất phản hồi có thể gửi lặp; notification tag giúp gộp.

VAPID và mã hóa dùng Web Crypto P-256, ECDH/HKDF/AES-128-GCM. Test có vector công khai RFC 8291, xác thực JWT/VAPID và chặn endpoint ngoài allowlist. Chỉ gửi tới HTTPS của FCM, Mozilla Autopush, Apple Push hoặc Windows Push; không theo redirect. Thông báo màn hình khóa luôn chung, chỉ mở /#planner cùng origin. Service worker không intercept fetch/cache trang hoặc API.

Tạo khóa VAPID riêng cho mỗi môi trường. Lưu JWK riêng trong Secrets Manager và đặt `VAPID_SUBJECT` thành URL HTTPS hoặc địa chỉ mailto của đơn vị vận hành. Sau khi đổi khóa, người học cần đăng ký lại từng thiết bị.

Trang quản trị có push_runtime.ok: probe ký/kiểm chữ ký và mã hóa trong tiến trình ứng dụng, không gọi dịch vụ push và không gửi tới người dùng. Queue chỉ hiển thị tổng hợp theo trạng thái. Lỗi cấu hình push không chặn dọn tệp, hết hạn mentor và backup.

Lịch chạy 15 phút một lần. Thông báo có thể đến sau thời điểm nhắc dự kiến, và phiên đã hết hạn trước lượt xử lý sẽ được bỏ qua. Hệ điều hành còn có thể trì hoãn/chặn. .ics chứa alarm để ứng dụng lịch tự nhắc, nhưng người dùng phải nhập file và cho phép nhắc; không tự đồng bộ hay tự sửa lịch ngoài Cloud Study Platform. File tuần yêu cầu phiên đăng nhập, giới hạn 93 ngày/1.000 phiên, chỉ lấy lịch của chính người học và không gồm ghi chú, email, link họp riêng.

Trên iOS/iPadOS: thêm website vào Màn hình chính rồi mở ứng dụng đã thêm để bật push. Manifest standalone được cung cấp; không có chế độ học offline.

Nguồn giao thức: [RFC 8291](https://www.rfc-editor.org/rfc/rfc8291.html), [RFC 8292](https://www.rfc-editor.org/rfc/rfc8292.html), [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html), [WebKit Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).

## Email tài khoản (1.6)

Cấu hình Amazon SES theo [hướng dẫn triển khai AWS](AWS-DEPLOYMENT.md). Dùng địa chỉ gửi đã xác minh, kiểm tra quyền gửi trong đúng vùng và thử nhận thư tại một hộp thư do nhóm kiểm soát. Với gateway HTTPS riêng, đặt `EMAIL_GATEWAY_URL`, `EMAIL_GATEWAY_TOKEN` và `EMAIL_FROM`. Gateway nhận POST JSON gồm `from`, `to`, `subject`, `text` và `idempotency_key`, cùng Bearer token và header `Idempotency-Key`.

Đăng ký có thể gửi email VERIFY nếu dịch vụ email được bật, nhưng tài khoản vẫn PENDING cho tới khi được quản trị duyệt. Người dùng có thể yêu cầu gửi lại xác minh hoặc đặt lại mật khẩu tại trang đăng nhập. Liên kết nằm trong fragment #auth/verify/TOKEN hoặc #auth/reset/TOKEN; không thực thi khi chỉ GET/preview liên kết. Giao diện xóa fragment token khỏi lịch sử ngay khi đọc vào bộ nhớ, người dùng chủ động xác nhận.

Token ngẫu nhiên 256 bit, lưu SHA-256; VERIFY 24 giờ, RESET 30 phút. Reset chỉ cho tài khoản ACTIVE không bị khóa, gắn phiên bản thông tin đăng nhập; dùng thành công sẽ đổi mật khẩu, tăng version, xóa tất cả phiên và token email. Xác minh email không tự cấp quyền hay tự liên kết tài khoản. Phản hồi gửi lại/quên mật khẩu giống nhau cho email có và không có tài khoản; giới hạn 3 yêu cầu/địa chỉ/giờ và 10/IP/giờ. Khi email chưa cấu hình, API báo 503 và vẫn có mã dự phòng. Phản hồi chấp nhận của nhà cung cấp không chứng minh thư đã tới hộp thư.

## Sao lưu di chuyển đầy đủ (1.6)

Gói .mohoc dùng envelope MOHOC-BACKUP-1, header JSON có giới hạn, snapshot AES-GCM và các object AES-GCM. Tải và nhập theo stream, tổng tối đa 128 MiB, 100 tệp, 10 MiB/tệp, 8 MiB metadata và 3.000 bản ghi. API: GET /api/backup-export/ID dành cho ADMIN; POST /api/backup-import (application/octet-stream, X-Mo-Hoc: 1) chỉ cho owner. Nhập xác minh AEAD, checksum, kích thước, schema và owner, không tin đường dẫn từ header; từ chối dữ liệu thiếu/dư và dọn object nhập dở nếu thất bại.

Gói không chứa khóa mã hóa. Môi trường đích cần cùng BACKUP_ENCRYPTION_KEY, cùng danh tính owner và schema hiện tại. Nhập thành công chỉ thêm backup READY với ID mới; chưa thay thế bất kỳ bảng nghiệp vụ hoặc tệp đang hoạt động. Sau đó mới dùng Xem trước/nhập KHOI PHUC theo quy trình hiện có. Không coi việc tải manifest cũ là tải đầy đủ học liệu. Chưa diễn tập mất toàn bộ tài khoản cloud; chưa có sao lưu tự động sang tài khoản độc lập.
