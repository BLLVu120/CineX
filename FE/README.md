# CineX Web (FE)

Giao diện đặt vé xem phim cho `CineX.API`: React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, axios, react-hook-form + zod, lucide-react, sonner.

## Chạy

```bash
npm install
npm run dev        # http://localhost:5173, proxy /api và /img sang http://localhost:5019
```

| Lệnh                | Việc làm                                        |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Chạy dev server.                                |
| `npm run build`     | Kiểm tra kiểu (`tsc -b`) rồi build vào `dist/`. |
| `npm run typecheck` | Chỉ kiểm tra kiểu.                              |
| `npm run lint`      | ESLint, không chấp nhận cảnh báo.               |
| `npm run format`    | Prettier.                                       |

## Biến môi trường (`.env.local`, xem `.env.example`)

| Biến                | Ý nghĩa                                                          |
| ------------------- | ---------------------------------------------------------------- |
| `VITE_API_BASE_URL` | Gốc API khi FE và BE khác địa chỉ (bản build). Để trống khi dev. |
| `VITE_PROXY_TARGET` | Địa chỉ BE cho proxy lúc dev (mặc định `http://localhost:5019`). |

## Bản đồ trang

| Đường dẫn                              | Vai trò             | Trang                                                            |
| -------------------------------------- | ------------------- | ---------------------------------------------------------------- |
| `/`, `/movies`, `/movies/:id`          | Mọi người           | Trang chủ, danh sách phim, chi tiết + lịch chiếu + đánh giá      |
| `/login`, `/register`                  | Khách               | Đăng nhập, đăng ký                                               |
| `/booking/:showtimeId`                 | Đã đăng nhập        | Chọn ghế → bắp nước → mã giảm giá → VNPay                        |
| `/payment/result`                      | Đã đăng nhập        | VNPay chuyển về, BE kiểm tra chữ ký và xuất vé                   |
| `/tickets`, `/tickets/:id`, `/profile` | Đã đăng nhập        | Vé của tôi, vé điện tử, tài khoản                                |
| `/dashboard`, `/manage/*`              | Owner, Admin        | Doanh thu, rạp/phòng/ghế, lịch chiếu tuần, bắp nước, mã giảm giá |
| `/admin/users`, `/admin/movies`        | Admin               | Người dùng, phim                                                 |
| `/staff/check-in`                      | Staff, Owner, Admin | Soát vé                                                          |
