# Kế hoạch bài cuối kỳ CS2028 với NoteWise

Mục tiêu là bàn giao một NoteWise chạy được để demo, kèm bằng chứng cho thấy nhóm đã dùng AI trong quá trình phát triển, tự kiểm chứng đầu ra và giải thích được quyết định của mình.

## Yêu cầu trong đề cương

Học phần **AI Product Development End to End** đánh giá chuyên cần **10%**, bài tập **20%** và trình bày, báo cáo kết quả cuối kỳ **70%**. Bảng đánh giá để trống mục giữa kỳ. Mục 10 chia rubric dự án thành ba tiêu chí.

| Tiêu chí | Trọng số trong rubric | Minh chứng NoteWise cần có |
| --- | --- | --- |
| CLO2 · Sử dụng AI và viết prompt | 30% | Ghi công cụ và prompt thực tế ở các bước yêu cầu, thiết kế, lập trình, kiểm thử, tài liệu. Giữ ví dụ prompt được cải tiến và kết quả đã kiểm tra. |
| CLO3 · Phân tích, thiết kế và kiểm chứng | 35% | Có yêu cầu, tiêu chí chấp nhận và thiết kế nhất quán. Chỉ ra một số đầu ra do AI tạo đã được nhóm phát hiện thiếu sót, kiểm tra và sửa, kèm bằng chứng trước và sau. |
| CLO4 · Sản phẩm, báo cáo và làm việc nhóm | 35% | App vận hành và đáp ứng yêu cầu chính. Có báo cáo, trình bày và bảo vệ. Ghi đóng góp từng người bằng việc thực hiện và bằng chứng thực tế. |

Nguồn là đề cương đính kèm, mục 4, 6, 7 và 10. Trong đề cương và các tài liệu mẫu đã đọc, chưa xác nhận được hạn nộp, thời lượng bảo vệ, cấu trúc báo cáo chi tiết hay kênh nộp của lớp.

## Áp dụng tài liệu mẫu của thầy

Bản đối chiếu ngày 10/12/2026 dựa trên đề cương gốc mục 4, 6, 7 và 10 cùng thư mục Samples. Đề cương ghi Chương 1–9 và thi kết thúc. Mini Capstone là Chương 10 trong bộ Samples. Mục 3 cho phép lựa chọn hoặc xây dựng mô hình. Chương 7 đánh giá quy trình review mã có AI hỗ trợ, Chương 8 đánh giá thiết kế và thực thi kiểm thử. [Đối chiếu từng chương và công cụ đã chạy](./CS2028_AUDIT.md)

TaskFlow là ví dụ đi xuyên suốt từ ý tưởng đến bàn giao. Mỗi bước giữ lại đầu ra để gắn trực tiếp vào chat sau. Nhóm có thể dùng đúng phương pháp này cho NoteWise từ bối cảnh, PRD và tiêu chí chấp nhận đến thiết kế, kiến trúc, code, review, test và release. [README mẫu TaskFlow](https://docs.google.com/document/d/1--bZ9T5WSHN0G2Xee-rzB0tq2_cQ0jJV/edit)

- **Chương 7** ghi nhận vấn đề đã kiểm tra, mức ảnh hưởng, quyết định sửa hoặc hoãn và bằng chứng trước/sau khi thay đổi. [Hướng dẫn review và refactoring](https://docs.google.com/document/d/1u9Ivdbf8yZ6MuIq4IdEBl_G_EGxFNZBL/edit)
- **Chương 8** chuẩn bị test strategy theo rủi ro và test report từ các lệnh thực sự chạy. Ghi rõ kết quả đạt, lỗi, bị chặn hay chưa chạy. [Hướng dẫn kiểm thử](https://docs.google.com/document/d/11LT-edm4Mw-PaSxtn0XwmeRXUoc7HVXu/edit)
- **Chương 9** chuẩn bị hướng dẫn người dùng, thiết lập kỹ thuật và bàn giao. Một người mới phải tìm được thư mục app, lệnh chạy, URL, luồng dùng và giới hạn kiểm chứng. [Hướng dẫn tài liệu và bàn giao](https://docs.google.com/document/d/16KGRr38dwwcOW0ZFumREBtjwdBBzZn87/edit)
- **Chương 10** chạy demo từ môi trường sạch, ghi bằng chứng phát hành, release notes và bản tổng hợp bàn giao. Mẫu có checklist và hướng dẫn Render ở mức chuẩn bị cấu hình. Mọi tuyên bố đã triển khai cần kết quả triển khai thực tế. [Mini Capstone](https://docs.google.com/document/d/1R_mNaVm-axKDo_97sTKZBYD1a1Ru_K50/edit) · [Mẫu Final Delivery](https://docs.google.com/document/d/1e7rACh0Ju4uKXzqGAdsl9A4XlrRWO57h/edit)

## Phạm vi demo đề xuất

**Một sinh viên ôn một bài giảng từ đầu đến cuối.** Đăng ký hoặc đăng nhập, tải một PDF có văn bản, đợi tài liệu sẵn sàng, hỏi một câu và mở trích dẫn, tạo quiz 5 câu, nộp bài, xem lời giải và kiểm tra phần còn yếu trên dashboard. Sau khi tải lại trang, kiểm tra lại kết quả đã lưu.

Để demo có chiều sâu, dùng hai trang có thông tin khác nhau để đối chiếu trích dẫn với bản gốc. Thêm một câu hỏi có chủ đề ngoài tài liệu để xem hệ thống xử lý thiếu bằng chứng ra sao. Đây là các tiêu chí demo đề xuất cần thực chạy.

Nhóm có thể chọn **một mở rộng nhỏ** sau khi luồng chính chạy ổn định. Đề xuất một mục “Ôn lại phần này” từ khu vực điểm yếu hiện có, dẫn về tài liệu hoặc phần liên quan để học tiếp. Xác nhận với nhóm xem đề xuất này đã đủ vai trò của recommendations trong đặc tả hay cần một màn riêng.

- App Chương 6 có mã cho đăng nhập, quản lý tài liệu PDF/TXT, hỏi đáp kèm trích dẫn, quiz 5/10 câu và analytics điểm yếu.
- Thiết kế Chương 4 còn mô tả DOCX/PPTX, tóm tắt, gợi ý học và lịch sử riêng. Đối chiếu từng mục với bản chạy trước khi đưa vào báo cáo. Phạm vi demo đề xuất ưu tiên PDF, quiz và analytics.
- Chuẩn bị tài liệu demo tự tạo hoặc được phép sử dụng, kèm vài câu hỏi có đáp án đối chiếu. Ghi nhận chất lượng trích dẫn, câu thiếu dữ liệu và tình huống Gemini không sẵn sàng.

## Bộ đầu ra để nhóm hoàn thiện

1. **Repo chạy được** có một phiên bản demo xác định bằng commit hoặc tag, lệnh cài và chạy, dữ liệu mẫu và hướng dẫn nhập cấu hình.
2. **Báo cáo và phần bảo vệ** giải thích vấn đề người dùng, phạm vi, kiến trúc, luồng AI, cách nhóm kiểm chứng, kết quả, giới hạn và đóng góp từng người. Bổ sung slide và kịch bản demo để trình bày.
3. **Minh chứng phát triển** gồm các tài liệu yêu cầu, thiết kế, kiến trúc đã có, cùng nhật ký prompt, review và test report cho bản thực tế.
4. **Bàn giao** gồm hướng dẫn người dùng và kỹ thuật, kịch bản demo, danh sách kết quả kiểm tra trước phát hành và các điểm còn vướng. Gộp vào một bộ tài liệu gọn nếu lớp cho phép.

Thứ tự đề xuất là chạy tích hợp và chốt phạm vi, review lỗi có bằng chứng, hoàn thiện test của luồng chính, sau đó viết tài liệu và tập bảo vệ. Một bản demo ổn định cùng ví dụ AI được kiểm chứng phù hợp với rubric dự án quy mô nhỏ.
