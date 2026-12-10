# Bàn giao dự án NoteWise

Cập nhật ngày 28/11/2026. NoteWise giúp sinh viên biến tài liệu bài giảng thành một buổi ôn tập có nguồn trích dẫn. Nhóm dùng dự án để minh họa quy trình phát triển phần mềm với AI trong học phần CS2028.

## Bắt đầu từ đây

- [Rà soát CS2028 ngày 10/12/2026](./CS2028_AUDIT.md) ghi các mục còn thiếu, kết quả chạy theo SHA và các bước trình diễn VS Code, pgAdmin, web và Gemini. Mở tài liệu này trước khi chốt kịch bản bảo vệ.

- [Kế hoạch bài cuối kỳ](./COURSE_PLAN.md) ghi phạm vi đề xuất, cách đối chiếu rubric và bộ đầu ra cần chuẩn bị.
- [Bản nháp báo cáo đồ án](./BAO_CAO_DO_AN.md) có kiến trúc, kết quả kiểm thử, ví dụ kiểm chứng AI và dàn ý trình bày. [Báo cáo demo](./demo/BAO_CAO_CHAY_DEMO.md) dẫn tới ảnh minh chứng.
- [Tiến độ và minh chứng](./PROGRESS.md) ghi bản Git đã kiểm tra, lệnh chạy, kết quả và các việc còn vướng.
- [App Chương 6](../chapter-06-ai-coding-pair-programming/notewise-app/README.md) là bản NoteWise mới nhất trong repo, dùng Next.js, FastAPI, PostgreSQL/pgvector và Gemini. Đọc [quy ước của app](../chapter-06-ai-coding-pair-programming/notewise-app/AGENTS.md) trước khi sửa code.
- README ở gốc dẫn đến app Chương 6. Bản Vite, SQLite, ChromaDB và OpenAI trước đây nằm trong commit `9647ff9`. Prototype HTML ở Chương 4 vẫn dùng dữ liệu mẫu và mở trực tiếp để xem thiết kế.

## Tài liệu có sẵn

| Phần | Nơi đọc | Dùng để làm gì |
| --- | --- | --- |
| Chương 3 | [PRD](../NoteWise_Chapter3/docs/3.2-product-requirements.md), [user stories](../NoteWise_Chapter3/docs/3.4-user-stories.md), [đặc tả](../NoteWise_Chapter3/docs/3.5-feature-specification.md) | So phạm vi và tiêu chí chấp nhận. PRD hiện ghi `Draft for review`. |
| Chương 4 | [Thiết kế sản phẩm](../chapter-04-ai-for-product-design/docs/product-design-brief.md), [prototype](../chapter-04-ai-for-product-design/prototype/index.html), [danh sách ảnh minh chứng](../chapter-04-ai-for-product-design/evidence/README.md) | So luồng người dùng, trạng thái lỗi và giao diện của bản đang chạy. |
| Chương 5 | [Kiến trúc, dữ liệu, OpenAPI và ADR](../chapter-05-ai-for-software-design-architecture/README.md) | Giải thích thiết kế và đối chiếu hợp đồng API theo app thực tế. |
| Chương 6 | [Thư mục app](../chapter-06-ai-coding-pair-programming/notewise-app/) | Kiểm chứng đăng nhập, tài liệu, hỏi đáp, quiz và phân tích kết quả. |

## Tiếp tục trong chat mới

Mở chat tại cùng workspace rồi gửi đoạn sau. Khi chuyển sang một việc cụ thể, đính kèm file liên quan như PRD, API contract hoặc test report.

> Đọc `docs/HANDOVER.md`, `docs/COURSE_PLAN.md` và `docs/PROGRESS.md` trong repo NoteWise. Đối chiếu trạng thái Git và dùng app tại `chapter-06-ai-coding-pair-programming/notewise-app`. Tiếp tục từ việc trong mục “Việc tiếp theo” của PROGRESS. Giữ các quyết định phạm vi ở trạng thái đề xuất cho đến khi nhóm chốt. Cập nhật PROGRESS với lệnh đã chạy, kết quả, giới hạn và quyết định mới trước khi kết thúc.
