const lesson = (title: string, content: string, minutes = 12) => ({
  title,
  content,
  minutes,
});
const question = (
  id: string,
  prompt: string,
  options: string[],
  correct: number,
  explanation: string,
) => ({ id, prompt, options, correct, explanation });
export const seedCourses = [
  {
    id: "web-can-ban",
    title: "Bắt đầu với lập trình web",
    description:
      "Tự tay xây trang web đầu tiên. Làm quen HTML, CSS và cách một website hoạt động, qua những ví dụ nhỏ, dễ thực hành.",
    category: "Công nghệ",
    level: "Nhập môn",
    color: "mint",
    lessons: [
      lesson(
        "Internet và cách website hoạt động",
        "Một website bắt đầu từ một yêu cầu\nKhi bạn nhập địa chỉ vào trình duyệt, trình duyệt tìm máy chủ và gửi yêu cầu HTTP. Máy chủ trả về tài liệu HTML cùng các tài nguyên như CSS, JavaScript và hình ảnh.\n\nBa mảnh ghép của một trang web\nHTML mô tả ý nghĩa và cấu trúc: tiêu đề, đoạn văn, nút bấm. CSS quyết định cách chúng xuất hiện. JavaScript bổ sung tương tác và cập nhật dữ liệu.\n\nVí dụ gần gũi\nVới trang khóa học, HTML chứa tên khóa, CSS tạo thẻ khóa học màu xanh, còn JavaScript xử lý nút Ghi danh. Backend kiểm tra quyền và lưu lượt ghi danh vào database.\n\nTự thực hành\nMở một website quen thuộc. Liệt kê ba phần thuộc nội dung, ba lựa chọn trình bày và một hành động tương tác. Bạn đã bắt đầu phân tích giao diện như một lập trình viên.",
      ),
      lesson(
        "HTML: xây bộ khung có ý nghĩa",
        'Cấu trúc tối thiểu\nMột tài liệu HTML có phần head chứa metadata và body chứa nội dung hiển thị. Bắt đầu với tiêu đề h1, đoạn văn p và liên kết a.\n\nViết cho cả người và máy\nDùng button cho hành động, a cho điều hướng. Dùng main cho nội dung chính, nav cho điều hướng. Cấu trúc đúng giúp trình đọc màn hình và bàn phím hoạt động tốt hơn.\n\nVí dụ\n<h1>Nhật ký học tập</h1>\n<p>Hôm nay tôi học HTML.</p>\n<a href="https://example.com">Tài liệu tham khảo</a>\n\nBài tập nhỏ\nTạo một trang giới thiệu bản thân gồm một tiêu đề, một đoạn giới thiệu và danh sách ba mục tiêu học. Kiểm tra thứ tự các tiêu đề thay vì chọn chúng chỉ theo kích thước.',
        15,
      ),
      lesson(
        "CSS: biến cấu trúc thành giao diện",
        "Quy tắc CSS\nMột quy tắc gồm selector và các khai báo. Ví dụ p { color: #24564a; } áp dụng màu chữ cho đoạn văn.\n\nHiểu box model\nMỗi phần tử gồm content, padding, border và margin. Padding tạo khoảng cách bên trong; margin tạo khoảng cách bên ngoài. Dùng box-sizing: border-box để kích thước bao gồm padding và border.\n\nBố cục linh hoạt\nFlexbox phù hợp hàng hoặc cột; Grid phù hợp lưới hai chiều. Đặt max-width cho nội dung, cho phép thẻ xuống dòng và kiểm tra trên màn hình nhỏ.\n\nThực hành\nThêm CSS cho trang giới thiệu: một bảng màu hai màu, chiều rộng nội dung tối đa 720px và khoảng cách rõ giữa các phần. Dùng Tab để kiểm tra liên kết vẫn có focus nhìn thấy được.",
        18,
      ),
    ],
    quiz: [
      question(
        "w1",
        "HTML chủ yếu dùng để làm gì?",
        [
          "Mô tả cấu trúc và ý nghĩa nội dung",
          "Lưu mật khẩu trên máy chủ",
          "Chấm điểm bài quiz",
        ],
        0,
        "HTML mô tả nội dung và cấu trúc của trang.",
      ),
      question(
        "w2",
        "Khoảng cách bên trong đường viền là gì?",
        ["Margin", "Padding", "Selector"],
        1,
        "Padding là khoảng cách giữa nội dung và đường viền.",
      ),
      question(
        "w3",
        "Phần tử phù hợp cho hành động gửi biểu mẫu?",
        ["div", "span", "button"],
        2,
        "Button có ngữ nghĩa hành động và hỗ trợ bàn phím.",
      ),
    ],
  },
  {
    id: "tu-duy-thiet-ke",
    title: "Tư duy thiết kế cho người mới",
    description:
      "Nhìn vấn đề từ góc nhìn người dùng và biến một ý tưởng thành giải pháp có thể thử nghiệm.",
    category: "Thiết kế",
    level: "Nhập môn",
    color: "peach",
    lessons: [
      lesson(
        "Bắt đầu từ con người",
        "Quan sát trước khi giải quyết\nMột ý tưởng hấp dẫn chưa chắc giải quyết vấn đề thật. Hãy quan sát cách người dùng làm việc, điểm họ dừng lại và cách họ tự xoay xở.\n\nPhỏng vấn không dẫn dắt\nThay vì hỏi “Bạn có thích ứng dụng này không?”, hãy hỏi “Lần gần nhất bạn gặp vấn đề này là khi nào?”. Yêu cầu kể một tình huống cụ thể.\n\nGhi nhận bằng chứng\nTách điều người dùng nói, điều bạn quan sát và suy luận của bạn. Đừng biến một cuộc phỏng vấn thành kết luận cho mọi người.\n\nBài tập\nHỏi một người bạn về lần họ bỏ dở một khóa học. Ghi ba khó khăn và một câu hỏi cần tìm hiểu thêm.",
      ),
      lesson(
        "Xác định đúng vấn đề",
        "Đặt vấn đề rõ ràng\nMô tả ai đang gặp khó khăn, họ cần đạt điều gì và rào cản hiện tại. Không đưa giải pháp vào câu mô tả vấn đề.\n\nVí dụ\n“Sinh viên học buổi tối cần tìm lại bài đang học vì thường chỉ có 15 phút rảnh” cụ thể hơn “Cần có thêm tính năng AI”.\n\nTạo nhiều hướng giải\nTrong 5 phút, viết ít nhất 5 cách giúp họ tìm lại bài: lịch sử, nút tiếp tục, nhắc học, ghim bài, tìm kiếm. Đánh giá theo giá trị và công sức.\n\nThực hành\nChọn một khó khăn đã quan sát. Viết một câu vấn đề và ba hướng giải khác nhau.",
      ),
      lesson(
        "Prototype và thử nghiệm",
        "Prototype trả lời một câu hỏi\nMột bản phác thảo giấy cũng đủ để kiểm tra người dùng có hiểu cách ghi danh không. Chọn độ chi tiết theo điều cần học.\n\nCho nhiệm vụ thay vì hướng dẫn\nNói “Bạn muốn học bài đầu tiên” và quan sát. Nếu chỉ từng nút, bạn đang đo khả năng làm theo hướng dẫn.\n\nTổng hợp kết quả\nGhi chỗ người dùng ngập ngừng, hiểu sai, hoặc cần trợ giúp. Sửa vấn đề cản trở nhiệm vụ trước chi tiết trang trí.\n\nThực hành\nPhác thảo ba màn hình, thử với một người và ghi lại một thay đổi có căn cứ.",
      ),
    ],
    quiz: [
      question(
        "d1",
        "Câu hỏi phỏng vấn nào tốt hơn?",
        [
          "Bạn thích ý tưởng của tôi chứ?",
          "Lần gần nhất bạn gặp khó khăn này là khi nào?",
        ],
        1,
        "Tình huống cụ thể giúp tìm hiểu hành vi thật.",
      ),
      question(
        "d2",
        "Prototype dùng để làm gì?",
        ["Kiểm tra một giả thuyết", "Thay mọi nghiên cứu người dùng"],
        0,
        "Prototype là công cụ học hỏi, không phải bằng chứng chắc chắn.",
      ),
      question(
        "d3",
        "Khi thử nghiệm, nên làm gì?",
        ["Chỉ từng nút để người dùng bấm", "Giao nhiệm vụ và quan sát"],
        1,
        "Quan sát độc lập giúp phát hiện điểm khó hiểu.",
      ),
    ],
  },
  {
    id: "du-lieu-excel",
    title: "Làm chủ dữ liệu với bảng tính",
    description:
      "Sắp xếp dữ liệu, dùng công thức và kể một câu chuyện rõ ràng bằng biểu đồ.",
    category: "Kỹ năng",
    level: "Nhập môn",
    color: "lavender",
    lessons: [
      lesson(
        "Dữ liệu sạch là khởi đầu tốt",
        "Một hàng, một bản ghi\nMỗi hàng nên là một đối tượng hoặc sự kiện; mỗi cột có một ý nghĩa và kiểu dữ liệu nhất quán. Tránh gộp ô trong bảng dữ liệu nguồn.\n\nPhân biệt số và chữ\nMã sinh viên có thể chứa số nhưng là định danh, nên lưu dạng văn bản để giữ số 0 ở đầu. Ngày cần định dạng nhất quán.\n\nKiểm tra dữ liệu\nTìm giá trị trống, bản ghi trùng và số ngoài khoảng hợp lý. Giữ bản sao dữ liệu gốc trước khi làm sạch.\n\nThực hành\nTạo bảng theo dõi học gồm ngày, khóa học, số phút và ghi chú. Nhập 7 bản ghi, kiểm tra mỗi cột có cùng kiểu dữ liệu.",
      ),
      lesson(
        "Công thức và tham chiếu",
        "Công thức bắt đầu bằng dấu bằng\n=SUM(C2:C8) cộng số phút trong một tuần. =AVERAGE(C2:C8) tính trung bình các ô số.\n\nTham chiếu tương đối và tuyệt đối\nKhi sao chép công thức, C2 đổi theo vị trí. $C$2 giữ nguyên cả cột và hàng. Dùng tham chiếu tuyệt đối khi nhân với một hệ số cố định.\n\nKiểm tra trước khi tin\nTính tay một dòng và so sánh. Phân biệt ô trống với số 0; kiểm tra phạm vi công thức có bao phủ dữ liệu mới không.\n\nThực hành\nTính tổng số phút, trung bình mỗi ngày và tỷ lệ so với mục tiêu 150 phút bằng một ô mục tiêu cố định.",
      ),
      lesson(
        "Chọn biểu đồ đúng câu chuyện",
        "Bắt đầu từ câu hỏi\nBạn muốn so sánh khóa học hay xem xu hướng qua ngày? Câu hỏi quyết định biểu đồ.\n\nLựa chọn quen thuộc\nBiểu đồ cột phù hợp so sánh các nhóm. Biểu đồ đường phù hợp dữ liệu thời gian liên tục. Giới hạn số màu và ghi đơn vị rõ.\n\nTránh gây hiểu lầm\nVới biểu đồ cột, trục giá trị thường bắt đầu từ 0. Không dùng hiệu ứng 3D làm sai cảm nhận độ lớn. Ghi nguồn và khoảng thời gian.\n\nThực hành\nVẽ biểu đồ số phút học từng ngày. Viết một nhận xét chỉ dựa trên dữ liệu, không suy đoán nguyên nhân.",
      ),
    ],
    quiz: [
      question(
        "e1",
        "Một cột dữ liệu nên có gì?",
        ["Nhiều ý nghĩa và nhiều kiểu", "Một ý nghĩa và kiểu nhất quán"],
        1,
        "Cấu trúc nhất quán giúp lọc và tính toán đúng.",
      ),
      question(
        "e2",
        "$C$2 là tham chiếu nào?",
        ["Tuyệt đối", "Tương đối"],
        0,
        "Dấu $ cố định cột và hàng.",
      ),
      question(
        "e3",
        "So sánh số phút của các khóa nên chọn?",
        ["Biểu đồ cột", "Hiệu ứng 3D"],
        0,
        "Biểu đồ cột thể hiện rõ chênh lệch giữa nhóm.",
      ),
    ],
  },
  {
    id: "cloud-nhap-mon",
    title: "Cloud từ những khái niệm đầu tiên",
    description:
      "Hiểu máy chủ, cơ sở dữ liệu và lưu trữ tệp trước khi triển khai ứng dụng đầu tiên.",
    category: "Công nghệ",
    level: "Nhập môn",
    color: "blue",
    lessons: [
      lesson(
        "Cloud giải quyết điều gì?",
        "Tài nguyên theo nhu cầu\nCloud cung cấp năng lực tính toán và lưu trữ qua mạng. Bạn quản lý tài nguyên bằng công cụ thay vì cần sở hữu máy chủ vật lý.\n\nKhông chỉ là một máy tính khác\nBạn vẫn phải thiết kế quyền, sao lưu và theo dõi chi phí. Nhà cung cấp vận hành hạ tầng; phần cấu hình và dữ liệu ứng dụng vẫn cần được quản lý.\n\nBa nhóm dịch vụ\nCompute chạy logic. Database lưu bản ghi có cấu trúc. Object storage lưu tệp theo khóa. Chọn từng loại theo nhu cầu.\n\nThực hành\nVẽ ba thành phần của nền tảng học: backend, database và kho học liệu. Chỉ rõ loại dữ liệu ở từng phần.",
      ),
      lesson(
        "Thiết kế một ứng dụng ba lớp",
        "Luồng cơ bản\nTrình duyệt gửi yêu cầu HTTPS đến ứng dụng. Ứng dụng kiểm tra danh tính và quyền, sau đó đọc hoặc ghi database. Tệp lớn được lưu trong object storage.\n\nRanh giới truy cập\nKhông đưa khóa truy cập cloud vào frontend. Database không cần mở trực tiếp cho người dùng internet. Mỗi thành phần chỉ nhận quyền cần thiết.\n\nDữ liệu bền vững\nKhông lưu tệp quan trọng trong lớp ghi tạm của container. Việc khởi động lại ứng dụng không nên làm mất tiến độ học.\n\nThực hành\nGhi đường đi của một lượt nộp quiz, từ trình duyệt đến kết quả đã lưu.",
      ),
      lesson(
        "Triển khai có thể lặp lại",
        "Từ mã nguồn đến bản chạy\nGiữ phiên bản mã nguồn, cấu hình môi trường và các bước migration rõ ràng. Kiểm thử trước khi phát hành.\n\nQuan sát hệ thống\nTheo dõi lỗi, thời gian phản hồi và trạng thái database. Log cần đủ để điều tra nhưng không chứa mật khẩu hoặc token.\n\nSao lưu và khôi phục\nMột bản sao lưu chỉ hữu ích khi khôi phục được. Thử phục hồi trong môi trường riêng và ghi lại thời gian.\n\nThực hành\nViết checklist: build, kiểm thử, sao lưu, migration, deploy và kiểm tra nhanh luồng đăng nhập–học–quiz.",
      ),
    ],
    quiz: [
      question(
        "c1",
        "Tệp PDF nên lưu ở đâu?",
        ["Object storage", "Biến trong bộ nhớ backend"],
        0,
        "Object storage lưu tệp bền vững độc lập với tiến trình.",
      ),
      question(
        "c2",
        "Khóa truy cập cloud nên đặt ở đâu?",
        ["Mã JavaScript trình duyệt", "Cấu hình bí mật phía máy chủ"],
        1,
        "Frontend không giữ được bí mật.",
      ),
      question(
        "c3",
        "Để kiểm tra backup hữu ích cần gì?",
        ["Chỉ nhìn tên tệp", "Thử khôi phục và kiểm tra dữ liệu"],
        1,
        "Khôi phục thử xác nhận backup có thể sử dụng.",
      ),
    ],
  },
  {
    id: "hoc-hieu-qua",
    title: "Học ít hơn, nhớ lâu hơn",
    description:
      "Xây thói quen học bền vững với truy hồi kiến thức và ôn tập giãn cách.",
    category: "Kỹ năng",
    level: "Nhập môn",
    color: "yellow",
    lessons: [
      lesson(
        "Đặt một mục tiêu nhỏ",
        "Từ mong muốn đến hành động\n“Học lập trình” rất rộng. “Hoàn thành một bài HTML trong 20 phút tối nay” cụ thể và kiểm chứng được.\n\nChọn một tín hiệu bắt đầu\nGắn việc học vào một thói quen sẵn có: sau bữa tối, mở bài đang học. Giảm số quyết định cần đưa ra.\n\nThiết kế ngày khó\nChuẩn bị phiên bản tối thiểu: đọc một mục và ghi một câu. Mục tiêu là quay lại, không phải giữ chuỗi hoàn hảo.\n\nThực hành\nViết mục tiêu tuần với số bài vừa sức và một khung giờ bạn thật sự có thể dành ra.",
      ),
      lesson(
        "Tự kiểm tra thay vì chỉ đọc lại",
        "Truy hồi kiến thức\nĐóng tài liệu và thử trả lời câu hỏi bằng trí nhớ. Sau đó mở lại để kiểm tra và sửa phần sai.\n\nSai là dữ liệu\nMột câu trả lời sai cho biết bạn cần ôn phần nào. Viết lại ý chính bằng lời của mình và dùng một ví dụ khác.\n\nCâu hỏi tốt\nHỏi “Vì sao?”, “Khi nào dùng?” và “So sánh hai cách?”. Tránh chỉ nhận diện một cụm từ quen thuộc.\n\nThực hành\nSau bài học, viết ba câu hỏi và tự trả lời trước khi xem tài liệu.",
      ),
      lesson(
        "Lên lịch ôn tập có khoảng cách",
        "Quay lại sau một khoảng nghỉ\nÔn lại sau vài ngày giúp kiểm tra điều còn nhớ. Khoảng cách phù hợp tùy nội dung và độ khó.\n\nĐiều chỉnh theo kết quả\nPhần thường sai cần quay lại sớm hơn. Phần đã hiểu có thể giãn lịch hơn; đừng coi một lịch cố định là tối ưu cho mọi người.\n\nNhìn tiến bộ thật\nTheo dõi việc giải được bài hoặc giải thích được khái niệm, không chỉ thời gian đã ngồi học.\n\nThực hành\nChọn một bài đã học. Đặt hai buổi tự kiểm tra trong tuần tới và ghi lại phần còn chưa chắc.",
      ),
    ],
    quiz: [
      question(
        "h1",
        "Mục tiêu nào cụ thể hơn?",
        ["Giỏi mọi thứ", "Hoàn thành một bài trong 20 phút"],
        1,
        "Mục tiêu cụ thể có hành động và phạm vi rõ.",
      ),
      question(
        "h2",
        "Truy hồi kiến thức là gì?",
        ["Tự trả lời trước khi xem lại", "Chỉ đọc cùng đoạn nhiều lần"],
        0,
        "Tự nhớ lại giúp kiểm tra hiểu biết.",
      ),
      question(
        "h3",
        "Phần hay sai nên làm gì?",
        ["Bỏ qua", "Ôn lại và điều chỉnh lịch"],
        1,
        "Kết quả tự kiểm tra là căn cứ để điều chỉnh.",
      ),
    ],
  },
  {
    id: "thuyet-trinh",
    title: "Kể câu chuyện bằng slide",
    description:
      "Biến ý tưởng phức tạp thành một bài trình bày có cấu trúc, rõ ràng và dễ nhớ.",
    category: "Thiết kế",
    level: "Cơ bản",
    color: "rose",
    lessons: [
      lesson(
        "Một bài nói, một thông điệp",
        "Chọn điều người nghe cần nhớ\nViết thông điệp chính trong một câu. Mỗi phần của bài trình bày phải hỗ trợ thông điệp đó.\n\nHiểu người nghe\nHọ biết gì, cần quyết định gì và có bao nhiêu thời gian? Một bài bảo vệ đồ án cần chứng minh vấn đề, giải pháp và kết quả.\n\nCấu trúc\nMở bằng vấn đề. Giải thích cách giải quyết. Trình bày bằng chứng. Kết thúc bằng điều cần làm tiếp.\n\nThực hành\nViết một câu mô tả giá trị của đồ án mà không liệt kê tên công nghệ.",
      ),
      lesson(
        "Slide hỗ trợ lời nói",
        "Một ý chính trên một slide\nTiêu đề nên mang thông điệp, chẳng hạn “Người học tiếp tục đúng bài đang học”, thay vì chỉ ghi “Chức năng”.\n\nGiảm tải đọc\nƯu tiên hình minh họa liên quan, cỡ chữ đọc được và khoảng trắng. Đừng buộc người nghe vừa đọc một đoạn dài vừa nghe một đoạn khác.\n\nDùng bằng chứng\nMột ảnh chụp luồng sử dụng hoặc số đo có nguồn tốt hơn lời khẳng định chung. Phân biệt kế hoạch với kết quả đã làm.\n\nThực hành\nRút một slide 100 từ thành một tiêu đề thông điệp và ba ý ngắn.",
      ),
      lesson(
        "Luyện tập và xử lý câu hỏi",
        "Luyện theo thời lượng thật\nChạy thử toàn bài với đồng hồ. Để khoảng trống cho chuyển cảnh và câu hỏi.\n\nChuẩn bị phần trình bày\nDùng dữ liệu mẫu, kiểm tra kết nối và có ảnh dự phòng. Không đưa thông tin bí mật lên màn hình.\n\nKhi chưa biết\nNhắc lại câu hỏi để xác nhận, nói rõ điều đã kiểm chứng và điều cần tìm hiểu. Không đoán thành kết luận.\n\nThực hành\nNhờ một người nghe đặt ba câu hỏi. Ghi lại câu chưa trả lời rõ và bổ sung bằng chứng.",
      ),
    ],
    quiz: [
      question(
        "p1",
        "Một slide nên ưu tiên gì?",
        ["Một ý chính rõ ràng", "Càng nhiều chữ càng tốt"],
        0,
        "Một ý chính giúp người nghe theo dõi.",
      ),
      question(
        "p2",
        "Bằng chứng phù hợp khi bảo vệ đồ án?",
        ["Kết quả trình bày và kiểm thử thực tế", "Khẳng định không có nguồn"],
        0,
        "Bằng chứng cần gắn với điều đã làm.",
      ),
      question(
        "p3",
        "Khi chưa biết câu trả lời?",
        ["Đoán chắc chắn", "Nói rõ giới hạn và cách tìm hiểu"],
        1,
        "Phân biệt điều biết và chưa biết giúp trình bày trung thực.",
      ),
    ],
  },
];
