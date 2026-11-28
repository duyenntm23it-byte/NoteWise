# Báo cáo đồ án NoteWise

Bản nháp để nhóm review ngày 28/11/2026 · Học phần CS2028 AI Product Development End to End

NoteWise giúp sinh viên ôn bài từ tài liệu đã có. Sinh viên tải tài liệu, hỏi đáp kèm nguồn, làm quiz và xem phần cần học lại. Nhóm chọn một bài giảng tiếng Việt làm dữ liệu demo để kiểm tra câu trả lời, số trang trích dẫn, kết quả chấm và khả năng xem lại điểm.

## Phạm vi sản phẩm

Bản demo gồm đăng ký và đăng nhập, quản lý tài liệu PDF/TXT, hỏi đáp trên tài liệu đã chọn, quiz 5 hoặc 10 câu và dashboard kết quả. Từ mục cần ôn, **Review now** mở Q&A, chọn đúng tài liệu và điền sẵn câu hỏi. Người học quyết định khi nào gửi câu hỏi.

Phạm vi demo ưu tiên PDF có văn bản. Các mục tóm tắt riêng, nhập DOCX/PPTX và màn hình lịch sử độc lập vẫn cần nhóm đối chiếu với yêu cầu cũ trước khi đưa vào phạm vi nộp. [PRD](../NoteWise_Chapter3/docs/3.2-product-requirements.md) · [Thiết kế sản phẩm](../chapter-04-ai-for-product-design/docs/product-design-brief.md)

## Kiến trúc và luồng dữ liệu

Next.js hiển thị giao diện và gọi FastAPI. FastAPI xử lý đăng nhập, phân quyền theo tài khoản, trích xuất văn bản, gọi Gemini và chấm quiz. PostgreSQL lưu người dùng, tài liệu, quiz và lượt làm. `pgvector` lưu embedding để tìm đoạn tài liệu liên quan. [Kiến trúc và các quyết định thiết kế](../chapter-05-ai-for-software-design-architecture/README.md)

1. Khi tải PDF, backend lấy văn bản theo trang, chia đoạn và lưu vị trí nguồn cùng embedding.
2. Khi hỏi, backend truy xuất các đoạn có liên quan trong phạm vi tài liệu của người dùng rồi gửi câu hỏi và đoạn văn đến Gemini. Backend kiểm tra danh sách số nguồn mà Gemini trả về và gắn lại trang cùng đoạn trích.
3. Khi tạo quiz, Gemini đề xuất câu hỏi, đáp án, lời giải và nguồn. Backend kiểm tra cấu trúc, giữ đáp án đến khi nộp và lưu điểm đã chấm. Dashboard đọc dữ liệu đã lưu để thống kê kết quả và gợi ý phần cần ôn.

## Sử dụng AI và kiểm chứng

Nhóm dùng AI trong hai vai trò. Codex hỗ trợ rà soát yêu cầu, chẩn đoán lỗi, sửa code, chạy kiểm thử và lưu minh chứng. Gemini xử lý tác vụ của người học trong sản phẩm. Nhật ký ghi yêu cầu gửi AI, kết quả, phép kiểm chứng và phần chờ nhóm xác nhận. [Nhật ký và tiến độ](./PROGRESS.md#nhật-ký-sử-dụng-ai)

**Ví dụ kiểm chứng trích dẫn.** Ở lượt demo ban đầu, câu hỏi về lịch ôn cách quãng trả lời đúng ngày 1, 3 và 7, nhưng Gemini bỏ số nguồn trong câu văn. Backend khi đó dựa vào số trong câu để tìm trích dẫn nên giao diện thiếu nút mở trang 2. Sau khi ghi nhận bằng ảnh, backend yêu cầu Gemini trả phần trả lời và danh sách số nguồn riêng trong cùng một phản hồi, rồi kiểm tra mỗi số với các đoạn vừa truy xuất. Kiểm tra lại cho thấy **3/3 lượt** mở đúng trang 2, trong đó một lượt tiếp tục bỏ số nguồn trong câu văn. Câu hỏi về phần mềm lập lịch nhận thông báo thiếu thông tin và không có trích dẫn. Kết quả chỉ phản ánh bộ câu hỏi đã dùng. [Ảnh trước khi sửa](./demo/evidence/03-thieu-trich-dan-trang-2.png) · [Ảnh sau khi sửa](./demo/evidence/09-trich-dan-trang-2-sau-sua.png)

**Ví dụ kiểm chứng đăng nhập.** Bản ban đầu tạo phiên ngay sau đăng ký. Sau phản hồi của người dùng, giao diện chuyển về trang Sign in và chỉ thiết lập phiên khi đăng nhập thành công. Lượt thử trên Chromium với API và PostgreSQL thật đã xác nhận đăng ký về màn hình đăng nhập, còn đăng nhập vào dashboard. [Lịch sử kiểm tra](./PROGRESS.md#chặng-1-ngày-28112026)

## Kết quả kiểm tra

| Phép kiểm tra | Kết quả quan sát |
| --- | --- |
| Backend · `python -m pytest -q` | 62 đạt. Hai cảnh báo deprecation của thư viện. Các test gọi AI dùng dữ liệu giả. |
| Backend · `python -m ruff check` | Đạt. |
| Frontend · `npm.cmd run lint` và `npm.cmd run build` | Cả hai lệnh đạt. |
| Playwright Chromium · Dashboard, Materials, Metadata, Quiz | 21 đạt. Các test hành vi dùng API giả. |
| Demo local · Chromium, PostgreSQL và Gemini thật | Upload thành công, trích dẫn mở được, quiz chấm 1/5 trong lượt demo đã lưu ảnh, dashboard giữ 20% sau khi tải lại. Lượt kiểm riêng xác nhận **Review now** chọn đúng một tài liệu khi tài khoản có hai tài liệu. |
| Kiểm tra đầu vào upload trên API thật | PDF hỏng và PDF rỗng trả 422, DOCX trả 415. Không phát sinh bản ghi tài liệu. |

Ảnh và kết quả chi tiết lưu trong [báo cáo chạy demo](./demo/BAO_CAO_CHAY_DEMO.md). Các lệnh cài đặt và tái hiện nằm trong [README của app](../chapter-06-ai-coding-pair-programming/notewise-app/README.md).

## Giới hạn và việc cần chốt

- Demo dùng PDF có sẵn văn bản và cần Gemini hoạt động. Kết quả trên nhiều loại tài liệu, độ chính xác dài hạn và khả năng chạy trên môi trường khác còn cần kiểm chứng.
- Bản này chạy local. Thiết lập Docker trên máy khác, thử từ checkout sạch và triển khai public chưa có kết quả xác nhận trong đợt này.
- Nhóm bổ sung danh sách thành viên, đóng góp thật và commit hoặc bằng chứng của từng người. Sau khi review, chốt phạm vi, bản Git dùng cho demo và cấu trúc báo cáo theo thông báo của lớp.

## Dàn ý trình bày

1. Nêu vấn đề sinh viên gặp khi ôn từ tài liệu dài và cách NoteWise giải quyết.
2. Đi qua luồng tải PDF → hỏi có trích dẫn → làm quiz → xem kết quả → Review now.
3. Giải thích Gemini, backend và cơ sở dữ liệu đảm nhiệm phần nào.
4. Trình bày lỗi trích dẫn trước và sau khi sửa, kèm kết quả test và giới hạn.
5. Trình bày đóng góp từng thành viên và phần nhóm muốn cải tiến sau demo.
