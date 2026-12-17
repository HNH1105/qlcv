# Thông báo chạy chữ (dải chữ đỏ) – QLCV + trang công khai

Admin soạn thông báo trong **QLCV → Quản trị → Thông báo chạy chữ** (`/thong-bao-chay`).
Dải chữ đỏ chạy ngay dưới thanh đầu trang của QLCV và/hoặc trang công khai `sytvl.pages.dev`.

## Tính năng

| Mục | Cách hoạt động |
|---|---|
| Nhiều thông báo | Được tạo nhiều bài. Các bài đang hiện nối tiếp nhau trên cùng một dải, cách nhau bằng dấu •. Thứ tự đổi bằng nút ↑ ↓. Trước mắt chỉ cần bật 1 bài. |
| Hẹn giờ | "Từ" và "Đến" theo giờ Việt Nam, để trống là không giới hạn. Đến giờ thì tự hiện, hết giờ thì tự ẩn, không cần bấm gì. Nút "Chỉ hôm nay" điền nhanh 00:00 → 23:59 hôm nay. |
| Mức | **Thường**: nền hồng nhạt, chữ đỏ. **Khẩn**: cả dải nền đỏ chữ trắng, có nhãn KHẨN. |
| Tốc độ | Chậm, Vừa, Nhanh. Câu dài hay ngắn thì tốc độ đọc vẫn như nhau. |
| Link | Không bắt buộc, chỉ nhận link `https://`. Bấm vào chữ sẽ mở link ở tab mới. |
| Hiện ở đâu | Tick **QLCV** và/hoặc **Trang công khai tài liệu** (phải chọn ít nhất 1). |
| Ai thấy (QLCV) | **Tất cả phòng**, hoặc chỉ những phòng được chọn. Trang công khai thì ai vào cũng thấy. |
| Bật/Tắt | Tắt để giữ bài lại mà không hiện. Xoá là xoá hẳn. |
| Nút ẩn | Không có, dải luôn hiện. Rê chuột lên thì chữ dừng để đọc. Máy bật "giảm chuyển động" thì chữ đứng yên và xuống dòng. |

Sau khi lưu:
- **Admin** thấy ngay trên QLCV.
- **Người khác đang mở QLCV** thấy khi tải lại trang (F5) hoặc mở lại QLCV. Lý do: khi chuyển menu, phần khung trang không tải lại, nên cũng nhẹ hơn. Thông báo hẹn giờ đã lưu từ trước thì vẫn tự hiện, tự ẩn đúng giờ.
- **Trang công khai** chậm tối đa khoảng 1–2 phút, do lưu đệm.

## Các file

**QLCV**
- `prisma/schema.prisma`: thêm ở cuối file 2 enum `MucThongBaoChay`, `TocDoThongBaoChay` và model `ThongBaoChay`.
- `prisma/migrations/20261216230000_thong_bao_chay/migration.sql`: tạo bảng `thong_bao_chay` và hàm công khai `cong_khai.thong_bao_chay()`.
- `src/lib/thong-bao-chay/chung.ts`: kiểu dữ liệu, kiểm tra dữ liệu nhập, xử lý giờ VN.
- `src/lib/thong-bao-chay/doc.ts`: đọc danh sách (có cache, có tag) cho dải chữ.
- `src/lib/actions/thong-bao-chay.ts`: các thao tác thêm, sửa, bật/tắt, xoá, đổi thứ tự. Chỉ admin dùng được.
- `src/components/thong-bao-chay/`: dải chữ, trang quản lý, hộp soạn (5 file).
- `src/app/(admin)/thong-bao-chay/page.tsx`: trang quản trị.
- File cũ có sửa, chỉ thêm, mỗi chỗ đều có ghi chú `MỚI`: `src/app/(admin)/layout.tsx`, `src/layout/AdminShell.tsx`, `src/layout/AppSidebar.tsx` (thêm mục menu).

**Trang công khai (`tai-lieu-syt`)**
- `worker/index.ts`: thông báo được **gửi kèm** trong các lần gọi sẵn có, nên không tốn thêm lượt worker:
  - `/api/trang-chu` và `/api/tai-lieu` có thêm trường `thongBao`;
  - trang chi tiết / trình chiếu có thẻ `<script id="du-lieu-thong-bao">` chèn sẵn.
- Route `GET /api/thong-bao-chay` chỉ còn để dự phòng: dùng cho trang 404, hoặc khi Supabase chậm hay chưa chạy migration. Khi không có thông báo, trình duyệt nhớ kết quả 5 phút; khi có thì nhớ 60 giây.
- `src/lib/thong-bao.ts` (mới): nơi giữ danh sách thông báo dùng chung cho cả trang; gọi dự phòng tối đa 1 lần mỗi lần mở trang.
- `src/lib/api.ts`: nhận `thongBao` đi kèm. `src/lib/chung.ts`: thêm type `ThongBaoChay` và trường `thongBao?`.
- `src/components/ThongBaoChayChu.tsx` (mới), `src/app/layout.tsx` (gắn dưới đầu trang), `src/app/globals.css` (CSS chạy chữ).

## Triển khai

Làm trên máy deploy, thư mục `D:\SYT\qlcv`. Thứ tự: **sao lưu → migration → push QLCV → push trang công khai.**

1. **Sao lưu database**, cách làm như lần trước (pg_dump bản 18 hoặc Supabase → Database → Backups).
2. Chép code mới sang `D:\SYT\qlcv`, rồi chạy:
   ```powershell
   cd D:\SYT\qlcv
   yarn install
   npx prisma migrate status
   ```
   Kết quả `migrate status` chỉ được liệt kê migration **chưa áp** là `20261216230000_thong_bao_chay`. Nếu chưa chạy migration tài liệu họp thì có thêm `20261216090000_tai_lieu_su_kien`.
   Nếu thấy migration lạ khác, hoặc báo "drift", thì **dừng lại**, không chạy tiếp.
3. Áp migration và tạo lại Prisma client:
   ```powershell
   npx prisma migrate deploy
   npx prisma generate
   ```
   **Không** chạy `migrate dev`, `migrate reset`, `db push` hay `db seed` trên database thật.
4. Commit (nhớ commit cả `yarn.lock` nếu có thay đổi) và push QLCV. Vercel tự build.
5. Trang công khai: `cd D:\code\tai-lieu-syt`, rồi `git add . && git commit -m "Thông báo chạy chữ" && git push`. Cloudflare tự build. Không cần thêm biến môi trường.
6. Kiểm tra:
   - Đăng nhập QLCV bằng tài khoản admin. Menu bên trái có mục **Thông báo chạy chữ**. Tạo 1 bài thử, tick cả 2 nơi.
   - Dải chữ hiện trên QLCV ngay. Trang `sytvl.pages.dev/tai-lieu/` hiện sau khoảng 1 phút.

Nếu lỡ push QLCV trước khi chạy migration thì trang vẫn chạy bình thường, chỉ chưa có dải chữ (code tự bắt lỗi, trả danh sách rỗng). Trang công khai cũng vậy khi hàm chưa có.

### Trang công khai không hiện dù QLCV đã hiện
- Kiểm tra bài đó có tick **Trang công khai tài liệu**, đang **Bật** và đang trong giờ.
- Mở `https://sytvl.pages.dev/api/thong-bao-chay`. Nếu ra `[]` thì vào Supabase → SQL Editor, chạy:
  ```sql
  NOTIFY pgrst, 'reload schema';
  ```
  Đợi 1 phút rồi tải lại.

## Bảo mật
- Bảng `thong_bao_chay` bật RLS và không có policy. Khoá công khai (anon) **không đọc được bảng**.
- Trang công khai chỉ gọi hàm `cong_khai.thong_bao_chay()`. Hàm này chỉ trả nội dung, mức, tốc độ, link của các bài đang bật, có tick công khai và đang trong giờ. Danh sách phòng ban và người tạo không bị lộ.
- Chỉ tài khoản admin mở được trang quản trị và gọi được các thao tác lưu.
- Database có ràng buộc riêng: link phải là `https://`, nội dung tối đa 300 ký tự, giờ kết thúc phải sau giờ bắt đầu.

## Gỡ bỏ (nếu cần)
Xoá các file mới và bỏ các đoạn có ghi chú `MỚI`. Sau đó chạy trong Supabase SQL Editor (nhớ **sao lưu trước**):
```sql
DROP FUNCTION IF EXISTS cong_khai.thong_bao_chay();
DROP TABLE IF EXISTS thong_bao_chay;
DROP TYPE IF EXISTS "MucThongBaoChay", "TocDoThongBaoChay";
DELETE FROM _prisma_migrations WHERE migration_name = '20261216230000_thong_bao_chay';
```
Cuối cùng xoá khối `ThongBaoChay` ở cuối `schema.prisma` và chạy `npx prisma generate`.
