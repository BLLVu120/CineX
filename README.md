# CineX

**CineX** là website đặt vé xem phim trực tuyến: chọn suất, chọn ghế, thêm bắp nước, áp mã giảm giá và thanh toán qua VNPay (sandbox).

- **BE**: ASP.NET Core 8 Web API, Clean Architecture 4 lớp, EF Core + PostgreSQL, xác thực JWT.
- **FE**: React 18 + TypeScript + Vite + Tailwind CSS, gọi API bằng axios + TanStack Query.

BE và FE là hai ứng dụng độc lập: BE chỉ phục vụ API (`/api/...`) và ảnh (`/img/...`), toàn bộ giao diện (HTML/CSS/JS) nằm ở FE.

## Cấu trúc thư mục

```
├── BE/
│   ├── CineX.slnx               # Solution (mở bằng Visual Studio 2022 17.13+ / Rider / dotnet CLI)
│   ├── Database/
│   │   ├── Cinema.sql                  # Tạo database + bảng + 4 vai trò
│   │   └── SeedData.sql                # Dữ liệu mẫu (tùy chọn)
│   └── src/
│       ├── CineX.Domain/        # Entity, hằng số trạng thái/vai trò, bảng giá ghế
│       ├── CineX.Application/   # DTO, interface dịch vụ, quy tắc nghiệp vụ thuần
│       ├── CineX.Infrastructure/# EF Core (CinemaDbContext), JWT, BCrypt, VNPay, SMTP, lưu ảnh
│       └── CineX.API/           # Controller mỏng, middleware, cấu hình, wwwroot/img
└── FE/
    ├── src/
    │   ├── components/                 # ui/ (Button, Dialog, ...) + component theo nghiệp vụ
    │   ├── config/  contexts/  hooks/
    │   ├── layouts/                    # PublicLayout, AuthLayout, AppLayout (sidebar quản lý)
    │   ├── models/                     # Kiểu dữ liệu khớp DTO của API
    │   ├── pages/<tính-năng>/          # Mỗi tính năng một thư mục (+ schemas.ts cho form)
    │   ├── routes/                     # router, ProtectedRoute, RoleRoute, navConfig, roleHome
    │   ├── services/                   # apiClient, apiError, endpoints.ts, *Api.ts, queryKeys
    │   └── utils/
    ├── tailwind.config.ts              # Design token (màu, font, bo góc)
    └── vite.config.ts                  # Proxy /api và /img sang BE khi dev
```

## Yêu cầu

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js](https://nodejs.org/) 20.19+ hoặc 22.12+ (đã thử với bản 24)
- [PostgreSQL](https://www.postgresql.org/download/) 13 trở lên (đã thử với bản 18)

## 1. Tạo database

Chạy từ thư mục gốc của dự án:

```bash
psql -U postgres -f BE/Database/Cinema.sql      # tạo database cinex + bảng + vai trò
psql -U postgres -d cinex -f BE/Database/SeedData.sql   # (tùy chọn) dữ liệu mẫu
```

Trên Windows, nếu `psql` chưa có trong PATH, dùng `& "C:\Program Files\PostgreSQL\18\bin\psql.exe" ...`.

Nếu dùng pgAdmin/DBeaver: tạo database `cinex` (UTF8), rồi chạy phần script `Cinema.sql` **từ lệnh `CREATE TABLE` đầu tiên trở xuống** (bỏ `CREATE DATABASE` và `\connect`, đó là lệnh của psql), sau đó chạy `SeedData.sql`.

### Dữ liệu mẫu (SeedData.sql)

Gồm 16 phim (11 đang chiếu, 5 sắp chiếu), 2 rạp / 4 phòng, lịch chiếu 7 ngày tới, bắp nước, mã giảm giá (`WELCOME10`, `CINEFAN20` đang áp dụng) và lịch sử đặt vé 3 tháng gần nhất để dashboard có số liệu. Lịch chiếu tính theo ngày chạy script, nên chạy lại script khi muốn làm mới dữ liệu.

Đăng nhập bằng **email** (không phân biệt hoa thường). Mọi tài khoản mẫu dùng chung mật khẩu **`Demo@123`**:

| Email                   | Vai trò                    | Trang sau khi đăng nhập |
|-------------------------|----------------------------|-------------------------|
| `admin@cinex.local`     | Admin (quản trị hệ thống)  | `/dashboard`            |
| `owner@cinex.local`     | Owner (chủ rạp)            | `/dashboard`            |
| `staff@cinex.local`     | Staff (nhân viên soát vé)  | `/staff/check-in`       |
| `khachhang@cinex.local` | Customer (khách hàng)      | `/`                     |

Không dùng SeedData? Hãy đăng ký tài khoản ở `/register` rồi nâng quyền: `UPDATE "User" SET "RoleID" = 1 WHERE "Email" = 'email_cua_ban';` (1 Admin, 2 Customer, 3 Owner, 4 Staff).

## 2. Cấu hình BE

Cấu hình nằm ở [BE/src/CineX.API/appsettings.json](BE/src/CineX.API/appsettings.json). Không commit mật khẩu/khóa thật: hãy lưu bằng User Secrets (chỉ trên máy bạn):

```bash
cd BE/src/CineX.API
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=cinex;Username=postgres;Password=MAT_KHAU"
dotnet user-secrets set "Jwt:SigningKey" "chuoi-ngau-nhien-dai-it-nhat-32-ky-tu"   # bắt buộc ngoài môi trường Development
dotnet user-secrets set "VNPay:TmnCode" "MA_WEBSITE_SANDBOX"
dotnet user-secrets set "VNPay:HashSecret" "CHUOI_BI_MAT_SANDBOX"
dotnet user-secrets set "SmtpSettings:Username" "tai_khoan@gmail.com"
dotnet user-secrets set "SmtpSettings:Password" "APP_PASSWORD_GMAIL"
dotnet user-secrets set "SmtpSettings:SenderEmail" "tai_khoan@gmail.com"
```

Trong repo, các khóa trên được **để trống có chủ đích**. Thiếu `VNPay:TmnCode`/`HashSecret` thì bước thanh toán báo "cổng VNPay chưa cấu hình"; thiếu cấu hình SMTP thì hệ thống chỉ bỏ qua việc gửi email. Tài khoản VNPay sandbox đăng ký miễn phí tại [sandbox.vnpayment.vn](https://sandbox.vnpayment.vn/devreg/).

| Mục | Ý nghĩa |
|-----|---------|
| `ConnectionStrings:DefaultConnection` | Chuỗi kết nối PostgreSQL. |
| `Jwt:SigningKey` | Khóa ký JWT, **tối thiểu 32 ký tự**. Môi trường Development đã có khóa dev trong `appsettings.Development.json`; các môi trường khác bắt buộc phải đặt, nếu không API sẽ không khởi động. |
| `Jwt:ExpiresMinutes` | Thời hạn đăng nhập (mặc định 480 phút). |
| `Cors:AllowedOrigins` | Các origin FE được gọi API khi FE và BE khác địa chỉ (ví dụ `["https://cinex.example.com"]`). Khi dev qua proxy của Vite thì để trống. |
| `VNPay` | Thông tin cổng VNPay sandbox. `ReturnUrl` phải trỏ tới trang `/payment/result` của FE (mặc định `http://localhost:5173/payment/result`). |
| `SmtpSettings` | Gmail + App Password để gửi email xác nhận vé / tài khoản mới. Để trống `Server` thì bỏ qua việc gửi email. |

**Cách khác: file `.env`.** Copy [BE/src/CineX.API/.env.example](BE/src/CineX.API/.env.example) thành `.env` cùng thư mục rồi điền giá trị; API tự nạp file này khi khởi động. Tên biến dùng `__` thay cho `:` (ví dụ `Jwt__SigningKey`). Thứ tự ưu tiên: biến môi trường hệ thống > `.env` > User Secrets > `appsettings.json`; dòng để trống trong `.env` không ghi đè giá trị ở các nguồn sau. File `.env` đã nằm trong `.gitignore`.

FE có file tương tự: [FE/.env.example](FE/.env.example) (`VITE_API_BASE_URL`, `VITE_PROXY_TARGET`).

## 3. Chạy dự án

**Terminal 1: BE**

```bash
dotnet run --project BE/src/CineX.API --launch-profile http
```

API chạy tại `http://localhost:5019`, Swagger tại `http://localhost:5019/swagger`.

**Terminal 2: FE**

```bash
cd FE
npm install      # lần đầu
npm run dev
```

Mở **`http://localhost:5173`**. Vite chuyển tiếp `/api` và `/img` sang `http://localhost:5019`; nếu BE chạy ở địa chỉ khác, tạo file `FE/.env.local` với `VITE_PROXY_TARGET=http://dia-chi-be` (xem `FE/.env.example`).

**Visual Studio:** mở `BE/CineX.slnx`, chọn `CineX.API` làm startup project và nhấn F5; FE vẫn chạy bằng `npm run dev`.

### Build FE để triển khai

```bash
cd FE
VITE_API_BASE_URL=https://api.cinex.example.com npm run build   # kết quả trong FE/dist
```

`FE/dist` là site tĩnh, đặt lên bất kỳ web server nào (Nginx, Netlify, ...) với cấu hình chuyển mọi đường dẫn về `index.html`. Nhớ thêm origin của FE vào `Cors:AllowedOrigins` và cập nhật `VNPay:ReturnUrl` ở BE.

## Chức năng theo vai trò

| Vai trò | Chức năng |
|---------|-----------|
| Khách | Xem phim đang/sắp chiếu, tìm kiếm, lọc thể loại, xem trailer, lịch chiếu 7 ngày, đánh giá. |
| Customer | Đặt vé (chọn ghế → bắp nước → mã giảm giá → VNPay), vé của tôi, vé điện tử, đánh giá phim đã xem, sửa hồ sơ, đổi mật khẩu. |
| Staff | Soát vé theo mã (mở từ 60 phút trước giờ chiếu), thống kê trong ngày. |
| Owner | Dashboard doanh thu, rạp & phòng chiếu (tạo phòng theo hàng ghế, bật/tắt ghế), lịch chiếu theo tuần (tự lấp đầy ngày), bắp nước, mã giảm giá, soát vé. |
| Admin | Mọi quyền của Owner, cộng thêm quản lý người dùng và quản lý phim. |

## Lưu ý khi dùng PostgreSQL

- Tên bảng/cột đặt trong nháy kép để giữ hoa/thường: `SELECT * FROM "User" WHERE "ID" = 1;`.
- Cột ngày giờ dùng `timestamp without time zone`, lưu theo giờ máy chủ (bật `Npgsql.EnableLegacyTimestampBehavior` trong `Program.cs`).

## Xử lý lỗi thường gặp

| Lỗi | Nguyên nhân / cách xử lý |
|-----|--------------------------|
| `password authentication failed for user "postgres"` | Sai mật khẩu trong chuỗi kết nối. |
| `database "cinex" does not exist` | Chưa chạy `Cinema.sql` (bước 1). |
| API không khởi động, báo lỗi `Jwt:SigningKey` | Chưa đặt khóa JWT (≥ 32 ký tự) cho môi trường đang chạy. |
| FE báo "Không kết nối được máy chủ" | BE chưa chạy hoặc không ở cổng 5019 (xem `VITE_PROXY_TARGET`). |
| Thanh toán báo cổng VNPay chưa cấu hình | Thiếu `VNPay:TmnCode` / `HashSecret` / `BaseUrl`. |
| Thanh toán xong quay về trang lỗi 404 | `VNPay:ReturnUrl` không trỏ đúng địa chỉ FE `/payment/result`. |
| Trang chi tiết phim không có suất chiếu | Dữ liệu mẫu đã cũ: chạy lại `SeedData.sql` hoặc thêm suất ở trang Lịch chiếu. |
