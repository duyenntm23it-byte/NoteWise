# Triển khai NoteWise trên Railway

Chạy ba dịch vụ trong cùng một project và một môi trường. Trình duyệt mở
`web` và gửi yêu cầu HTTPS đến `api`. FastAPI dùng mạng nội bộ Railway để
kết nối `pgvector`. Gắn volume riêng cho cơ sở dữ liệu và PDF.

## Tạo gói mã nguồn tại local

Từ thư mục `notewise-app`, dùng PowerShell với Git và Python 3.12.

```powershell
$stage = py -3.12 deploy/stage_railway.py
Get-ChildItem -LiteralPath $stage -Recurse -Force -File
```

Script tạo một vùng tạm với hai thư mục `frontend` và `backend` cho dịch vụ
`web` và `api`. Script đọc mã nguồn trong working tree, gồm các tệp mới được
Git nhận diện, và kiểm tra đường dẫn trước khi sao chép. Danh sách cho phép
giới hạn gói vào mã ứng dụng, migration, cấu hình build và PDF mẫu đi kèm ở
`frontend/public/demo/`. Các tệp `.env*`, khóa, dữ liệu PostgreSQL, thư mục
upload, `.venv`, `node_modules`, build cache và tài liệu kiểm thử nằm ngoài gói.
Tạo thư mục tạm mới ngay trước mỗi lần triển khai.

## Dịch vụ và biến môi trường

Sau khi chủ dự án duyệt chi phí, tạo dự án riêng trong Railway. Dùng image
`pgvector/pgvector:pg16` đã khai báo trong Docker Compose của dự án. Tạo hai
dịch vụ rỗng tên `api` và `web` để nhận gói local. Giữ Root Directory của
cả hai ở mặc định, vì mỗi gói đã có Dockerfile ở gốc.

| Dịch vụ | Thiết lập |
| --- | --- |
| `pgvector` | Gắn volume tại `/var/lib/postgresql/data`. Đặt `POSTGRES_DB=notewise`, `POSTGRES_USER=notewise`, `POSTGRES_PASSWORD` mới, ngẫu nhiên, chỉ gồm ký tự an toàn trong URL. Dùng cổng nội bộ `5432`. Giữ dịch vụ trong mạng nội bộ và để TCP Proxy tắt. |
| `api` | Gắn volume tại `/data` trước lần khởi động đầu. Đặt `PORT=8000`, `APP_ENV=production`, `DOCUMENT_STORAGE_PATH=/data/uploads`. Đặt `SECRET_KEY` mới và ngẫu nhiên, dài ít nhất 32 ký tự, và `GOOGLE_API_KEY` mới riêng cho online. Giữ một replica. Đặt healthcheck `/`. |
| `web` | Đặt `PORT=3000`, healthcheck `/login`. Đặt `NEXT_PUBLIC_API_URL` là origin HTTPS của `api` trước khi build, ví dụ `https://notewise-api.example`. Origin chỉ gồm giao thức, tên miền và cổng (nếu có). Khi đổi origin, build lại web để trình duyệt nhận URL mới. |

Ở `api`, đặt `DATABASE_URL` bằng tham chiếu biến Railway sau.

```text
postgresql+asyncpg://notewise:${{pgvector.POSTGRES_PASSWORD}}@${{pgvector.RAILWAY_PRIVATE_DOMAIN}}:5432/notewise
```

Đặt `CORS_ORIGINS=[]` khi khởi tạo riêng tư. Sau khi được duyệt công khai,
tạo domain HTTPS cho web và API, rồi đổi `CORS_ORIGINS` thành mảng JSON chứa
đúng origin của web, ví dụ `["https://notewise-web.example"]`. Next.js dùng
biến URL API khi build. FastAPI nhận CORS, chuỗi kết nối và thông tin xác thực
khi chạy. Nhập thông tin mới ngay trong phần Variables của Railway.

[Volume Railway](https://docs.railway.com/volumes) ·
[Biến tham chiếu](https://docs.railway.com/variables/reference) ·
[Biến build Docker](https://docs.railway.com/builds/dockerfiles)

## Thứ tự triển khai

1. Xác nhận `pgvector` đã khởi động với volume trống. Từ gói mới đã kiểm tra,
   đưa `api` lên đúng project và môi trường. Để domain công khai tắt trong
   lúc khởi tạo schema.

   ```powershell
   railway up (Join-Path $stage 'backend') --path-as-root --project <PROJECT_ID> --environment <ENVIRONMENT> --service api
   ```

2. Theo `AGENTS.md`, người phát triển mở shell trên dịch vụ `api` bằng
   Railway SSH và chạy lần lượt các lệnh sau trong `/app`. Image có sẵn
   Alembic. Migration bật extension `vector` và khởi tạo schema trên database
   online mới. Healthcheck `/` chỉ xác nhận tiến trình HTTP.

   ```sh
   python -m alembic heads
   python -m alembic upgrade head
   python -m alembic current
   ```

   Kiểm tra kết quả là `0009_quiz_courses (head)`. Trên `pgvector`, kiểm tra
   `SELECT extversion FROM pg_extension WHERE extname = 'vector';` và xác nhận
   dữ liệu người dùng trống trước lần thử đầu tiên.

3. Khi được phép công khai, tạo domain của hai dịch vụ ở đúng cổng, áp dụng
   CORS của `api`, rồi build và triển khai `web` với HTTPS origin của API.

   ```powershell
   railway up (Join-Path $stage 'frontend') --path-as-root --project <PROJECT_ID> --environment <ENVIRONMENT> --service web
   ```

[Triển khai thư mục bằng CLI](https://docs.railway.com/cli/up) ·
[SSH vào dịch vụ](https://docs.railway.com/cli/ssh)

## Cập nhật dự án đã có dữ liệu

- Giữ nguyên dịch vụ PostgreSQL và hai volume hiện tại. Kiểm tra bản sao lưu
  trước khi nâng cấp schema. Với bản ở `0007_quiz_exams`, lần cập nhật này
  thêm cột trích dẫn và gắn các bộ đề cũ vào môn của tài liệu nguồn khi có.
- Người phát triển có thể cấu hình `python -m alembic upgrade head` làm
  Pre-Deploy Command của `api`. Lệnh dùng PostgreSQL qua mạng nội bộ và
  chỉ cập nhật schema, nên không cần mount volume PDF trong bước pre-deploy.
  Sau khi triển khai API, kiểm tra `alembic current` rồi triển khai bản web.
- Kiểm tra mở lại bộ đề, điểm và PDF cũ trước khi thử một lượt tạo đề mới.

[Railway Pre-Deploy Command](https://docs.railway.com/deployments/pre-deploy-command)

## Xác nhận online trước khi bàn giao link

- Dùng trình duyệt từ thiết bị hoặc mạng khác. Thử bài mẫu khi chưa đăng nhập,
  sau đó đăng ký, đăng nhập và kiểm tra tài khoản mới có thư viện trống.
- Tạo môn và tải PDF kiểm thử mới. Kiểm tra tệp sẵn sàng, hỏi đáp có trích
  dẫn và mở đúng trang nguồn. Tạo đề AI, nhập đề PDF, nộp bài và tải lại
  trang để đối chiếu điểm đã lưu.
- Sau khi khởi động lại `api`, dùng lại chính PDF đề đã tải để mở xem trước
  nhập đề. Tác vụ này đọc lại tệp gốc trên volume. Kiểm tra điểm đã lưu sau
  khi khởi động lại PostgreSQL và thử lại từ link với máy local tắt.
