# Tiến độ và minh chứng kiểm tra NoteWise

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

## Nhật ký sử dụng AI

| Ngày | Bối cảnh và yêu cầu gửi AI | Kết quả cần đối chiếu | Kiểm chứng hoặc quyết định |
| --- | --- | --- | --- |
| 28/11/2026 | Rà soát đề cương, Drive và repo, cập nhật bản mới nhất, chạy thử ở Windows, ghi bối cảnh cho chat mới. Chưa phát triển tính năng. | Bản tóm tắt rubric, phạm vi demo đề xuất và tình trạng app Chương 6. | Đối chiếu mục 6/10 của đề cương, hướng dẫn Mini Capstone trong Drive, Git, HTTP, pytest, Playwright, lint và build. Phạm vi demo đang chờ nhóm chốt. |
| 28/11/2026 | Bắt đầu Chặng 1, đưa app Chương 6 từ màn hình đăng nhập vào dashboard và sửa lỗi build. | Môi trường PostgreSQL local riêng, thay đổi dependency và trợ giúp test. | Kiểm tra migration và extension trực tiếp, chạy Chromium với đăng nhập thật và chạy lại build, lint và các bộ test. |
| 28/11/2026 | Sửa trích dẫn để đoạn truy xuất chỉ xuất hiện khi Gemini dẫn nguồn. | Lần đầu lọc theo số trong câu văn. Lần sau yêu cầu phần trả lời và danh sách số nguồn riêng. | Lượt chạy thật ghi nhận Gemini bỏ số nguồn trong câu văn. Kiểm tra lại 3 lượt sau khi sửa, đối chiếu đúng trang và giữ ảnh trước/sau. |
| 28/11/2026 | Đối chiếu phần code với yêu cầu học phần và thử cài từ checkout sạch. | Sửa lockfile và ngưỡng nhận diện chủ đề cần ôn theo FR-09. | Cài dependency từ đầu, chạy lại backend, build, lint và Chromium. Ghi riêng trạng thái kết nối PostgreSQL của checkout này. |

Với các phiên sau, ghi prompt hoặc liên kết tới prompt, đầu ra AI, phần nhóm sửa hoặc quyết định, phép kiểm chứng và người phụ trách. Nếu có hai phiên bản prompt, giữ phần thay đổi khiến kết quả khác đi để dùng làm minh chứng CLO2.
