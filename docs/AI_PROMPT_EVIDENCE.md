# Minh chứng sử dụng prompt trong NoteWise

## Ví dụ chính để bảo vệ · Sửa luồng Gemini tạo đề

**Bối cảnh.** Ngày 10/12/2026, trên `main` tại `0420cf7`, ba lượt thử tạo 5 câu từ [PDF Hàng hóa và tiền tệ](demo/ktct-bai-giang-hang-hoa-va-tien-te.pdf) trả HTTP 502. Lượt trên backend khởi động lại báo phần trích Gemini trả về không có trong excerpt được chỉ định. Hai lượt còn lại trả lỗi provider chung. [Biên bản rà soát](CS2028_AUDIT.md)

| Bước | Minh chứng |
| --- | --- |
| Prompt trước khi sửa | `Each citation has an excerpt_number and one short, contiguous, verbatim quote (at most 400 characters) containing only the words needed to support the answer.` Gemini phải chọn excerpt và gõ lại nguyên văn. Backend từ chối lưu nếu phần trích không khớp. [Prompt ở bản gốc](https://github.com/duyenntm23it-byte/NoteWise/blob/0420cf7ffe95c75f1305afe4b73b14d01b78f0ac/chapter-06-ai-coding-pair-programming/notewise-app/backend/app/services/quizzes.py#L34) |
| Prompt sau khi sửa | `For each question return 1 to 5 distinct source IDs in the order used by the explanation. Copy the numeric IDs from the supplied source labels.` Backend chia văn bản trích xuất thành đoạn ngắn, cung cấp mã cho từng đoạn và yêu cầu Gemini chọn mã. [Prompt và mã xử lý](../chapter-06-ai-coding-pair-programming/notewise-app/backend/app/services/quizzes.py) |
| Cấu trúc đầu ra | Đầu ra của Gemini chứa `source_ids` cùng câu hỏi, bốn lựa chọn, đáp án và lời giải. Backend chuyển các mã thành đoạn nguyên văn và số trang rồi áp dụng bước kiểm tra hiện có trước khi lưu. Mã ngoài danh sách bị từ chối. Khi cần tạo lại do lỗi kiểm chứng, prompt mang theo lý do cụ thể từ lần trước. |
| Kiểm chứng sau khi sửa | Ba lượt với PDF mẫu đều trả HTTP 201, đúng 5 câu và 5/5 câu có nguồn. Sau khi nộp trắng có chủ đích, đọc lại kết quả 0/5 từ API. Lượt thứ tư tạo 5 câu từ hai PDF trong cùng một môn, có nguồn từ cả hai tài liệu và tất cả câu đều có trích dẫn. Backend chạy 73 test và Ruff đều đạt. |

**Một đầu ra đã đối chiếu.** Ở lượt một, đề hỏi “Theo lý luận kinh tế chính trị Mác - Lênin, thế nào là hàng hóa?”. Sau khi nộp, kết quả hiện nguồn trang 1, trong đó có câu “Trong lý luận kinh tế chính trị Mác - Lênin, hàng hóa là sản phẩm lao động được làm ra để trao đổi.” Việc đối chiếu này kiểm chứng nguồn và đáp án của câu mẫu. Các lượt chạy kiểm tra mã đoạn, việc hiển thị nguồn và lưu điểm. Độ chính xác của toàn bộ câu hỏi trên tài liệu khác vẫn cần kiểm chứng.

**Cách kiểm tra lại khi trình bày.** Nếu FastAPI bản cũ còn chạy trong terminal VS Code, dừng terminal backend bằng `Ctrl+C`. Chạy lại task **NoteWise: Backend** để nạp bản đã sửa. Vào **Tạo bộ đề → AI tạo đề**, chọn PDF mẫu và 5 câu. Mở đề, nộp rồi bấm **Xem nguồn** để đối chiếu với PDF. Nếu cần chứng minh backend xử lý sai lệch, mở test `test_gemini_source_ids_resolve_to_original_text`. Test xác nhận mã hợp lệ được đổi sang đúng đoạn gốc, mã không có trong prompt bị từ chối và feedback xuất hiện trong yêu cầu gửi AI. [Test của luồng tạo đề](../chapter-06-ai-coding-pair-programming/notewise-app/backend/tests/test_quiz.py)

## Các prompt khác trong hồ sơ

| Công đoạn | Prompt hoặc bằng chứng | Phần có thể giải thích khi bảo vệ |
| --- | --- | --- |
| Phân tích yêu cầu | [P3.2 Review PRD](../NoteWise_Chapter3/prompts/review-product-requirements.prompt.md) và [checklist](../NoteWise_Chapter3/REVIEW-CHECKLIST.md) | Prompt yêu cầu đánh giá ownership, phân quyền, trường hợp lỗi, khả năng khôi phục và tiêu chí kiểm thử. Mỗi finding phải kèm bằng chứng và phân biệt với quyết định còn chờ nhóm. File prompt và checklist có trong repo. Chưa có transcript gốc của lượt chạy. |
| Thiết kế | [Prompt critique giao diện](../chapter-04-ai-for-product-design/prompts/03-critique-and-select-interface.prompt.md) và [ảnh thiết kế](../chapter-04-ai-for-product-design/evidence/README.md) | Prompt buộc đánh giá việc tìm trích dẫn, nhận biết AI đang xử lý hay lỗi, và khả năng đọc tài liệu song song với hội thoại. Có thể chỉ vào ảnh Q&A và minh họa chỗ người học mở nguồn. Chưa có transcript gốc của lượt chấm concept. |
| Hỏi đáp có nguồn | [Báo cáo demo trước và sau](demo/BAO_CAO_CHAY_DEMO.md#kiểm-tra-lại-trích-dẫn-sau-khi-sửa) | Trước đây Gemini bỏ số nguồn trong câu văn. Nhóm đổi sang phản hồi có danh sách số nguồn riêng và app kiểm tra số nguồn trước khi hiển thị. Cùng bộ câu hỏi mẫu mở đúng trang 2 trong 3/3 lượt kiểm lại. |
| Lập trình, review và kiểm thử | [Nhật ký đợt rà soát](CS2028_AUDIT.md) và ví dụ sửa luồng tạo đề ở trên | Codex dùng lỗi 502 và mã làm đầu vào, sửa cách yêu cầu nguồn, thêm kiểm chứng tự động và chạy lại bằng Gemini/PostgreSQL thật. Kết quả thực tế được ghi riêng với test dùng dữ liệu giả. |


## Kiểm chứng lại trên web local ngày 10/12/2026

Sau khi khởi động lại FastAPI, Chromium tạo đủ 5 câu từ PDF Hàng hóa và tiền tệ, nộp bài và mở PDF gốc qua nút số trang. Lượt đầu ở phiên này trả HTTP 502 vì Gemini trả 503 do quá tải. Lượt thành công xác nhận đường đi qua giao diện của bản prompt đã sửa. Trường hợp 503 khác với lỗi sai định dạng nguồn được mô tả phía trên.
