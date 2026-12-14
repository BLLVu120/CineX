# Quy ước FE (CineX)

- **API**: mọi đường dẫn nằm trong `src/services/endpoints.ts`; mỗi nhóm có `*Api.ts` dùng `apiClient`. Không gọi `axios`/`fetch` trực tiếp trong component.
- **Kiểu dữ liệu**: `src/models/types.ts` phải khớp DTO của BE (`BE/src/CineX.Application/**/Dtos`). Sửa DTO ở BE thì sửa ở đây.
- **Lỗi**: service luôn ném `ApiError` (`services/apiError.ts`, đọc ProblemDetails của BE: `detail`, `code`, `errors`). Form dùng `applyFieldErrors` để gắn lỗi theo trường, còn lại `toast.error(errorMessage(e))`.
- **Dữ liệu từ server**: TanStack Query, key lấy từ `services/queryKeys.ts`. Sau khi ghi thì `invalidateQueries` theo tiền tố.
- **Chữ hiển thị**: viết thẳng tiếng Việt trong component (dự án một ngôn ngữ, không dùng i18n). Nhãn dùng chung ở nhiều nơi đặt cạnh kiểu dữ liệu tương ứng, vd `ROLE_LABELS` trong `models/roles.ts`; bảng nhãn chỉ dùng trong một file đặt thành hằng số đầu file.
- **Form**: react-hook-form + zod; schema đặt trong `pages/<tính-năng>/schemas.ts` và bám theo ràng buộc ở DTO của BE.
- **Giao diện**: chỉ dùng token trong `tailwind.config.ts` (primary, surface, ink, muted, gold, ...), không viết mã màu trực tiếp; component dùng chung ở `components/ui`.
- **Màu**: giao diện chỉ có chế độ tối; giá trị màu của token nằm trong biến CSS ở `src/index.css` (`:root`). Lớp phủ mờ dùng token `contrast` (vd `bg-contrast/5`, `ring-contrast/10`); lớp tối phủ lên nội dung (nền dialog, ảnh, video) dùng `scrim`; chữ trên nền `primary` dùng `text-primary-foreground`; màu phân biệt theo đối tượng (phim trên lịch chiếu, avatar) dùng `series-1..5`.
- **Phân quyền**: route khai báo trong `routes/router.tsx` với `ProtectedRoute`/`RoleRoute`; menu quản lý ở `routes/navConfig.ts`. BE vẫn là nơi kiểm tra quyền cuối cùng.
- **Không có dữ liệu giả** lúc chạy: mọi số liệu lấy từ API.
- Trước khi xong việc: `npm run lint` và `npm run build` phải sạch.
