# Báo cáo chạy demo NoteWise

Chạy ngày **28/11/2026** bằng Chromium trên app local với FastAPI, PostgreSQL và Gemini thật. Dùng tài khoản kiểm thử mới và [bài giảng Phương pháp ôn tập](./bai-giang-mau-phuong-phap-on-tap.pdf). Ảnh đã che email tài khoản kiểm thử.

| Bước | Kết quả quan sát | Minh chứng |
| --- | --- | --- |
| Đăng ký và đăng nhập | Đăng ký trả HTTP 201 rồi quay về màn hình đăng nhập. Sign in trả HTTP 200 và mở dashboard. | Kiểm tra qua trình duyệt và mã phản hồi API. |
| Tải PDF | HTTP 201, tài liệu chuyển sang Ready với 2 đoạn được xử lý. | [Ảnh Materials](./evidence/01-tai-lieu-san-sang.png) |
| Hỏi về trang 1 | Trả lời đúng ba bước gợi nhớ chủ động. Chỉ hiện một trích dẫn và mở đúng trang 1. | [Ảnh trích dẫn trang 1](./evidence/02-trich-dan-trang-1.png) |
| Hỏi về trang 2 | Trả lời đúng ngày 1, 3 và 7. Gemini bỏ số nguồn nên lượt này thiếu trích dẫn. | [Ảnh lỗi thiếu trích dẫn](./evidence/03-thieu-trich-dan-trang-2.png) |
| Hỏi ngoài tài liệu | Trả lời rằng tài liệu không đề cập phần mềm lập lịch ôn. Giao diện không hiện nút trích dẫn. | [Ảnh câu hỏi ngoài tài liệu](./evidence/04-cau-hoi-ngoai-tai-lieu.png) |
| Tạo và làm quiz | Sinh 5 câu. API giữ đáp án tới lúc nộp. Lượt thử có 1 câu đúng, 3 câu sai và 1 câu bỏ trống. Giao diện hiện 1/5, lời giải và trang nguồn. | [Ảnh kết quả quiz](./evidence/05-ket-qua-quiz.png) |
| Xem Analytics | Sau khi tải lại trang vẫn thấy 1 lượt làm, điểm trung bình 20% và 2 mục cần ôn. | [Ảnh dashboard sau khi tải lại](./evidence/06-dashboard-sau-tai-lai.png) |

## Kiểm tra luồng ôn lại

Chạy riêng ngày **28/11/2026** với một tài khoản mới có hai tài liệu Ready. Quiz sinh từ PDF mẫu, nộp thử 0/5 và Analytics hiện hai mục cần ôn. Chọn **Review now** ở mục trang 1. Q&A mở với đúng PDF đã chọn, file TXT còn lại bỏ chọn, và ô hỏi điền sẵn “Gợi nhớ chủ động là gì?”. Chưa có yêu cầu gửi đến Gemini cho đến khi người học chủ động gửi câu hỏi.

[Ảnh nút Review now trên Analytics](./evidence/07-review-now-dashboard.png) · [Ảnh Q&A với tài liệu và câu hỏi đã chọn](./evidence/08-review-now-hoi-dap.png)

## Kiểm tra lại trích dẫn sau khi sửa

Chạy ngày **28/11/2026** trên Chromium với Gemini thật. Backend yêu cầu Gemini trả danh sách số nguồn riêng trong cùng một phản hồi, rồi đối chiếu các số đó với đoạn tài liệu đã truy xuất.

- Cùng câu hỏi về lịch ôn cách quãng trả lời đúng ngày 1, 3 và 7 trong **3/3 lượt**. Cả ba lượt đều mở được trích dẫn trang 2. Lượt thứ hai không có `[1]` trong câu văn và vẫn hiện nút mở nguồn. [Ảnh mở trích dẫn trang 2 sau khi sửa](./evidence/09-trich-dan-trang-2-sau-sua.png)
- Câu hỏi về phần mềm lập lịch vẫn nhận thông báo tài liệu thiếu thông tin và không hiện trích dẫn.
- Bộ backend có **62 test đạt** và Ruff đạt. Kết quả 3/3 áp dụng cho câu hỏi và PDF mẫu của lượt này. Danh sách nguồn vẫn do Gemini đề xuất, còn backend kiểm tra các số nguồn có thực sự tồn tại trong tập đoạn đã truy xuất.
