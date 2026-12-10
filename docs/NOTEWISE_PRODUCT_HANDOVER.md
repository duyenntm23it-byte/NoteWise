# Bàn giao sản phẩm NoteWise sau 10 bài

Đợt kiểm tra `main` ngày 10/12/2026 đã xác nhận hỏi đáp có nguồn, nhập đề PDF thiếu đáp án, chấm và đọc lại điểm. Luồng AI tạo đề từng trả 502 trên PDF demo. Bản sửa local cùng ngày đã tạo thành công 3/3 lượt với PDF này và một lượt hai PDF. Khởi động lại FastAPI từ bản đã sửa trước khi trình chiếu. [Minh chứng prompt và cách chạy lại](./AI_PROMPT_EVIDENCE.md)

NoteWise giúp sinh viên biến PDF thành đề luyện, làm bài và nhận điểm ngay khi nộp. Ví dụ xuyên suốt là sinh viên ôn Kinh tế chính trị từ slide từng chương và đề cũ. Bản nộp ưu tiên chấm ngay, ôn câu sai, rồi mở nguồn đối chiếu.

## Hai cách có bộ đề

| Đầu vào | Quy trình | Điều cần kiểm tra |
|---|---|---|
| PDF bài giảng có văn bản | AI tạo câu lý thuyết hoặc vận dụng, lựa chọn, đáp án, lời giải và nguồn. Câu vận dụng có thể dùng tình huống hoặc số liệu mới nếu đề cho đủ dữ kiện và PDF có kiến thức cần để giải. | Trang hoặc đoạn được dẫn phải hỗ trợ cách suy ra đáp án. Nếu phát hiện câu thiếu căn cứ, app yêu cầu tạo câu thay thế trước khi lưu. Nếu vẫn thiếu sau khi thử lại, báo lỗi và cho thử lại hoặc chọn ít câu hơn. |
| PDF đề cũ có văn bản | App trích câu hỏi, A/B/C/D và đáp án nếu có. Sinh viên xem trước, sửa, thêm câu bị sót hoặc bỏ câu. Có thể lưu phần đã duyệt khi mọi câu giữ lại có một đáp án đã xác nhận. | Nếu thiếu đáp án, chỉ rõ câu cần bổ sung. AI gợi ý đáp án là phần mở rộng. Nếu thêm, chỉ dùng gợi ý để chấm sau khi sinh viên xác nhận. |

Nếu tệp scan không trích được văn bản, hướng dẫn chọn PDF có văn bản. Với đề cũ, trang nguồn có thể chỉ giúp đối chiếu câu chữ hoặc khóa đáp án. Với đề AI, lời giải diễn giải cách áp dụng kiến thức, còn **Xem nguồn** mở trang hoặc đoạn làm căn cứ.

Trong **Xem nguồn**, chỉ hiện câu hoặc đoạn trích nguyên văn ngắn nhất đủ để đối chiếu bước suy luận. In đậm **Trang N** trước từng đoạn. Nếu câu vận dụng cần nhiều trang, hiện từng đoạn cần thiết theo thứ tự dùng trong lời giải. Giữ lời giải riêng. Đoạn chỉ nhắc chủ đề hoặc không hỗ trợ đáp án nằm ngoài phần dẫn chứng.

## Tạo đề và tổ chức theo môn

Lối vào chính đề xuất là **Tạo bộ đề**. Người học chọn **AI tạo đề** hoặc **Nhập đề có sẵn**, rồi có thể chọn môn đã có, tạo môn mới hoặc để trống. Nếu vào từ một môn, chọn sẵn môn đó. Đề chưa gắn môn nằm trong **Kho đề → Chưa gắn môn**. Có thể gắn đề đã lưu vào môn sau và tiếp tục xem các lượt làm của đề. Kho đề cho xem theo môn hoặc xem các đề chưa gắn môn.

## Làm bài và ôn lại

1. Cả hai loại đề mở cùng màn làm bài. Bấm bất kỳ số câu nào để đi thẳng đến câu đó và giữ lựa chọn khi chuyển câu.
2. Ô đã trả lời có nền xanh lá nhạt. Ô chưa trả lời có nền trắng. Cờ là dấu riêng trên ô số, dùng được cả khi chưa chọn đáp án và có thể bỏ. Cờ thuộc lượt đang mở. Kiểu đánh dấu câu đang mở sẽ duyệt khi xem giao diện.
3. Khi nộp cả đề, backend chấm theo đáp án đã lưu, lưu lượt làm và trả điểm, lựa chọn của sinh viên, câu sai và đáp án đúng.
4. **Ôn câu sai** lấy câu sai và câu bỏ trống từ lượt làm đầy đủ gần nhất, kể cả câu có cờ. Câu đúng có cờ không vào danh sách ôn. Kết quả luyện riêng hiển thị riêng với điểm lượt đầy đủ. Ví dụ, nộp 7/10 rồi luyện đúng 2/3 câu sai vẫn giữ điểm 7/10.

Môn học dùng để tổ chức bộ đề. Lượt làm gắn với bộ đề, nên thay đổi môn không làm mất kết quả. Frontend hiển thị thao tác, FastAPI xử lý và chấm, PostgreSQL lưu dữ liệu. Gemini tham gia tạo đề từ bài giảng. [README Chương 6](../chapter-06-ai-coding-pair-programming/notewise-app/README.md)

## Hiện trạng và phần cần làm

| Trạng thái | Phạm vi |
|---|---|
| Có trong mã hoặc được ghi nhận cho Chương 6 | Tạo đề AI, xem trước và lưu đề nhập, chấm và đọc lại lượt làm gần nhất, ôn câu sai, hiển thị nguồn, tổ chức thư viện theo môn. Nhật ký ghi kết quả thử local và Railway theo từng đợt. |
| Yêu cầu đã chốt, cần đối chiếu và triển khai phần còn thiếu | Lối vào Tạo bộ đề với môn tùy chọn, gắn đề đã lưu vào môn và giữ lịch sử, gắn cờ và nhảy đến câu, kiểm tra căn cứ của câu AI và yêu cầu tạo câu thay thế trước khi lưu. |
| Chờ chuẩn bị hoặc duyệt | Hai PDF demo tự soạn, kiểu đánh dấu câu đang mở và kết quả chạy lại trên phiên bản dùng để bảo vệ. Tóm tắt và AI gợi ý đáp án nằm ngoài phạm vi demo đã chốt. |

[Nhật ký và minh chứng](PROGRESS.md) · [Báo cáo chạy demo trước đây](demo/BAO_CAO_CHAY_DEMO.md)

## Demo và bảo vệ

- Soạn hai PDF mẫu về **Hàng hóa và tiền tệ**. PDF bài giảng hai trang có định nghĩa và ví dụ. PDF đề A/B/C/D cố ý thiếu đáp án câu 3. Ghi rõ đây là tài liệu kiểm thử tự soạn.
- Với tài khoản mới trên bản sẽ trình chiếu, tạo 5 câu từ slide. Chọn sai câu 2, để trống và gắn cờ câu 4, trả lời đúng ba câu còn lại. Quay về câu 4 từ khung số rồi nộp. Mong đợi 3/5 và mục ôn có cả câu 2 và 4. Mở nguồn của một câu vận dụng và giải thích vì sao đáp án suy ra được từ slide.
- Nhập đề mẫu, thử lưu khi thiếu đáp án câu 3, bổ sung và xác nhận, rồi lưu, làm và nộp. Đối chiếu câu hỏi và lựa chọn với PDF gốc. Kiểm tra lưu điểm sau khi tải lại và gắn đề vào môn mà vẫn xem được lượt làm, khi luồng gắn môn đã sẵn sàng.
- Ghi commit, môi trường, kết quả quan sát, minh chứng prompt trước và sau, lỗi và cách sửa, cùng đóng góp từng thành viên. Theo rubric CS2028, ba tiêu chí dự án lần lượt là dùng AI và prompt 30%, phân tích và kiểm chứng 35%, sản phẩm, báo cáo và làm việc nhóm 35%. [Kế hoạch học phần](COURSE_PLAN.md) · [Mini Capstone](https://docs.google.com/document/d/1R_mNaVm-axKDo_97sTKZBYD1a1Ru_K50/edit)

Khi bảo vệ, thừa nhận ChatGPT có thể hỗ trợ tạo câu hỏi và luyện tập. Giá trị cần trình diễn là quy trình trong kho đề, từ hai loại PDF đến nộp, lưu kết quả và mở lại đúng câu cần ôn. Chỉ so sánh tốc độ hoặc độ dễ dùng khi có kết quả thử tương ứng.

[Master Prompt để tiếp tục triển khai](NOTEWISE_MASTER_PROMPT.md)
