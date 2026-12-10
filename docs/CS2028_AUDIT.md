# Rà soát NoteWise theo học phần CS2028

Ngày kiểm tra 10/12/2026. GitHub `main` trỏ tới `0420cf7ffe95c75f1305afe4b73b14d01b78f0ac`, xác nhận bằng `git ls-remote --exit-code origin refs/heads/main`. Bản local trước khi ghi tài liệu trùng SHA. Cài và build frontend, chạy pytest và Ruff từ worktree tách riêng. Playwright chạy các test của worktree trên web local đang mở. Lượt tích hợp dùng app local, PostgreSQL và cấu hình Gemini hiện có với tài khoản và PDF kiểm thử.

Nguồn đối chiếu gồm đề cương gốc `CNTT2025 - Special Topics in AI Product Development.docx`, mục 4, 6, 7 và 10, cùng [Drive Samples của giảng viên](https://drive.google.com/drive/folders/1K4s9KVgIKOUmLFLXIGDgy3msu09l_Lku). Đề cương ghi các chủ đề từ Chương 1 đến 9 và thi kết thúc. Chương 10 Mini Capstone là hướng dẫn trong Drive. Tỷ trọng cuối kỳ là 70%. Rubric dự án gồm CLO2 30%, CLO3 35%, CLO4 35%. Mục 3 cho phép lựa chọn hoặc xây dựng mô hình. Đề cương không ghi yêu cầu tự huấn luyện mô hình hoặc tên extension code review bắt buộc.

## Đối chiếu từng chương

| Chương | Mục đề cương và luồng mẫu | NoteWise đã có | Còn thiếu hoặc cần xác nhận |
| --- | --- | --- | --- |
| 1 | 1.1 vòng đời, 1.2 AI-assisted/AI-native, 1.3 LLM, 1.4 ảo giác, 1.5 cửa sổ ngữ cảnh, 1.6 hệ sinh thái. P1.1 làm rõ ý tưởng. | Discovery xác định người học, vấn đề và giá trị. Có hai ví dụ kiểm chứng trích dẫn thật. | Chưa thấy minh chứng bài thực hành 1 riêng. Nêu rõ Codex hỗ trợ phát triển, Gemini tham gia lúc chạy, app gửi ngữ cảnh đã truy xuất và nguồn đúng định dạng chưa bảo đảm suy luận đúng. [Mẫu 1](https://docs.google.com/document/d/1FRJJk7xwtbVRq83Q4A-FX6-lbM0OUT6s/edit) |
| 2 | 2.1 cơ bản, 2.2 kỹ thuật, 2.3 mẫu prompt, 2.4 quản trị ngữ cảnh, 2.5 đầu ra cấu trúc, 2.6 quy trình, 2.7 thực hành tốt. P2.1 tạo ngữ cảnh tái sử dụng và thực hành cài công cụ. | Master Prompt, prompt Chương 3–4, schema đầu ra trong mã, VS Code/venv/npm chạy được. | Gom minh chứng prompt đầu vào, đầu ra, lượt sửa, kết quả và người phụ trách. Chưa thấy bài thực hành 2 riêng. [Mẫu 2](https://docs.google.com/document/d/1hf0YpzzPd-D5DW9JAd_47smG_QLxCbH6/edit) |
| 3 | 3.1 Discovery, 3.2 PRD, 3.3 phân tích yêu cầu, 3.4 user stories và acceptance criteria, 3.5 đặc tả. P3.1 PRD, P3.3 đặc tả và bước review. | Có đủ năm tệp, prompt tạo PRD/đặc tả và checklist review. | Chốt phiên bản được nhóm duyệt. Phạm vi tóm tắt, retry tài liệu và cấu hình đề trong PRD cũ cần đối chiếu với phạm vi nộp. [Mẫu 3](https://docs.google.com/document/d/1Sdoh3hHMOF5ti9Lo-hwGxJfwNsoNULGS/edit) |
| 4 | 4.1 user flow, 4.2 wireframe, 4.3 prototype, 4.4 AI design review. P4.1 brief, P4.2 hướng giao diện, P4.4 prototype tương tác. | Có flow Mermaid, HTML concept và prototype, prompt critique cùng ảnh. | Thêm biên bản chọn phương án và đối chiếu giao diện Hôm nay/Môn học/Bộ đề hiện tại với bản thiết kế đã duyệt. Ảnh cũ cần ghi rõ thuộc prototype. [Mẫu 4](https://docs.google.com/document/d/1nrHZY_Y8JjFCivFUJ31MmmCLuwD1zaB9/edit) |
| 5 | 5.1 kiến trúc, 5.2 architectural patterns, 5.3 mô hình hệ thống/UML, 5.4 database, 5.5 API, 5.6 design patterns. P5.1 thiết kế kiến trúc. | Modular monolith, ADR, sơ đồ ngữ cảnh/dữ liệu, hợp đồng OpenAPI, review findings. Backend có schema và lớp service rõ ràng. | Kiểm tra lại OpenAPI và sơ đồ dữ liệu với Courses, nhập đề, đổi môn và trích dẫn nhiều đoạn trong bản hiện tại. Ghi nơi áp dụng từng pattern. [Mẫu 5](https://docs.google.com/document/d/1ni3B9ncP2eVI3sHWVy81xYIx2Mo7EJXu/edit) |
| 6 | 6.1 sinh mã, 6.2 completion, 6.3 debug, 6.4 pair programming, 6.5 workflow. P6.1 lên kế hoạch theo lát tính năng, P6.2 triển khai. | Có app và lịch sử commit theo lát, AGENTS.md, tài liệu kỹ thuật, log sửa lỗi và test. | Bổ sung ví dụ sinh mã/completion và phần người thực hiện đã sửa hoặc duyệt. Kết quả build và test nằm bên dưới. [Mẫu 6](https://docs.google.com/document/d/17--HlPjiNCyAVfXG4NVBAtNADj2Vm1Yh/edit) |
| 7 | 7.1 chất lượng code, 7.2 refactor, 7.3 code smells, 7.4 AI review. P7.1 review, P7.2 điều tra lỗi, P7.3 refactor sau khi finding được duyệt, kèm kiểm tra UI/UX và ảnh trước/sau nếu đổi giao diện. | Đã chạy Open Code Review chế độ delegate, có finding chạy thật về tạo đề và ảnh trích dẫn trước/sau từ đợt trước. | Nhóm duyệt finding, quyết định sửa/hoãn, chạy lại kiểm chứng sau khi sửa. Chưa có kết quả review trên GitHub PR hoặc một đợt đối chiếu toàn bộ UI với Chương 4. [Mẫu 7](https://docs.google.com/document/d/1u9Ivdbf8yZ6MuIq4IdEBl_G_EGxFNZBL/edit) |
| 8 | 8.1 unit, 8.2 integration, 8.3 system, 8.4 tự động hóa, 8.5 thiết kế test. P8.1 strategy, P8.2 ma trận tùy chọn, P8.3 viết test theo rủi ro, P8.4 chạy và ghi kết quả. | Có pytest, Playwright, bằng chứng provider thật và báo cáo kiểm thử ở dưới. | Thêm bằng chứng trên máy sạch với DB mới, kiểm thử đầy đủ luồng UI với Gemini thật, ghi các ca còn chặn. [Mẫu 8](https://docs.google.com/document/d/11LT-edm4Mw-PaSxtn0XwmeRXUoc7HVXu/edit) |
| 9 | 9.1–9.3 tài liệu, kỹ thuật và chuyển giao. P9.1 user/developer/handover docs, P9.2 review bàn giao. | README app, hướng dẫn local/Railway, handover, báo cáo demo và hướng dẫn trình diễn bên dưới. | Nhờ một thành viên chạy lại bằng hướng dẫn, cập nhật mô tả chức năng cũ, chốt tên và minh chứng đóng góp. [Mẫu 9](https://docs.google.com/document/d/16KGRr38dwwcOW0ZFumREBtjwdBBzZn87/edit) |
| 10 | Thi kết thúc theo đề cương. Mini Capstone P10.1 release evidence và P10.2 kiểm tra final delivery. | Có SHA, bộ PDF demo, hướng dẫn chạy, báo cáo nháp và lịch sử thử Railway. | Chưa duyệt bộ nộp cuối, slide/đóng góp chưa đủ, release gate AI tạo đề chưa đạt ở lượt này. Chưa xác nhận deploy hiện tại hay hạn/kênh nộp. [Mini Capstone](https://docs.google.com/document/d/1R_mNaVm-axKDo_97sTKZBYD1a1Ru_K50/edit) |

## Chương 7 · Open Code Review và finding đã đối chiếu

Các điểm duyệt mẫu cần bổ sung minh chứng theo thứ tự gồm project brief được chốt ở P1.1, project context tái sử dụng ở P2.1, quyết định từng finding PRD ở P3.2, so sánh ba concept ở P4.3 và review prototype ở P4.5. P5.2 đối chiếu yêu cầu với API và dữ liệu. P6.1–P6.3 dùng kế hoạch từng lát tính năng, kiểm thử thực tế và ghi nguyên nhân khi có lỗi. Chương 9 cần đủ hướng dẫn người dùng, kỹ thuật và bàn giao. Chương 10 cần có release notes, demo guide, checklist, deployment guide và bản tổng hợp final delivery có trạng thái.

Ảnh trên lớp có [Open Code Review của Alibaba](https://github.com/alibaba/open-code-review) và [Codex review pull request](https://learn.chatgpt.com/docs/third-party/github). Đã cài Open Code Review v1.14.10 trong thư mục tạm, chạy `ocr delegate preview --from aef5f67 --to 0420cf7` và `ocr delegate rule --from aef5f67 --to 0420cf7` cho hai service tạo/nhập đề. Công cụ chọn 17/27 tệp theo bộ lọc. Codex dùng kết quả và quy tắc của công cụ để rà phần tạo đề, trích dẫn và nhập đề. Chế độ delegate dùng Codex hiện tại để đọc finding, không phải lượt gọi provider độc lập của `ocr review`. Không đăng review lên GitHub.

| Finding | Bằng chứng và quyết định cần chốt |
| --- | --- |
| Cao · AI tạo đề thiếu ổn định với PDF mẫu | Hai lượt qua backend đang chạy trả 502 với thông báo provider chung. Lượt backend mới ở cổng 8016 cũng trả 502, lần này phản hồi cụ thể rằng phần trích không có trong excerpt. Một lượt gọi generator trực tiếp với đoạn tổng hợp ngắn xác nhận provider có thể dùng schema đó. Chưa có bằng chứng rằng cả ba lỗi có cùng nguyên nhân. |
| Rủi ro khi thử lại cùng yêu cầu | [Validator](../chapter-06-ai-coding-pair-programming/notewise-app/backend/app/services/quizzes.py#L178) kiểm tra quote là đoạn nguyên văn. Nhánh thử lại trong cùng service không truyền lỗi kiểm chứng cụ thể vào prompt. Cân nhắc đưa lý do sai và yêu cầu chọn lại quote khi thử lại. Giữ kiểm tra nguồn, chạy ca hồi quy và kiểm tra lại với PDF thật trước khi chốt thay đổi. Chờ nhóm duyệt. |
| Tài liệu lệch phiên bản | README app vẫn nhắc mốc migration 0006 và chỉ mô tả quiz 5/10. PostgreSQL thực tế ở 0009 và bản hiện tại có nhập đề, nhiều PDF, gắn đề vào môn. Báo cáo cập nhật ở phần minh chứng gần nhất. |

## Chương 8 · Chiến lược và kết quả kiểm thử

| Rủi ro | Phép kiểm chứng | Kết quả 10/12 |
| --- | --- | --- |
| Logic validate, phân quyền, chấm và lưu dữ liệu sai | Backend `python -m pytest -q` và `python -m ruff check` từ worktree, dùng venv đã cài | 73 đạt, 3 cảnh báo Starlette deprecation. Ruff đạt. Các ca provider dùng fake. |
| Build sạch lỗi hoặc giao diện sai thao tác | Frontend `npm.cmd ci --no-audit --no-fund`, `npm.cmd run lint`, `npm.cmd run build`; Playwright sáu spec của NoteWise, Chromium, 2 worker | Cài, lint, build và TypeScript đạt. Playwright 35/35 với web local và API giả ở các luồng tương ứng. |
| App nối sai DB hoặc migration | Chạy SQL đọc thông tin kết nối qua engine app | `notewise_app`, database `notewise`, cổng `55432`, pgvector `0.8.6`, revision `0009_quiz_courses`. |
| Không vào được luồng thật | Chromium mở web cổng 3000, đăng ký tài khoản kiểm thử, quay lại đăng nhập và vào Hôm nay | Đạt. Kiểm tra API độc lập trả 201 khi đăng ký, 200 khi đăng nhập và đọc hồ sơ. |
| AI trả sai trang hoặc trả lời ngoài tài liệu | Upload PDF bài giảng tự soạn, hỏi về 14.000 đồng, hỏi cách làm bánh bông lan | Tệp Ready với ba đoạn. Câu thứ nhất trả đúng phép tính và trang 2. Câu thứ hai nêu ngoài tài liệu và không kèm nguồn. |
| Nhập thiếu đáp án hoặc mất điểm | Upload PDF đề, xem trước, điền C ở câu 3, lưu, nộp và đọc lượt mới nhất qua API thật | Nhận 5 câu, thiếu đúng câu 3. Chấm 5/5 và đọc lại 5/5. Một lượt chạy ban đầu dùng nhầm tên trường phía công cụ kiểm thử và chấm 0/5. Lượt có `selected_index` đi đúng hợp đồng API. |
| Sinh đề AI | Ba lượt tạo 5 câu từ PDF mẫu trên hai tiến trình backend | Chưa đạt. Cả ba trả 502. Lượt mới nêu quote không khớp excerpt. Xem finding Chương 7. |
| Máy sạch, triển khai lại, kiểm tra trực quan tất cả thao tác | Docker Linux, DB mới, Railway hiện tại, UI đầy đủ với Gemini thật | Chưa chạy trong đợt này. Dữ liệu DB local dùng fixture/tài khoản thử mới trên cụm hiện có. |

## Các bước thao tác lại khi bảo vệ

1. Mở thư mục gốc NoteWise bằng VS Code. Chạy **Ctrl+Shift+P → Tasks: Run Task → Chạy NoteWise**. Giữ hai terminal khi demo. Mở [web](http://127.0.0.1:3000/login) và [Swagger](http://127.0.0.1:8000/docs). Nếu báo `EADDRINUSE`, kiểm tra tab web/API hiện có trước khi khởi động một bản khác. Lượt rà soát gặp cổng web 3000 đã dùng nhưng web vẫn trả 200 và đăng nhập được.
2. Trong pgAdmin mở server **NoteWise local**, Host `127.0.0.1`, Port `55432`. Mở Query Tool và chạy `SELECT current_user, current_database(), inet_server_port();`. Kết quả mong đợi là `notewise_app`, `notewise`, `55432`. Nếu timeout, dùng `Test-NetConnection 127.0.0.1 -Port 55432`.
3. Đăng nhập tài khoản demo. Tạo môn **Kinh tế chính trị**, tải [PDF bài giảng](demo/ktct-bai-giang-hang-hoa-va-tien-te.pdf). Mở Q&A, hỏi vì sao nhận lại 14.000 đồng, bấm nguồn trang 2 và đối chiếu với PDF. Hỏi thêm một câu ngoài tài liệu để thấy xử lý thiếu bằng chứng.
4. Vào **Tạo bộ đề → Nhập đề có sẵn**, chọn [PDF thiếu đáp án](demo/ktct-de-luyen-mau-thieu-dap-an.pdf), điền **C** cho câu 3, lưu và nộp. Mở lại điểm từ Tiến độ. Để trình diễn Ôn câu sai, cố ý để trống hoặc chọn sai một câu. Chỉ đưa **AI tạo đề** vào kịch bản chính sau khi lượt chạy lại trên bản trình chiếu đạt.
5. Mở finding Chương 7 và bảng Chương 8 phía trên. Giải thích Open Code Review/Codex đọc phần mã thay đổi, pytest kiểm tra hành vi backend, Playwright tự động hóa trình duyệt, và kiểm tra tích hợp mới xác nhận được Gemini/PostgreSQL thật.

Để trình diễn lại khâu chuẩn bị AI code review trên Windows từ gốc repo, có thể chạy hai lệnh đã dùng. Thư mục cài nằm trong thư mục tạm của Windows.

```powershell
$ocrRoot = Join-Path $env:TEMP 'NoteWise-CS2028-OCR'
npm.cmd install --prefix $ocrRoot --no-audit --no-fund @alibaba-group/open-code-review@1.14.10
$ocr = Join-Path $ocrRoot 'node_modules/.bin/ocr.cmd'
& $ocr delegate preview --from aef5f67 --to 0420cf7
& $ocr delegate rule --from aef5f67 --to 0420cf7 chapter-06-ai-coding-pair-programming/notewise-app/backend/app/services/quizzes.py
```

Phiên này xác nhận kết nối bằng truy vấn SQL qua engine của app. Cửa sổ pgAdmin có mở nhưng chưa xác minh được thao tác Query Tool qua giao diện. Kết quả trong bảng là từ SQL chạy thật.

## Kết luận bàn giao

**Kiểm tra lại sau khi sửa trên bản local ngày 10/12/2026.** Đã đổi prompt sinh đề sang chọn mã đoạn nguồn. Backend gắn nguyên văn và gửi lý do lỗi khi tạo lại. Tạo đề thành công 3/3 lượt với PDF Hàng hóa và tiền tệ. Lượt nhiều PDF cũng trả đủ 5 câu, có nguồn từ cả hai tài liệu. Backend suite 73 đạt và Ruff đạt. Các hàng ghi 502 phía trên là kết quả của commit `0420cf7` trước khi sửa. Bản sửa ở working tree tại thời điểm kiểm tra. [Minh chứng prompt và kết quả](./AI_PROMPT_EVIDENCE.md)

Để chốt bộ nộp, cần dùng bản có thay đổi đã kiểm thử, bổ sung đóng góp theo từng thành viên, hoàn thiện slide, xác nhận phiên bản nộp và chạy lại các mục đưa vào kịch bản bảo vệ. Chưa ghi nhận điểm chuyên cần hoặc bài tập cá nhân.


## Bản local sau phản hồi của người dùng ngày 10/12/2026

- GitHub `main` được xác nhận qua Git tại `0420cf7`. Nhánh làm việc là `feature/quiz-and-study-improvements`, cũng bắt đầu ở `0420cf7`. Bản sửa Gemini và các chỉnh sửa sau phản hồi đang ở working tree local. SHA này chỉ xác định nền của bản demo. Cần chốt một commit chứa bản đã kiểm thử trước khi dùng SHA làm minh chứng nộp.
- FastAPI được khởi động lại bằng script backend của VS Code. PostgreSQL trả trạng thái accepting connections ở cổng 55432. Web ở cổng 3000 và API ở cổng 8000.
- PDF Toán 11 có 27 trang ảnh. Bộ xử lý cũ trích chữ được ở 0 trang. OCR Tesseract tiếng Việt/Anh đọc được cả 27 trang và tạo 43 đoạn, có giữ số trang. Một số dấu, chỉ số và ký hiệu lượng giác bị nhận sai. Đối chiếu công thức với PDF gốc. Tệp mẫu dùng bảo vệ chính vẫn là PDF Hàng hóa và tiền tệ.
- Quiz nguồn PDF hiện nút **Trang N** ngay trên lời giải và mở PDF đã tải ở số trang đó. Đề từ DOCX/TXT có thể dẫn đoạn. Nhập đề có sẵn tiếp tục dùng PDF. Trạng thái đã ôn đủ câu sai của một lượt nộp được lưu theo lượt trên trình duyệt, còn điểm gốc lưu ở PostgreSQL.
- Drive mẫu chuyển sang trang đăng nhập trong lượt truy cập này. Bảng đối chiếu Chương 10 giữ dẫn chiếu từ lần rà soát trước. Đề cương Word đã đối chiếu lại các mục về CLO, đánh giá, kế hoạch dạy và rubric.

### Thứ tự thao tác trên máy bảo vệ

1. Mở repo trong VS Code, chạy task **Chạy NoteWise**, xác nhận web 3000, API 8000 và PostgreSQL 55432. Dùng tài khoản demo hoặc tạo tài khoản thử và đăng nhập. Mở **Hôm nay** để thấy hướng dẫn cho tài khoản chưa nộp bài.
2. Từ thanh bên mở **Kho đề**, chọn **Tạo bộ đề**, tạo hoặc chọn môn, tải PDF bài giảng và chờ tệp sẵn sàng. Mở **Môn học → Tài liệu** để thấy tệp trong đúng môn.
3. Mở **Hỏi đáp AI** từ thanh bên, chọn lại chính tệp vừa tải, hỏi vì sao nhận lại 14.000 đồng. Bấm trích dẫn rồi đối chiếu với trang 2 của bài giảng.
4. Từ **Kho đề**, chọn tệp đó và tạo **5 câu hỏi**. Nộp bài, mở điểm và bấm **Trang N** ngay trên lời giải. Đối chiếu tên tệp và số trang trong trình xem PDF. Nếu Gemini trả lỗi do quá tải, thử lại. Chuẩn bị sẵn một đề đã lưu để vẫn trình bày được phần nộp bài, chấm điểm và ôn lỗi.
5. Làm đúng hai câu hoặc cố ý làm sai ba câu. Quay về **Hôm nay** và bấm **Ôn lại 3 câu sai**. Ôn xong, quay lại Hôm nay và mở Tiến độ để đối chiếu điểm gốc. Có thể bật/tắt sáng tối ở góc trên bên phải.
6. Nếu trình diễn OCR, tải PDF Toán 11 riêng và cho thấy kết quả có liên kết trang. Giải thích giới hạn đọc công thức.

### Bộ nộp còn thiếu

- Hoàn thiện slide theo thứ tự vấn đề, luồng demo, kiến trúc, quá trình dùng AI, minh chứng kiểm thử, giới hạn và đóng góp.
- Điền từng đóng góp thực tế sau khi đối chiếu thành viên với commit, PR, báo cáo, thiết kế, kết quả test hoặc nhật ký có người phụ trách.
- Chốt commit dùng khi bảo vệ, ghi SHA và kiểm thử trên bản đó. Xác nhận kênh và hạn nộp với lớp, cùng trạng thái deploy nếu nhóm chọn trình diễn online. Review GitHub PR chưa đăng.
- Lời trình bày ngắn. “Khi phát triển, nhóm dùng AI để góp ý yêu cầu, hỗ trợ viết code, review và gợi ý cách kiểm thử. Trong NoteWise, backend truy xuất đoạn liên quan bằng embedding của Gemini. Gemini dùng các đoạn được cung cấp để sinh câu trả lời hoặc bộ đề. Khi tạo đề, Gemini chọn mã đoạn nguồn và backend gắn nguyên văn cùng số trang. Nhóm chạy test tự động, thử lại bằng Gemini thật và mở PDF để đối chiếu. Ví dụ, sau khi đổi prompt, nhóm kiểm tra đủ năm câu, nộp bài và mở đúng trang nguồn.”

### Kết quả qua Chromium với FastAPI, PostgreSQL và Gemini thật

| Bước | Kết quả quan sát |
| --- | --- |
| Đăng ký và đăng nhập | Đăng ký thành công với mật khẩu thử đúng 6 ký tự, đăng nhập được và Hôm nay báo chưa nộp đề. Chế độ tối giữ qua lần tải lại. |
| Tải tài liệu | PDF Toán 11 HTTP 201 với 43 đoạn. DOCX và TXT thử đều HTTP 201. PDF bài giảng tải từ hộp tạo quiz xuất hiện trong đúng môn. |
| Hỏi đáp dùng lại tài liệu | Hỏi đáp AI thấy PDF đã tải từ quiz. Gemini trả HTTP 200 với một nguồn và giao diện mở được trích dẫn. |
| Tạo đề 5 câu | Đạt trên PDF bài giảng. Trong các lượt riêng, API trả 502 khi Gemini báo 503 do quá tải. Lượt thử lại nhận HTTP 201 và đủ 5 câu. |
| Nộp, điểm, mở nguồn | Nộp được 2/5 trên đề AI và Hôm nay hiện nút ôn 3 câu sai. Nút Trang 1 nhận PDF gốc HTTP 200 và mở trình xem có đích trang 1. |
| Ôn đủ ba câu sai | Chromium mở đúng ba câu, trả lời đúng cả ba và quay về Hôm nay thấy **Đã ôn xong các câu sai**. |

Backend đạt 73 test và Ruff. Frontend đạt ESLint, TypeScript và 35 test Chromium của NoteWise. Test Hôm nay trên màn hình 390 px chạy lại sau khi bổ sung xác nhận hoàn thành. Hai test ví dụ của Playwright gọi trang web ngoài và gặp timeout trong lượt chạy toàn thư mục. Chúng không kiểm tra NoteWise.
