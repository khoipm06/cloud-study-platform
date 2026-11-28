type Lesson = {
  title: string;
  content: string;
  minutes: number;
  question: string;
  options: string[];
  correct: number;
  explanation: string;
};

type StarterCourse = {
  id: string;
  previousTitle: string;
  title: string;
  description: string;
  lessons: Lesson[];
};

export const starterCurriculum: StarterCourse[] = [
  {
    id: "aws-demo-0",
    previousTitle: "Cloud foundations",
    title: "Nền tảng điện toán đám mây",
    description:
      "Thiết kế, triển khai và kiểm tra một ứng dụng ba lớp trên AWS.",
    lessons: [
      {
        title: "Compute, cơ sở dữ liệu và lưu trữ đối tượng",
        minutes: 15,
        content: `Mục tiêu: chọn đúng dịch vụ cho ba loại tải của một nền tảng học.

Compute là nơi mã ứng dụng chạy. Một task Amazon ECS trên Fargate có thể nhận yêu cầu đăng nhập và chấm quiz. Thay task không được làm mất bài nộp. RDS PostgreSQL lưu tài khoản, ghi danh và điểm vì dữ liệu cần ràng buộc và giao dịch. S3 lưu học liệu PDF theo khóa đối tượng; cơ sở dữ liệu chỉ cần giữ khóa, kích thước và quyền truy cập của học liệu.

Ví dụ: tải một PDF lên S3 trước, xác nhận thành công rồi ghi khóa vào bảng học liệu. Khi người học yêu cầu tải, máy chủ kiểm tra họ đã ghi danh và cấp URL có chữ ký hết hạn sau vài phút. Khóa đối tượng không phải bằng chứng người dùng được quyền đọc.

Thực hành: vẽ đường đi của một lượt nộp quiz và một lượt tải học liệu. Đánh dấu nơi thất bại có thể xảy ra. Thử giải thích vì sao không lưu tệp trên filesystem của container. Đáp án để tự kiểm: task có thể được thay bất kỳ lúc nào, còn đối tượng và bản ghi cần tồn tại sau đó.`,
        question:
          "Nơi phù hợp để lưu một PDF riêng tư cần tồn tại khi container khởi động lại?",
        options: [
          "S3 với quyền truy cập được kiểm tra",
          "Thư mục /tmp của task",
          "Bộ nhớ JavaScript của trình duyệt",
        ],
        correct: 0,
        explanation:
          "S3 lưu đối tượng bền vững. Quyền đọc do ứng dụng kiểm tra trước khi cấp URL.",
      },
      {
        title: "VPC, đường đi của yêu cầu và quyền IAM",
        minutes: 17,
        content: `Mục tiêu: giải thích một yêu cầu HTTPS từ trình duyệt đến PostgreSQL mà không mở database ra Internet.

Một VPC chứa các subnet theo Availability Zone. API Gateway nhận TLS công khai và chuyển HTTP qua VPC Link đến Application Load Balancer nội bộ. Load balancer chọn task khỏe mạnh. Task kết nối RDS Proxy; proxy quản lý các kết nối đến PostgreSQL. Security group cấp quyền theo luồng: VPC Link đến ALB, ALB đến task, task đến proxy, proxy đến database.

IAM xử lý quyền gọi API AWS. Task role của ứng dụng đọc và ghi đúng tiền tố S3, còn execution role tải image và lấy secret lúc khởi động. Một URL công khai không cần quyền quản trị cloud. Dùng AWS Secrets Manager để cấp thông tin kết nối cho task; trình duyệt không nhận secret.

Thực hành: phác họa bốn security group, ghi cổng dịch vụ và nguồn cho từng rule. Nếu RDS báo kết nối hết hạn, kiểm tra luồng task đến proxy và proxy đến database trước khi thay chính sách IAM. Kết quả mong đợi: database chấp nhận kết nối từ proxy và không cần public IP.`,
        question:
          "Database trong kiến trúc bài học nên cho phép kết nối từ đâu?",
        options: [
          "Tất cả địa chỉ Internet",
          "Security group của RDS Proxy",
          "Trực tiếp từ trình duyệt",
        ],
        correct: 1,
        explanation:
          "Database nhận lưu lượng từ proxy qua security group được giới hạn riêng.",
      },
      {
        title: "Phát hành, health check và phục hồi",
        minutes: 18,
        content: `Mục tiêu: xác minh một lần phát hành bằng dấu hiệu từ ứng dụng và quay về image đã chạy ổn khi cần.

Gắn commit SHA cho image và giữ tag bất biến. Chạy migration có thể lặp lại trước khi chuyển task mới. Liveness xác minh tiến trình trả lời; readiness kiểm tra thêm database và kho tệp. Nếu health check trả 200 nhưng readiness trả 503, đọc log ECS, kiểm tra kết nối RDS Proxy và quyền S3 trước khi kết luận ứng dụng sẵn sàng.

Ví dụ: hai task ở hai Availability Zone. Khi phát hành, đợi cả task mới khỏe mạnh và xác nhận service đang dùng đúng revision. Sau đó đi qua trang chủ, đăng nhập và nộp thử quiz. RDS Multi-AZ hỗ trợ khả dụng trong cùng vùng. Bản sao lưu mã hóa và thử phục hồi hỗ trợ khôi phục dữ liệu, với RPO là mức dữ liệu chấp nhận mất và RTO là thời gian phục hồi mục tiêu.

Thực hành: lập checklist gồm migration, readiness, đăng nhập, nộp quiz và rollback. Giả sử image mới lỗi tải trang nhưng migration đã chạy. Giải thích vì sao giữ migration tương thích ngược giúp chạy lại image cũ. Bài cuối khóa: mô tả cách kiểm tra một bản sao lưu trong môi trường riêng mà không ghi đè dữ liệu học thật.`,
        question: "Dấu hiệu nào xác minh task mới thực sự sẵn sàng phục vụ?",
        options: [
          "Chỉ có image trong ECR",
          "Chỉ plan Terraform hợp lệ",
          "Task đúng revision, readiness đạt và luồng học chạy được",
        ],
        correct: 2,
        explanation:
          "Readiness và thao tác thật xác nhận dịch vụ cùng các phụ thuộc đang hoạt động.",
      },
    ],
  },
  {
    id: "aws-demo-1",
    previousTitle: "Python foundations",
    title: "Python cho người mới",
    description:
      "Viết một chương trình theo dõi thời gian học bằng hàm, danh sách và xử lý lỗi.",
    lessons: [
      {
        title: "Giá trị, biến và chuyển kiểu",
        minutes: 14,
        content: `Mục tiêu: đọc dữ liệu dạng chữ và chuyển sang kiểu số để tính toán.

Biến đặt tên cho một giá trị. Số nguyên int dùng cho phút học, chuỗi str dùng cho tên môn, bool diễn đạt đúng hoặc sai. input() luôn trả chuỗi. Ví dụ, "15" + "20" cho "1520"; int("15") + int("20") cho 35. int("mười") gây ValueError. Có thể bỏ khoảng trắng với strip() trước khi chuyển kiểu.

Ví dụ:
raw = " 35 "
minutes = int(raw.strip())
hours = minutes / 60
print(f"{minutes} phút = {hours:.2f} giờ")

Thực hành: đọc hai giá trị phút học, in tổng và số giờ làm tròn hai chữ số. Thử với 30 và 45, kết quả mong đợi là 75 phút và 1.25 giờ. Thử thêm đầu vào "abc" để quan sát lỗi; bài sau sẽ xử lý lỗi này thay vì để chương trình dừng đột ngột.`,
        question: 'Giá trị của int("15") + int("20") là gì?',
        options: ['"1520"', "35", "Lỗi vì int chỉ nhận số"],
        correct: 1,
        explanation: "Hai chuỗi được chuyển thành số nguyên trước khi cộng.",
      },
      {
        title: "Điều kiện, vòng lặp và kiểm tra dữ liệu",
        minutes: 17,
        content: `Mục tiêu: chỉ cộng lượt học hợp lệ và báo rõ lý do bỏ qua dữ liệu sai.

if kiểm tra một điều kiện, for lặp qua từng phần tử trong danh sách. Dùng try/except ValueError quanh thao tác chuyển kiểu. Dùng continue khi giá trị không thuộc khoảng 1 đến 600 phút. Không bắt mọi ngoại lệ; chỉ xử lý lỗi bạn biết cách giải quyết.

Ví dụ:
total = 0
for raw in ["25", "-2", "abc", "50"]:
    try:
        minutes = int(raw)
    except ValueError:
        continue
    if not 1 <= minutes <= 600:
        continue
    total += minutes
print(total)  # 75

Thực hành: thêm biến đếm số lượt bị bỏ qua. Với danh sách ví dụ có 2 lượt hợp lệ và 2 lượt bị bỏ qua. Kiểm tra thêm danh sách rỗng và các biên 1, 600, 601. Khi chạy trong terminal, in nguyên nhân cho từng mục bị bỏ qua.`,
        question: "Đoạn lặp trong bài in tổng bao nhiêu phút?",
        options: ["73", "75", "77"],
        correct: 1,
        explanation: "25 và 50 hợp lệ. Chuỗi abc và giá trị âm được bỏ qua.",
      },
      {
        title: "Hàm, từ điển và bài tập tổng hợp",
        minutes: 19,
        content: `Mục tiêu: gom tổng phút theo môn học và kiểm tra hàm bằng dữ liệu tự chọn.

Hàm nhận tham số và trả về giá trị. Hãy giữ xử lý dữ liệu riêng khỏi thao tác nhập và in. Từ điển ánh xạ tên môn đến tổng phút. get(subject, 0) cung cấp 0 cho môn chưa xuất hiện.

Ví dụ:
def summarize(entries):
    totals = {}
    for subject, minutes in entries:
        totals[subject] = totals.get(subject, 0) + minutes
    return totals

assert summarize([("Python", 25), ("Cloud", 20), ("Python", 15)]) == {"Python": 40, "Cloud": 20}
assert summarize([]) == {}

Bài cuối khóa: nhận các dòng theo mẫu môn,phút. Bỏ dòng sai định dạng, giải thích vì sao bị bỏ, rồi in bảng tổng hợp theo tên môn. Chuẩn bị ít nhất ba ca kiểm tra: nhiều lượt cùng môn, đầu vào rỗng và dữ liệu không hợp lệ. Tách xác thực và tính tổng thành hai hàm để sửa từng bước độc lập.`,
        question:
          "totals.get(subject, 0) trả gì nếu môn chưa có trong từ điển?",
        options: ["0", "None", "KeyError"],
        correct: 0,
        explanation: "Đối số thứ hai là giá trị mặc định khi chưa có khóa.",
      },
    ],
  },
  {
    id: "aws-demo-2",
    previousTitle: "Web foundations",
    title: "Xây trang web đầu tiên",
    description:
      "Tạo trang học liệu bằng HTML có ngữ nghĩa, CSS linh hoạt và JavaScript xử lý sự kiện.",
    lessons: [
      {
        title: "HTTP và HTML có ngữ nghĩa",
        minutes: 14,
        content: `Mục tiêu: tạo một trang có cấu trúc rõ và dùng được bằng bàn phím.

Trình duyệt gửi yêu cầu HTTP và nhận phản hồi chứa HTML. Mã 200 cho biết yêu cầu thành công, 404 báo tài nguyên không tồn tại, 503 cho biết dịch vụ tạm thời không thể phục vụ. HTML mô tả ý nghĩa: main chứa nội dung chính, h1 giới thiệu chủ đề, a điều hướng đến URL, button thực hiện hành động.

Ví dụ:
<main>
  <h1>Nhật ký học</h1>
  <p>Tổng hợp các bài đã hoàn thành.</p>
  <a href="lessons.html">Mở danh sách bài học</a>
</main>

Thực hành: lưu trang HTML và tạo lessons.html có một danh sách ba bài. Dùng Tab để đến liên kết và Enter để mở. Kiểm tra cây accessibility trong công cụ trình duyệt: cần nhìn thấy tiêu đề, vùng main và liên kết với tên có nghĩa.`,
        question: "Phần tử nào phù hợp khi điều hướng sang lessons.html?",
        options: ["span", "a có href", "div có CSS màu xanh"],
        correct: 1,
        explanation:
          "Liên kết có href hỗ trợ điều hướng và dùng được bằng bàn phím.",
      },
      {
        title: "Bố cục CSS thích ứng",
        minutes: 16,
        content: `Mục tiêu: làm danh sách bài học đọc được trên màn hình nhỏ và lớn.

CSS biến cấu trúc thành cách trình bày. Box model gồm nội dung, padding, border và margin. box-sizing: border-box tính padding và border bên trong kích thước đặt trước. Grid phù hợp bố cục hai chiều; minmax giúp thẻ xuống hàng theo chiều rộng có sẵn.

Ví dụ:
.lesson-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: 1rem;
}
.lesson-card { padding: 1rem; border: 1px solid #687a85; }

Thực hành: dùng DevTools đặt khung nhìn khoảng 320 px và 1000 px. Trang hẹp nên có một cột, trang rộng có thể có nhiều cột. Tab qua các liên kết để kiểm tra viền focus và thu phóng 200% để kiểm tra không mất chữ.`,
        question: "Khai báo nào tạo khoảng cách giữa các thẻ Grid?",
        options: ["color", "gap", "font-weight"],
        correct: 1,
        explanation: "gap đặt khoảng cách giữa các hàng và cột của Grid.",
      },
      {
        title: "Sự kiện, biểu mẫu và cập nhật giao diện",
        minutes: 18,
        content: `Mục tiêu: thêm một mục học qua form và hiển thị chuỗi người dùng như văn bản.

Lắng nghe submit trên form để người dùng có thể bấm nút hoặc Enter. preventDefault() ngăn điều hướng khi xử lý tại chỗ. Dùng FormData để đọc trường đã đặt name. Dùng textContent để hiển thị dữ liệu nhập như văn bản; không gán thẳng dữ liệu người dùng vào innerHTML.

Ví dụ:
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = String(new FormData(form).get("title") ?? "").trim();
  if (!title) return;
  const item = document.createElement("li");
  item.textContent = title;
  list.append(item);
  form.reset();
});

Bài cuối khóa: xây trang danh sách bài học có nhãn hiển thị cho ô nhập, nút Thêm bài và danh sách dùng được bằng bàn phím. Kiểm tra đầu vào rỗng, dấu tiếng Việt và chuỗi <h1>Test</h1>. Chuỗi cuối phải hiện nguyên văn. Giải thích vì sao danh sách hiện tại biến mất khi tải lại và lưu trữ bền vững có thể đặt ở đâu.`,
        question:
          "API nào hiển thị <h1>Test</h1> như văn bản thay vì phân tích thành HTML?",
        options: ["innerHTML", "insertAdjacentHTML", "textContent"],
        correct: 2,
        explanation:
          "textContent đặt nội dung chữ lên phần tử mà không phân tích thẻ.",
      },
    ],
  },
];
