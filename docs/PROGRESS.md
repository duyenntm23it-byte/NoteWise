# Tiến độ và minh chứng kiểm tra NoteWise

## Rà soát CS2028 ngày 10/12/2026

- Xác nhận GitHub `main` tại `0420cf7`. Chạy 73 bài pytest, 35 bài Chromium, Ruff, frontend lint và build. Các kiểm tra này đều đạt.
- Mở web và đăng nhập bằng tài khoản kiểm thử. PostgreSQL báo đúng cổng 55432, pgvector 0.8.6 và migration 0009. Gemini thật trả lời đúng trang 2 trên PDF Kinh tế chính trị và nhận ra câu ngoài tài liệu. Nhập đề PDF rồi bổ sung câu 3, nộp và đọc lại điểm 5/5.
- Ba lượt sinh đề AI từ PDF mẫu trả 502. Trong lần chạy backend mới, phản hồi chỉ rõ trích dẫn không có trong đoạn nguồn. Đã dùng Open Code Review v1.14.10 chế độ delegate để lập phạm vi review. [Checklist từng chương, test report và finding](./CS2028_AUDIT.md)
- Sau khi sửa local, Gemini trả mã đoạn nguồn và backend gắn nguyên văn. Bản sửa tạo đề 5 câu thành công 3/3 lượt trên PDF Kinh tế chính trị. Một lượt với hai PDF có nguồn từ cả hai. 73 test backend và Ruff đạt. [Prompt trước/sau và kết quả chi tiết](./AI_PROMPT_EVIDENCE.md)

## Rà soát ban đầu ngày 28/11/2026

- Đã đọc đề cương CS2028 và đối chiếu README TaskFlow, hướng dẫn các chương 7–10 cùng bộ tài liệu demo, phát hành và bàn giao trong [Drive Samples của giảng viên](https://drive.google.com/drive/folders/1K4s9KVgIKOUmLFLXIGDgy3msu09l_Lku).
- Đã chạy `git fetch origin main` và `git merge --ff-only origin/main`. Cây mã trước phiên đã sạch và `main` khớp `origin/main` tại `9647ff9` (Update materials tests). [Commit GitHub](https://github.com/duyenntm23it-byte/NoteWise/commit/9647ff9)
- Đã chọn bản Chương 6 để kiểm tra vì các commit mới nhất và luồng tính năng hiện có nằm ở đó. Phạm vi phiên này là rà soát, chạy local và viết ghi chú bàn giao. Thay đổi của phiên nằm trong `docs/`.

## Kết quả đã quan sát

Chạy trong `chapter-06-ai-coding-pair-programming/notewise-app`. Các lệnh backend chạy ở `backend/`, các lệnh frontend chạy ở `frontend/`.

| Kiểm tra | Kết quả |
| --- | --- |
| `npm.cmd ci --no-audit --no-fund` | Đạt với lockfile của app, cài 158 gói. |
| `python -m venv .venv` và `./.venv/Scripts/python.exe -m pip install -r requirements.txt google-genai` | Đạt. Cài thêm Gemini SDK vào venv local vì code import `google.genai` nhưng manifest còn khai báo `openai`. SDK thực tế là `google-genai 3.6.1`. |
| FastAPI dev | HTTP 200 tại [health](http://127.0.0.1:8000/), [Swagger](http://127.0.0.1:8000/docs) và `/api/v1/openapi.json`. Route `/` xác nhận API phản hồi. |
| Next.js dev | HTTP 200 tại [trang chủ](http://127.0.0.1:3000/), [đăng nhập](http://127.0.0.1:3000/login) và [đăng ký](http://127.0.0.1:3000/register). |
| `./.venv/Scripts/python.exe -m pytest -q` | 60 đạt, 2 cảnh báo deprecation. Suite dùng dữ liệu kiểm thử và fake AI cho các phần cần provider. |
| `npm.cmd run lint -- --format stylish` | Đạt. |
| `./node_modules/.bin/playwright.cmd test tests/metadata.spec.ts --project=chromium --workers=1 --reporter=list` | 13 đạt. Phạm vi gồm tiêu đề trang và metadata ngăn lập chỉ mục. |
| `npm.cmd run build` | Lỗi ở kiểm tra TypeScript. `materials.spec.ts` và `quiz.spec.ts` import `./api-mocks` nhưng helper thiếu trong repo. |
| Playwright cho `tests/materials.spec.ts` và `tests/quiz.spec.ts` | Bị chặn khi nạp test vì thiếu cùng helper. |
| `./.venv/Scripts/python.exe -m ruff check --output-format concise` | Hai lỗi có sẵn trong file test, `I001` ở `test_quiz.py` và `E501` ở `test_rag.py`. |
| `npm.cmd audit --omit=dev` | Audit báo Next.js `16.4.2` bị ảnh hưởng. Nhà phát hành có bản vá `16.4.5` cho đợt công bố này. [Thông báo Next.js](https://nextjs.org/blog/november-2026-security-release) |
| Đăng nhập thật, upload, Q&A, quiz, analytics và lưu lại sau tải lại | Chưa xác nhận. PostgreSQL 17 trên máy nhận kết nối ở 5432 nhưng thiếu file extension pgvector ở thư mục cài. Môi trường app chưa có cấu hình database đã migrate và Gemini đã xác nhận. Docker CLI chưa có trên PATH. |

Hai server dev được khởi động trên loopback. Log của phiên nằm trong `%TEMP%/notewise-local-9647ff9`. Khi cần chạy lại frontend dùng `npm.cmd run dev -- --hostname 127.0.0.1 --port 3000`. Với backend, đặt CORS cho URL frontend đang dùng, rồi chạy `./.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000`.

## Chặng 1 ngày 28/11/2026

App Chương 6 đã vào được dashboard trên Windows với tài khoản tạo qua giao diện và database thật. Frontend phục vụ bản build tại [NoteWise](http://127.0.0.1:3000/login), backend tại [Swagger](http://127.0.0.1:8000/docs).

- Cài PostgreSQL 16.15 với pgvector 0.8.6 từ conda-forge trong `%LOCALAPPDATA%/NoteWiseLocal`, chạy riêng ở `127.0.0.1:55432`. Tạo database `notewise`, dùng role riêng cho app và xác nhận Alembic ở `0005_quizzes (head)`. PostgreSQL 17 sẵn có vẫn chạy ở 5432.
- Cập nhật manifest và cấu hình mẫu để dùng `google-genai` và `GOOGLE_API_KEY`. Bổ sung helper Playwright cho Materials và Quiz, làm lại test đăng nhập với dữ liệu giả, nâng Next.js lên bản vá 16.4.5 và sửa hai lỗi Ruff trong test.
- Khi mở lại sau khi khởi động máy, cần bật lại cụm PostgreSQL riêng rồi chạy backend và frontend với cùng cấu hình local. Cụm dữ liệu nằm trong `%LOCALAPPDATA%/NoteWiseLocal/pgdata`. Thông tin đăng nhập local được bảo vệ bằng Windows DPAPI trong cùng thư mục và không nằm trong repo.

| Kiểm tra | Kết quả |
| --- | --- |
| Chromium với API và PostgreSQL thật | Đăng ký trả 201 và vào dashboard. Tải lại trang giữ phiên. Đăng xuất rồi đăng nhập trả 200. Danh sách Materials của tài khoản mới trả 200 và rỗng. |
| `npm.cmd run build`, `npm.cmd run lint` | Cả hai đạt. |
| Playwright Chromium cho Dashboard, Materials, Quiz và Metadata | 20 đạt. Các test hành vi này dùng API giả. |
| `./.venv/Scripts/python.exe -m pytest -q` và Ruff | 60 test đạt, 2 cảnh báo deprecation. Ruff đạt. |
| `npm.cmd audit --omit=dev` | 0 lỗ hổng được báo trong dependency runtime. |
| Upload PDF, trích dẫn, sinh quiz bằng Gemini | Chưa chạy với provider thật. Chặng 2 cần `GOOGLE_API_KEY` và dữ liệu demo. |

Sau phản hồi của người dùng, giao diện hiện chuyển về trang đăng nhập khi đăng ký thành công. Chỉ thao tác **Sign in** mới tạo phiên và mở dashboard. Đã kiểm tra lại luồng trên Chromium với API và database thật. Build, lint và 21 test Chromium đều đạt.

## Chặng 2 ngày 28/11/2026

- Đã chuẩn bị PDF độc lập gồm hai trang tiếng Việt và [kịch bản demo có câu hỏi và trang đối chiếu](./demo/KICH_BAN_DEMO.md). Đã kiểm tra nội dung trích xuất và hình ảnh hiển thị của cả hai trang.
- Trên Chromium với FastAPI và PostgreSQL thật, đăng ký và đăng nhập bằng tài khoản kiểm thử, tải PDF qua Materials. API trả HTTP 503 vì thiếu `GOOGLE_API_KEY`. Giao diện hiện thông báo và lưu trạng thái Failed sau khi tải lại trang. Đường chạy với Gemini thật đang chờ cấu hình.
- Chạy `pytest -q tests/test_materials.py tests/test_rag.py tests/test_quiz.py tests/test_analytics.py`. 50 test đạt với 2 cảnh báo deprecation. Bộ test dùng dữ liệu kiểm thử và thay thế Gemini khi cần.
- Google AI Studio báo dự án Gemini hiện có không dùng được gói miễn phí. Sau khi người dùng xác minh tài khoản, Google Cloud Console xác nhận tài khoản trường đã chạm giới hạn tạo dự án. Chưa tạo dự án NoteWise Demo hoặc khóa Gemini và chưa bật thanh toán.
- Sau đó dùng dự án miễn phí có sẵn trên tài khoản Gmail cá nhân theo xác nhận của người dùng. Khóa NoteWise Demo được Google chấp nhận và lưu trong `backend/.env` bị Git bỏ qua. Đã khởi động lại FastAPI, giữ nguyên database local.

### Kiểm tra với Gemini thật

| Kiểm tra | Kết quả |
| --- | --- |
| Upload PDF qua API và Chromium | HTTP 201, trạng thái Ready, 2 đoạn văn bản đã xử lý. |
| Q&A có trích dẫn | Gemini trả lời đúng ba bước ở trang 1 và các mốc ngày 1, 3, 7 ở trang 2. Chromium mở được trích dẫn trang 2. |
| Câu hỏi ngoài tài liệu | Gemini nêu tài liệu thiếu thông tin về phần mềm lập lịch ôn. |
| Sinh và làm quiz | Sinh được 5 câu và chỉ trả đáp án sau khi nộp. Lượt API đạt 1/5, có lời giải và số trang nguồn. Lượt riêng trên Chromium nộp thành công và hiển thị kết quả 0/5. |
| Analytics | Lượt API ghi nhận 1 lần làm, trung bình 20% và 2 mục cần ôn. Chromium vẫn thấy lượt làm và điểm sau khi tải lại. |

## Việc tiếp theo

1. Tập demo luồng mới với một môn có ba PDF và hai tài khoản cùng ngày thi nhưng kết quả khác nhau. Lượt tích hợp với PostgreSQL và Gemini thật đã đạt với một PDF và một tài khoản kiểm thử riêng.
2. Sau khi demo luồng chính ổn định, nhóm chốt có bổ sung đề thi thử từ nhiều tài liệu và tóm tắt có trích dẫn hay không. Cập nhật báo cáo, slide và đóng góp thực tế theo phạm vi đã kiểm chứng.

## Chặng 3 ngày 28/11/2026

- Trên API và PostgreSQL thật, PDF sai định dạng và PDF rỗng trả HTTP 422, DOCX trả HTTP 415. Sau ba lần thử, danh sách tài liệu của tài khoản kiểm thử vẫn rỗng.
- Đối chiếu luồng hỏi đáp với FR-05. Trước khi sửa, câu hỏi ngoài tài liệu trả lời rằng thiếu thông tin nhưng API vẫn gửi hai đoạn truy xuất. Sau khi sửa, API chỉ trả những đoạn có số nguồn hợp lệ xuất hiện trong câu trả lời và bỏ nguồn lặp. Số nguồn giữ nguyên để khớp với nội dung câu trả lời.
- Kiểm tra Chromium với Gemini thật. Lượt đầu của câu hỏi ôn cách quãng không trả trích dẫn. Lượt kiểm lại mở đúng trích dẫn ở trang 2, còn câu hỏi ngoài tài liệu hiện thông báo thiếu thông tin và không có nút mở nguồn. Kết quả thực tế phụ thuộc vào việc Gemini đặt số nguồn đúng định dạng.
- Chạy lại bộ test backend. 62 test đạt với 2 cảnh báo deprecation có sẵn, Ruff đạt.
- Phạm vi demo đã đề xuất dùng PDF. Ghi rõ giới hạn PDF/TXT của bản hiện tại trong phần hướng dẫn sử dụng để tránh nhầm với phạm vi DOCX/PPTX từng xuất hiện ở thiết kế Chương 4.
- Đã chạy lại toàn bộ kịch bản bằng tài khoản mới và lưu [báo cáo cùng sáu ảnh minh chứng](./demo/BAO_CAO_CHAY_DEMO.md). Lượt chạy có quiz 1/5, điểm trung bình 20% sau tải lại và hai mục cần ôn. Câu hỏi trang 2 trả lời đúng nhưng vẫn thiếu số trích dẫn trong lượt này.
- Đã xác minh **Review now** trên Chromium với hai tài liệu Ready. Nút mở Q&A, chỉ chọn PDF gắn với mục cần ôn, điền đúng câu hỏi mẫu và không tự gửi yêu cầu Gemini. [Báo cáo và hai ảnh bổ sung](./demo/BAO_CAO_CHAY_DEMO.md#kiểm-tra-luồng-ôn-lại)
- Đã sửa lần hai để Gemini trả phần trả lời và danh sách nguồn riêng trong cùng một phản hồi. API chỉ chọn các số nguồn tồn tại và loại nguồn lặp. Với Chromium và Gemini thật, câu hỏi lịch ôn mở đúng trang 2 ở 3/3 lượt, kể cả lượt Gemini bỏ số nguồn trong câu văn. Câu hỏi ngoài tài liệu hiện thông báo và không có trích dẫn. Bộ backend 62 test và Ruff đạt. [Kiểm tra trước và sau trong báo cáo demo](./demo/BAO_CAO_CHAY_DEMO.md#kiểm-tra-lại-trích-dẫn-sau-khi-sửa).

## Chuẩn bị bộ nộp ngày 28/11/2026

- Giữ luồng ôn tiếp bằng nút **Review now** đã có. Dùng kết quả kiểm tra thực tế của luồng này trong kịch bản và báo cáo.
- Cập nhật [README của app](../chapter-06-ai-coding-pair-programming/notewise-app/README.md) với đường chạy local, cấu hình cần dùng, quy trình đăng ký rồi đăng nhập và lệnh kiểm thử.
- Chạy lại build, lint, suite Chromium và backend. **62 test backend**, **21 test Chromium của NoteWise**, Ruff, frontend lint và build đều đạt. Audit dependency runtime báo 0 lỗ hổng. Playwright dùng Chromium và bỏ file ví dụ truy cập website ngoài. Docker, checkout sạch trên máy khác và deploy public chưa được kiểm chứng ở lượt này.
- Soạn [bản nháp báo cáo và dàn ý trình bày](./BAO_CAO_DO_AN.md), liên kết ảnh trước và sau chỉnh trích dẫn. Còn chờ đóng góp thực tế của từng thành viên, phiên bản Git nộp và tiêu chí định dạng của lớp.

## Kiểm tra bản ứng viên từ checkout sạch ngày 28/11/2026

- Nhóm chưa chốt phạm vi. Luồng PDF, Q&A có trích dẫn, quiz, điểm đã lưu và **Review now** đã có minh chứng chạy thật từ lượt trước. PRD Chương 3 còn yêu cầu tóm tắt tài liệu, thử lại khi xử lý lỗi, chọn loại câu hỏi, độ khó và chủ đề quiz, cùng khả năng xem lịch sử. App hiện cho chọn số câu, lưu lượt làm và hiện điểm mới nhất cùng thống kê tổng hợp. [Rubric ghi trong kế hoạch học phần](./COURSE_PLAN.md) · [PRD](../NoteWise_Chapter3/docs/3.2-product-requirements.md)
- `npm ci` ban đầu lỗi do lockfile giữ `@emnapi/wasi-threads` ở 1.2.1. Đồng bộ mục này sang 1.2.3, giữ nguyên các dependency trực tiếp. Chỉnh lệnh tạo venv thành `py -3.12 -m venv .venv` vì `py` trên máy mặc định dùng Python 3.14.
- Đối chiếu FR-09 và sửa Analytics. Một chủ đề xuất hiện trong **Topics to review** khi có ít nhất hai câu sai hoặc bỏ trống, tính từ lượt mới nhất của từng quiz. Test backend xác nhận nhóm có một câu sai không xuất hiện, còn nhóm có hai câu chưa đúng vẫn xuất hiện. Kiểm tra Chromium với API giả xác nhận thông báo ngưỡng và **Review now** chọn đúng một tài liệu, điền câu hỏi và chờ người học gửi.
- Bản ứng viên local `ac2a87a` trên nhánh `codex/notewise-cs2028-candidate`. Cài lại từ checkout riêng trên Windows với Python 3.12, Node 24.11.1 và npm 11.6.2. Cài backend từ `requirements.txt`, `npm ci`, build, frontend lint, Ruff đều đạt. **62 test backend** đạt với hai cảnh báo deprecation có sẵn. **21 test Chromium** đạt trên frontend bản build với API giả. `npm audit --omit=dev` báo 0 lỗ hổng.
- FastAPI `/` và `/api/v1/openapi.json` cùng frontend `/login` trả HTTP 200. Đã khởi động lại cụm PostgreSQL local, nhưng `alembic current` từ checkout riêng bị từ chối xác thực. Lượt này chưa xác minh luồng dùng PostgreSQL/Gemini thật, khởi tạo database trống, Docker hoặc chạy trên máy khác. Cấu hình và khóa Gemini vẫn ở local.

## Dọn repo và thêm luồng ôn thi cá nhân hóa ngày 28/11/2026

- Dọn ứng dụng Vite và backend cũ cùng các manifest ở gốc. Bản cũ còn ở mốc local `codex/notewise-legacy` (`9647ff9`). README gốc dẫn đến app Chương 6. Giữ prototype, tài liệu theo chương, dữ liệu local và minh chứng demo.
- Khách mở `/demo`, xem PDF và câu trả lời mẫu có trích dẫn, làm quiz ba câu và xem lời giải sau khi nộp. Next.js xử lý điểm của bài mẫu, không gọi Gemini hoặc lưu tiến độ khách.
- Tài khoản đăng nhập có trang **Courses** để gom tài liệu, đặt ngày thi và số phút học. **Study Plan** lên lịch tối đa bảy ngày, giới hạn theo quỹ thời gian và ngày thi. Người học đọc đúng trang hoặc đoạn nguồn, làm ba câu từ phần đó và xem tối đa sáu kết quả gần nhất. Điểm mới có thể thay đổi ngày và mức ưu tiên của phần vừa luyện.
- Test tích hợp backend dùng database kiểm thử và Gemini giả. Xác nhận lịch của hai hồ sơ khác nhau, giới hạn thời gian, dời phần chưa ôn, quyền truy cập tài liệu và chuyển ưu tiên sau bài luyện. Bản mới cần migration `0006_study_courses` trước khi chạy với PostgreSQL thật.
- Bản ứng viên local `f03075d` trên nhánh `codex/notewise-study-plan`. Checkout riêng cài được backend từ `requirements.txt` và frontend bằng `npm ci`. Build, frontend lint và Ruff đạt. **64 test backend** đạt, với hai cảnh báo deprecation có sẵn. **23 test Chromium** đạt trên frontend bản build, gồm lượt quiz mẫu do Next.js chấm và luồng đọc nguồn rồi tạo bài luyện với API giả. PDF mẫu trả HTTP 200.
- `alembic heads` xác nhận `0006_study_courses` là head. Khi dùng cấu hình local hiện có, `alembic current` bị PostgreSQL từ chối xác thực. Chưa áp dụng migration hay chạy luồng mới với PostgreSQL và Gemini thật. Khóa và cấu hình vẫn ở máy local.

## Khôi phục kết nối local và chạy luồng mới ngày 28/11/2026

- Khôi phục cấu hình từ thông tin local được Windows bảo vệ, giữ database `notewise` tại cổng `55432`. Chạy migration theo yêu cầu người dùng và xác nhận `alembic current` trả `0006_study_courses (head)`. Khởi động lại FastAPI. Cấu hình local vẫn được Git bỏ qua.
- Chromium kết nối API và database thật. Đăng ký quay về màn hình đăng nhập, đăng nhập vào trang chính, tạo môn và mở Study Plan thành công.
- API xử lý PDF mẫu sang Ready với Gemini thật. Tạo môn, gán PDF và đọc đúng trang 2. Q&A trả trích dẫn trang 2. Quiz sinh ba câu từ trang 2 và giữ đáp án đến khi nộp. Lượt nộp kiểm tra đạt 0/3, lưu vào Analytics và lịch sử của trang 2. Study Plan đổi lịch cho phần vừa luyện.
- Lượt chạy thật dùng một tài liệu và tài khoản kiểm thử riêng. Hai hồ sơ học khác nhau đã được đối chiếu bằng test lập lịch. Frontend và backend đang chạy tại cổng 3000 và 8000.

## Nối trang Courses với luồng học ngày 28/11/2026

- Courses hiện tài liệu của môn đang chọn. Tải PDF/TXT từ **Upload to this course** tự gán tài liệu vào môn và quay lại đúng môn. Có thể bổ sung file đã tải, gỡ liên kết, vào Q&A hoặc mở trình tạo quiz đã chọn đúng tài liệu. **Open study plan** dùng môn hiện tại.
- Giữ API upload cũ cho Material Hub. Upload theo môn thêm tham số `course_id` và kiểm tra quyền sở hữu trong giao dịch tạo tài liệu. Bản sửa dùng schema đã có.
- 65 test backend, 24 test Chromium trên bản build, Ruff và frontend lint đạt. Đã kiểm tra với PostgreSQL và Gemini thật. Tải PDF trực tiếp vào môn trả HTTP 201 và tài liệu xuất hiện trong Study Plan mà không cần gán thêm.

## Giao diện Stitch cho app Chương 6 ngày 29/11/2026

- Đã mở [prototype NoteWise trên Google Stitch](https://stitch.google.com/projects/4641196323269393212), đối chiếu Hôm nay, Môn học, Chi tiết môn học và bấm qua cả ba tab. Nút **Bắt đầu ôn** của prototype mở tab Tài liệu. App thật mở thẳng **Kế hoạch ôn** của đúng môn và đánh dấu đúng trang PDF hoặc đoạn TXT cần luyện.
- Frontend dùng màu chàm, nền sáng, Be Vietnam Pro cho nội dung và Inter cho nhãn. Sidebar desktop thu thành thanh điều hướng ba mục trên mobile. Cùng kiểu trình bày và tiếng Việt được áp dụng cho đăng nhập, đăng ký, bài giảng mẫu, kho tài liệu, hỏi đáp, quiz, kết quả và tiến độ.
- **Hôm nay** lấy các mục đến lịch từ FastAPI, ưu tiên phần có tỉ lệ câu chưa đúng cao hơn rồi xét ngày thi khi ngang nhau. Thẻ ưu tiên hiện lý do, thời lượng và kết quả theo phần nếu có. Tài khoản mới có lối tạo môn trực tiếp.
- **Môn học** có tìm theo tên môn hoặc tệp, lọc theo ngày thi và mở chi tiết từng môn. Tab **Tài liệu** cho tải trực tiếp, chuyển tệp có sẵn, gỡ liên kết, hỏi đáp và tạo quiz theo tệp. Trạng thái lấy từ API. Khi xử lý thất bại, nút thử tải lại mở trình chọn tệp để gửi lại.
- Tab **Tiến độ** hiển thị điểm và ngày làm theo trang hoặc đoạn nguồn. Mục **Tiến độ** trên menu mở tổng quan và có liên kết tới từng môn. Kết quả quiz giữ câu chưa đúng, đáp án, lời giải và số trang hoặc đoạn nguồn. Luồng luyện theo phần dùng ba câu theo API hiện có.
- Giữ các đường dẫn dashboard. Liên kết cũ `/dashboard/plan?course=…` chuyển vào tab Kế hoạch ôn. Các địa chỉ `/materials`, `/quiz` và `/analytics` dẫn tới màn hình tương ứng của dashboard. Thay đổi nằm trong frontend và nhật ký này. Nhánh local vẫn là `codex/notewise-ui-prep` tại `4f8b202`. Chưa tạo commit hoặc push GitHub.

| Kiểm tra | Kết quả |
| --- | --- |
| PostgreSQL local và FastAPI | Cụm PostgreSQL được khởi động với tham số cổng `55432`. `alembic current` trả `0006_study_courses (head)`. API cổng `8000` trả HTTP 200 ở trang gốc. |
| `npm.cmd run lint` và `npm.cmd run build` | Đạt. Bản Next.js production phục vụ tại cổng `3000`. |
| Playwright Chromium trên bản production | 25 test đạt, gồm liên kết từ Hôm nay đến đúng phần ở viewport 390 px, trạng thái tài liệu, đường dẫn kế hoạch cũ, bài mẫu và kết quả quiz. Bộ test dùng API giả cho các luồng đăng nhập. |
| Backend `pytest -q` và `ruff check` | 65 test đạt, hai cảnh báo deprecation có sẵn. Ruff đạt. |
| Luồng thật người mới trên Chromium | Đăng ký HTTP 201, đăng nhập HTTP 200, tạo môn HTTP 201. Tải PDF thẳng vào môn trả HTTP 201, tệp chuyển **Sẵn sàng** và giao diện quay về đúng môn. |
| Luồng thật người quay lại trên Chromium | Sau khi tạo thêm môn đối chiếu, đăng xuất rồi đăng nhập, **Bắt đầu ôn** mở đúng môn, tab Kế hoạch ôn, trang 1 và liên kết luyện đúng trang. |
| Hỏi đáp, luyện theo phần và kết quả với Gemini thật | Hỏi đáp HTTP 200 chỉ gửi tệp được chọn và mở trích dẫn trang 2. Tạo bài luyện HTTP 201 cho trang 1, nộp HTTP 200. Giao diện hiện ba lời giải và nguồn, điểm `0/3` xuất hiện trong tab Tiến độ của môn. |

Đã đối chiếu bố cục ở Chromium desktop 1440 px và mobile 390 px. Các lượt chạy thật dùng tài khoản kiểm thử riêng trong database local. Còn cần kiểm tra trên thiết bị mobile thật, Safari và Firefox, cùng kịch bản có nhiều PDF trong cùng môn và lỗi xử lý khi dùng Gemini thật. Báo cáo và slide để phiên sau.

## Chạy NoteWise từ VS Code

- Trên máy demo, mở thư mục gốc NoteWise trong VS Code, bấm `Ctrl+Shift+P`, chọn **Tasks: Run Task** rồi chọn **Chạy NoteWise**. Task kiểm tra PostgreSQL local ở cổng `55432` và chạy FastAPI cùng Next.js trong hai terminal của VS Code khi cần.
- Cấu hình và script nằm trong thư mục `.vscode` local, được Git bỏ qua. Đã chạy thử cả hai lệnh của task. PostgreSQL nhận kết nối và script nhận ra FastAPI, Next.js đang chạy. Chưa chạy lại task từ trạng thái tắt cả ba dịch vụ.

## Tìm môn và hỏi đáp theo môn

- Ô tìm kiếm chỉ so tên môn và hỗ trợ gõ tiếng Việt không dấu. Khi vào hỏi đáp từ một tệp, giao diện mở đúng môn và chọn sẵn tệp đó. Bộ chọn tài liệu chỉ hiện các tệp sẵn sàng trong môn. API kiểm tra quyền sở hữu và từ chối tệp thuộc môn khác.
- Hỏi đáp gửi tối đa sáu lượt gần nhất trong cuộc trò chuyện hiện tại. **Giải thích thêm bằng kiến thức chung** mặc định tắt. Khi bật, phần mở rộng hiện dưới nhãn riêng và API chặn nội dung do mô hình đánh dấu ngoài phạm vi môn. Đường dẫn hỏi đáp cũ có tệp chưa gắn môn vẫn dùng được ở chế độ tài liệu.
- Lint, build, Ruff, 25 test Chromium và 66 test backend đạt. Kiểm tra Chromium bổ sung xác nhận tìm không dấu, ẩn tệp ngoài môn, chế độ mở rộng mặc định tắt và gửi ngữ cảnh ở câu nối tiếp. Test phạm vi, lịch sử và kiểm soát phần kiến thức chung dùng API hoặc Gemini giả. Cần đối chiếu thêm với Gemini thật trên các đề TOPIK dài và câu hỏi chuyển chủ đề.

## Hai cách tạo đề và tổ chức thư viện Quiz

- **AI tạo đề** cho chọn 1–3 PDF sẵn sàng, yêu cầu cùng môn khi chọn nhiều tệp, và nhập tay 5–50 câu. API từ chối kết quả thiếu câu, trùng câu hoặc thiếu nguồn từ một tệp đã chọn. Mỗi câu giữ tên và trang nguồn riêng. Quiz cũ và luyện ba câu theo phần dùng đường dẫn cũ.
- **Nhập đề có sẵn** đọc văn bản PDF đã tải, nhận diện câu đánh số và A/B/C/D, hiện số nhận diện và số bị bỏ qua. Người học có thể sửa, bỏ hoặc bổ sung câu, rồi duyệt đủ đáp án trước khi lưu. PDF scan và câu phụ thuộc hình ảnh nằm ngoài phạm vi bản đầu.
- **Làm lại câu sai** dùng các câu sai hoặc bỏ trống và chấm riêng trong phiên giao diện. Điểm gốc vẫn lưu trong PostgreSQL. Lượt ôn câu sai hiện không được lưu thành lượt nộp mới. Danh sách Quiz gom theo môn rồi theo PDF, với nhóm riêng cho đề nhiều PDF.
- Migration `0007_quiz_exams` mở giới hạn số câu và thêm nguồn riêng cho câu hỏi. Theo AGENTS.md, người phát triển áp dụng migration trước khi khởi động lại app. Các kiểm thử của đợt này dùng database kiểm thử và Gemini giả. Kết quả với PostgreSQL và Gemini thật được ghi ở phần tiếp theo.
- Build, lint, Ruff, 68 test backend và 27 test Chromium trên bản production đạt. Test kiểm tra tạo và chấm 50 câu, đề hai PDF giữ đúng nguồn, lưu đề đã duyệt và làm lại câu sai mà vẫn giữ điểm gốc.

## Kiểm tra bản local và chuẩn bị Railway ngày 29/11/2026

- Khi bắt đầu, cả ba cổng local chưa có tiến trình nghe. Đã chạy hai nhánh của script task **Chạy NoteWise** từ PowerShell. PostgreSQL nghe ở `127.0.0.1:55432`, FastAPI ở cổng 8000 và Next.js ở cổng 3000. `alembic current` trả `0007_quiz_exams (head)`. Trang `/dashboard/quiz` trả HTTP 200 và OpenAPI có cả endpoint xem trước lẫn lưu đề nhập.

| Kiểm tra | Kết quả |
| --- | --- |
| Tạo 50 câu với PostgreSQL và Gemini thật | Hai PDF kiểm thử trong cùng một môn, mỗi tệp 5 trang. API trả 201 sau 16,5 giây, đủ 50 câu và giữ đáp án tới lúc nộp. Cả hai PDF đều có câu hỏi và 50/50 câu có số trang nguồn. Lượt thử lưu 19/50 và API thư viện trả lại điểm. |
| Nhập đề Tư tưởng Hồ Chí Minh do người dùng chọn | PDF 7 trang có khóa đáp án. Bản xem trước nhận đủ 50 câu, 0 câu bỏ qua và 50 đáp án. Lưu và nộp thử bằng khóa đã nhập đạt 50/50. API thư viện trả lại điểm đã lưu. Tệp được xử lý trong bản local và phần văn bản trích xuất đi qua Gemini để tạo embedding. |
| Bố cục khó và thiếu đáp án | PDF mô phỏng có 4 câu đánh số. Parser bỏ qua 1 câu thiếu lựa chọn và 1 câu có thứ tự trích xuất sai vì bố cục hai cột. Hai câu còn lại thiếu khóa đáp án, API trả 422 khi lưu. Sau khi duyệt đáp án, lưu và chấm 2/2 thành công. |
| Gemini trả thiếu câu | Test với Gemini giả xác nhận API thử lại đúng một lần khi thiếu câu và trả 502 nếu vẫn thiếu. API lưu được khi lần thử lại trả đúng số câu. Lượt tạo 50 câu với Gemini thật ở trên thành công. |
| Hỏi đáp TOPIK II với Gemini thật | Đề đọc kỳ 96 có 25 trang và tạo 24 đoạn. Câu về hươu cao cổ và câu nối tiếp về thời gian nghiên cứu đều trích đúng trang PDF 17. Câu lạc chủ đề về làm bánh trả thông báo phạm vi, không kèm nguồn hay kiến thức chung dù người dùng bật chế độ mở rộng. [Đề TOPIK II kỳ 96](https://topik.apnx.org/pdf/96%ED%9A%8C_%EB%AC%B8%EC%A0%9C%EC%A7%80%20TOPIK2_%EC%9D%BD%EA%B8%B0.pdf) |
| Kiểm thử hồi quy | 68 test backend đạt với 3 cảnh báo deprecation của Starlette. Ruff, frontend lint và 27 test Chromium đạt. Chromium chạy trên web local với API giả ở các luồng cần xác thực. |

- Thêm Dockerfile riêng cho FastAPI và Next.js, cùng script tạo hai thư mục mã nguồn tạm từ working tree. Gói thử có 97 tệp, gồm `0007_quiz_exams`, code nhập đề và màn Hôm nay. PDF duy nhất trong gói là PDF mẫu đi kèm app. Cấu hình local, upload, dữ liệu PostgreSQL, dependency cài sẵn và tài liệu dùng để kiểm thử nằm ngoài gói. [Hướng dẫn Railway](../chapter-06-ai-coding-pair-programming/notewise-app/deploy/RAILWAY.md)
- Đã build Next.js standalone từ gói trên Windows. `/login`, `/dashboard/quiz` và PDF mẫu trả HTTP 200, nội dung PDF khớp bản nguồn và JavaScript chứa đúng HTTPS origin đặt lúc build. FastAPI từ gói khởi động với biến thử nghiệm, `alembic heads` trả `0007_quiz_exams` và CORS preflight chấp nhận đúng origin web. Máy chưa có Docker hoặc WSL để kiểm tra image Linux tại local.
- Phương án Railway dùng ba dịch vụ và hai volume, PostgreSQL online mới trên mạng nội bộ, PDF ở `/data/uploads` và bộ thông tin xác thực mới. Free dài hạn có một volume. Trial có tối đa ba volume và $5 tín dụng một lần trong tối đa 30 ngày. Hobby có phí tối thiểu $5/tháng, phần sử dụng vượt $5 tính theo thực tế. Chờ chọn gói, ngân sách và quyền công khai domain. [Giá Railway](https://railway.com/pricing) · [Giới hạn Trial và Free](https://docs.railway.com/pricing/free-plan) · [Giới hạn volume](https://docs.railway.com/volumes/reference)
- Chưa tạo dự án Railway, chưa chạy migration online và chưa có link. Sau khi được duyệt, cần kiểm tra đăng ký, upload, hỏi đáp, tạo và nhập đề, điểm lưu, rồi đọc lại PDF gốc sau khi khởi động lại dịch vụ. Nhánh local vẫn ở `4f8b202` với các thay đổi trong working tree.

## Triển khai thử trên Railway ngày 29/11/2026

- Đã tạo project NoteWise trên Railway Trial theo xác nhận của người dùng. Ba dịch vụ web, API và PostgreSQL/pgvector báo `SUCCESS`. PostgreSQL chỉ nhận kết nối nội bộ và có volume riêng. API có volume PDF tại `/data`. Mã được tải từ gói local, gồm duy nhất PDF mẫu của app.
- Build web lần đầu phát hiện lockfile thiếu dependency phụ trên Linux. Đã đồng bộ lockfile bằng npm 11.19.1 cho Linux x64 và kiểm tra `npm ci --dry-run` với npm local trên Windows. Lần build Linux tiếp theo thành công.
- HTTPS trả 200 cho trang đăng nhập, PDF mẫu, luồng chấm quiz mẫu và OpenAPI. CORS preflight từ origin web trả 200. Lượt đăng ký kiểm thử gặp HTTP 500 vì database mới chưa có bảng `users`. Theo `AGENTS.md`, người phát triển chạy migration đến `0007_quiz_exams`.
- Người phát triển đã chạy migration đến `0007_quiz_exams`. Đăng ký HTTP 201, đăng nhập HTTP 200 và thư viện tài khoản mới rỗng. Sau khi thêm khóa Gemini do người dùng cung cấp, API nhận khóa nhưng Gemini trả 403 vì dự án Google không đủ điều kiện dùng Free Tier. Upload trả 502. Cần khóa mới từ dự án Gemini đủ điều kiện miễn phí trước khi kiểm tra upload, hỏi đáp, tạo và nhập đề, chấm điểm và đọc lại PDF gốc sau khi khởi động lại API. Chưa gửi link cho nhóm.
- Đã dừng ba dịch vụ theo yêu cầu và sau đó khởi động lại trên cùng project với hai volume cũ. Web, API và PostgreSQL đều báo `SUCCESS`. `alembic current` trên Railway vẫn ở `0007_quiz_exams (head)`. Trang đăng nhập, PDF mẫu và đăng ký thử hoạt động. Upload PDF vẫn trả 502 do Gemini từ chối Free Tier cho dự án của khóa đang cài.
- Đã chuyển sang khóa từ dự án Gemini miễn phí và triển khai lại API. Upload PDF mẫu trả 201, hỏi đáp trả một trích dẫn, sinh đủ 5 câu và đọc lại được điểm từ thư viện. PDF đề kiểm thử nhập đủ hai câu với đáp án, chấm 2/2 và xác nhận điểm trực tiếp trong PostgreSQL. Sau khi khởi động lại API, SHA-256 của PDF nhập trên volume vẫn khớp tệp gốc. Ba dịch vụ báo `SUCCESS`.

## Ôn theo bộ đề ngày 29/11/2026

- **Hôm nay** gợi ý bộ đề dựa trên số câu chưa đúng trong lượt làm đầy đủ gần nhất. Ưu tiên môn có ngày thi gần hơn, rồi xét số câu cần ôn. Các bài luyện ba câu theo trang cũ nằm ngoài gợi ý này. Tab **Bộ đề** mở kho đề của môn. Các liên kết Kế hoạch ôn cũ vẫn mở được.
- Mở hoặc làm lại đề đã lưu sẽ xáo thứ tự câu, dùng nguyên nội dung và thứ tự lựa chọn. **Ôn câu sai** lấy câu sai hoặc bỏ trống từ lượt làm đầy đủ đã lưu. Các vòng tiếp theo chỉ giữ câu chưa đúng và chạy trong phiên hiện tại. Điểm đầy đủ vẫn lưu riêng. **Xem nguồn** trong lời giải mở đúng đoạn hoặc trang đã trích xuất khi PDF nguồn còn trong kho.
- Xác nhận API giới hạn lượt làm theo tài khoản và chỉ trả lời giải sau khi có lượt nộp đầy đủ. Build, TypeScript, lint, Ruff, 68 test backend và 29 test Chromium đạt. Không cần migration mới hay gọi Gemini để làm lại đề. Đã tải lại API local với endpoint mới. Bản Railway chưa cập nhật luồng ôn này.

## Demo Kinh tế chính trị ngày 30/11/2026

- Dùng hai PDF tự soạn về **Hàng hóa và tiền tệ**. Bài giảng có hai trang và đề mẫu có năm câu A/B/C/D. Bảng đáp án của đề mẫu cố ý thiếu câu 3, đáp án cần điền là **C · 14.000 đồng**. Đã kiểm tra bản render của cả ba trang và văn bản trích xuất. [Bài giảng mẫu](demo/ktct-bai-giang-hang-hoa-va-tien-te.pdf) · [Đề luyện mẫu](demo/ktct-de-luyen-mau-thieu-dap-an.pdf)
- **Tạo đề bằng Gemini thật.** FastAPI local trả 201 và tạo đủ năm câu. Các đoạn trích của cả năm câu khớp với văn bản ở số trang đã lưu. Trên Chromium, gắn cờ câu 4 khi để trống, chuyển câu và quay lại thấy cờ vẫn còn. Khi cố ý chọn sai câu 2 và bỏ trống câu 4, kết quả là 3/5. Nút ôn lại chỉ mở đúng hai câu này. Tải lại kết quả vẫn thấy 3/5.
- **Kiểm tra nguồn.** Trên màn kết quả, nút Xem nguồn của bài tính tiền thừa mở một đoạn ngắn ở **Trang 2**. Đoạn trích đủ để đối chiếu đáp án 14.000 đồng. Đã mở và ẩn lại trên Chromium. Lượt sinh này dùng lại số liệu có trong bài giảng và mỗi câu có một đoạn nguồn.
- **Nhập đề PDF.** Lần tải đầu trả 502 ở bước embedding. Thử lại tải thành công. App nhận diện đủ năm câu, bỏ qua 0 và chỉ để trống đáp án câu 3. Khi bấm lưu, kiểm tra bắt buộc của trình duyệt đưa tiêu điểm về ô đáp án câu 3. Sau khi chọn C, đề lưu được, chấm đúng 5/5 và hiển thị điểm trong Kho đề.
- Hai luồng chạy với tài khoản kiểm thử riêng trên app local, FastAPI, PostgreSQL và Gemini thật. Phần cảnh báo riêng trong ứng dụng khi thiếu đáp án, câu vận dụng dùng dữ kiện mới và câu cần dẫn nhiều trang chưa được xác nhận trong lượt demo này.

## Nhật ký sử dụng AI

| Ngày | Bối cảnh và yêu cầu gửi AI | Kết quả cần đối chiếu | Kiểm chứng hoặc quyết định |
| --- | --- | --- | --- |
| 28/11/2026 | Rà soát đề cương, Drive và repo, cập nhật bản mới nhất, chạy thử ở Windows, ghi bối cảnh cho chat mới. Chưa phát triển tính năng. | Bản tóm tắt rubric, phạm vi demo đề xuất và tình trạng app Chương 6. | Đối chiếu mục 6/10 của đề cương, hướng dẫn Mini Capstone trong Drive, Git, HTTP, pytest, Playwright, lint và build. Phạm vi demo đang chờ nhóm chốt. |
| 28/11/2026 | Bắt đầu Chặng 1, đưa app Chương 6 từ màn hình đăng nhập vào dashboard và sửa lỗi build. | Môi trường PostgreSQL local riêng, thay đổi dependency và trợ giúp test. | Kiểm tra migration và extension trực tiếp, chạy Chromium với đăng nhập thật và chạy lại build, lint và các bộ test. |
| 28/11/2026 | Sửa trích dẫn để đoạn truy xuất chỉ xuất hiện khi Gemini dẫn nguồn. | Lần đầu lọc theo số trong câu văn. Lần sau yêu cầu phần trả lời và danh sách số nguồn riêng. | Lượt chạy thật ghi nhận Gemini bỏ số nguồn trong câu văn. Kiểm tra lại 3 lượt sau khi sửa, đối chiếu đúng trang và giữ ảnh trước/sau. |
| 28/11/2026 | Đối chiếu phần code với yêu cầu học phần và thử cài từ checkout sạch. | Sửa lockfile và ngưỡng nhận diện chủ đề cần ôn theo FR-09. | Cài dependency từ đầu, chạy lại backend, build, lint và Chromium. Ghi riêng trạng thái kết nối PostgreSQL của checkout này. |

Với các phiên sau, ghi prompt hoặc liên kết tới prompt, đầu ra AI, phần nhóm sửa hoặc quyết định, phép kiểm chứng và người phụ trách. Nếu có hai phiên bản prompt, giữ phần thay đổi khiến kết quả khác đi để dùng làm minh chứng CLO2.


## Cải tiến sau phản hồi trên bản local ngày 10/12/2026

- Bổ sung OCR Tesseract tiếng Việt/Anh cho các trang PDF chỉ có ảnh, cùng hỗ trợ tải DOCX và TXT UTF-8 trong luồng tạo đề. PDF Toán 11 trích được chữ ở 27/27 trang sau OCR, tạo 43 đoạn. Công thức vẫn có lỗi nhận dạng.
- Điều hướng có lối vào trực tiếp Tài liệu, Hỏi đáp AI và Kho đề. Quiz tải tài liệu theo môn đã chọn. Hỏi đáp dùng lại tài liệu đã tải, có bộ lọc theo môn.
- Hôm nay phân biệt chưa nộp, cần ôn, làm đúng hết và đã ôn xong. Môn đã qua ngày thi vẫn xuất hiện sau các môn ưu tiên. Kết quả quiz mở PDF theo số trang. Đăng ký chấp nhận tối thiểu sáu ký tự. Nút sáng tối ghi nhớ lựa chọn.
- Trên Windows, cài Tesseract cùng dữ liệu `eng.traineddata` và `vie.traineddata`. Có thể đặt hai tệp tại `%LOCALAPPDATA%\NoteWiseLocal\tessdata` hoặc chỉ định `TESSDATA_PREFIX`. Backend cần cài lại dependencies từ `requirements.txt` sau khi lấy bản sửa. Dockerfile backend cài sẵn gói OCR và tiếng Việt. Không có migration mới.
- Xem thứ tự thao tác, các mục bộ nộp và kết quả kiểm tra tại [rà soát CS2028](./CS2028_AUDIT.md).

- Chromium với API thật xác nhận tải PDF Toán 11, DOCX và TXT thử trả 201. PDF mẫu tải từ Quiz hiện trong đúng môn và dùng lại được ở Hỏi đáp AI. Gemini trả một trích dẫn và tạo đủ năm câu trong lượt thành công. Nộp 2/5 làm Hôm nay hiện ba câu sai. Xem bảng trong audit để phân biệt kết quả này với các lượt Gemini quá tải.
- Luồng thật kết thúc ở trạng thái **Đã ôn xong các câu sai** sau khi nộp 2/5 và làm lại đúng cả 3 câu. Backend 73 test, Ruff, ESLint, TypeScript và 35 test Chromium của NoteWise đạt. Test Hôm nay trên mobile cũng đạt sau khi bổ sung bước xác nhận hoàn thành.
