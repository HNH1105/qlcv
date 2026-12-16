# Tài liệu họp – tập huấn + mã QR — hướng dẫn chạy và đưa lên dữ liệu thật

Ghi ngày 16/12/2026. Thiết kế chi tiết: tài liệu `THIET-KE-TAI-LIEU-HOP.md` (trong Project "code").

Chức năng gồm 2 phần:
- **QLCV → menu chính "Tài liệu cuộc họp" → Tạo link tài liệu họp** (`/tai-lieu`, nằm dưới "Check list Giao ban tuần"): mọi người đăng nhập đều tạo được.
  Chuyên viên bấm *Gửi duyệt* → chờ admin duyệt; admin tạo thì *Đăng ngay*. Đăng xong có **Mã QR** (tải PNG/SVG, in, trình chiếu).
  Admin có thêm mục **Quản trị → Duyệt tài liệu** (`/tai-lieu?tab=cho-duyet`).
- **Trang công khai `https://sytvl.pages.dev`** (project riêng `tai-lieu-syt`, Cloudflare Pages): người dự họp quét QR là xem được.
  Trang này đọc thẳng Supabase qua 2 hàm chỉ đọc, **không** gọi QLCV/Vercel.

---

## 0. Đọc trước: 4 lệnh KHÔNG được chạy trên dữ liệu thật

| Không chạy | Vì sao |
|---|---|
| `npx prisma migrate dev` | Dự án có chỉ mục / ràng buộc viết tay. `migrate dev` thấy "lệch" sẽ **đòi xoá sạch dữ liệu**. |
| `npx prisma migrate reset` | Xoá sạch toàn bộ dữ liệu. |
| `npx prisma db push` | Có thể sửa/xoá cột cho khớp schema, không lưu lịch sử. |
| `npx prisma db seed` | Ghi đè danh mục phòng / nhân viên. |

Chỉ dùng: `npx prisma migrate status`, `npx prisma migrate deploy`, `npx prisma generate`.

Migration lần này (`20261216090000_tai_lieu_su_kien`) **chỉ tạo mới**: 2 kiểu enum, 1 bảng `tai_lieu_su_kien`,
1 schema `cong_khai` với 2 hàm chỉ đọc. Không sửa, không xoá bảng/cột/dữ liệu nào đang có.
Đã chạy thử trên cơ sở dữ liệu dựng lại từ toàn bộ migration cũ (giả lập quyền mặc định của Supabase): chạy được, không lỗi;
63/63 bài thử luồng tạo – duyệt – trả lại – bản sửa – gỡ – xoá – khôi phục đều đạt.

---

## 1. Các file thay đổi trong QLCV

| File | Loại |
|---|---|
| `prisma/schema.prisma` | Sửa: **thêm ở cuối file** 2 enum + model `TaiLieuSuKien` (phần cũ giữ nguyên) |
| `prisma/migrations/20261216090000_tai_lieu_su_kien/migration.sql` | Mới |
| `src/lib/tai-lieu/chung.ts` | Mới – kiểu, hằng, kiểm tra link, quyền |
| `src/lib/actions/tai-lieu.ts` | Mới – Server Actions |
| `src/lib/tai-lieu/qr-logo.ts` | Mới – vẽ mã QR có logo Sở Y tế ở giữa (mức sửa lỗi H) |
| `public/images/logo/logo-syt-qr.png` | Mới – logo nhỏ để chèn vào giữa mã QR |
| `src/components/tai-lieu/*.tsx` (5 file) | Mới – bảng danh sách, form nhập, hộp duyệt, hộp mã QR |
| `src/app/(admin)/tai-lieu/page.tsx` | Mới – trang `/tai-lieu` |
| `src/layout/AppSidebar.tsx` | Sửa: thêm 2 dòng menu (có ghi chú "MỚI") |
| `package.json` | Sửa: thêm `qrcode` + `@types/qrcode` |
| `yarn.lock` | Tự cập nhật khi chạy `yarn install` (phải đưa lên cùng) |
| `docs/HUONG-DAN-TAI-LIEU.md` | Mới – file này |

---

## 2. Sao lưu Supabase trước khi làm (bắt buộc)

Làm y như **mục 1 của `docs/HUONG-DAN-LICH-VANG-MAT.md`** (xem bản sao lưu tự động + tự `pg_dump` về máy),
chỉ đổi tên file sao lưu thành `qlcv-truoc-tai-lieu.dump`. Chạy câu SQL đếm số dòng ở mục 1e và chụp màn hình.

---

## 3. Áp migration

Tắt `yarn dev` / `npm run dev` nếu đang chạy.

> Dự án dùng **Yarn** (file `yarn.lock` là bản đang được cập nhật; `package-lock.json` là file cũ của mẫu giao diện, không dùng).
> Chạy `yarn --version` trước: thường ra **3.x** (đúng bản đã tạo `yarn.lock`). Ra 1.x hoặc 4.x → dừng lại, gửi số phiên bản để hỏi trước. **Không** chạy `npm install` cho dự án này.

```powershell
cd D:\code\qlcv
yarn install
npx prisma migrate status
```

**Kết quả đúng của `migrate status`**: báo đúng **1** migration chưa áp dụng là `20261216090000_tai_lieu_su_kien`.

> Liệt kê **thêm migration khác**, hoặc báo `failed`, `drift`, `not found in local migrations` → **DỪNG LẠI**, chụp màn hình gửi tôi.

```powershell
npx prisma migrate deploy
npx prisma migrate status
npx prisma generate
```

- `deploy` → `Applying migration 20261216090000_tai_lieu_su_kien` … `All migrations have been successfully applied.`
- `status` → `Database schema is up to date!`
- `generate` lỗi `EPERM` → tắt hết cửa sổ `yarn dev` / terminal VS Code rồi chạy lại.
- `yarn install` sẽ thêm `qrcode` vào **`yarn.lock`** → file này phải được đưa lên cùng code. Thiếu nó, Vercel build lỗi
  *"The lockfile would have been modified by this install, which is explicitly forbidden"*.

Chạy lại câu SQL đếm số dòng: các bảng cũ phải **y hệt** trước.

---

## 4. Chạy thử trên máy

```powershell
yarn dev
```

Đăng nhập → menu **Tài liệu cuộc họp → Tạo link tài liệu họp**. Admin sẽ thấy dải vàng *"Chưa đặt địa chỉ trang công khai"* –
đúng, vì chưa có `TAI_LIEU_URL`. Muốn thử mã QR trên máy thì thêm vào `.env`:

```
TAI_LIEU_URL=https://sytvl.pages.dev
```

Thử: tạo 1 tài liệu bằng tài khoản chuyên viên → *Gửi duyệt* → đăng nhập admin → *Duyệt tài liệu* → *Duyệt & đăng* → hộp Mã QR tự mở.

---

## 5. Supabase: mở schema `cong_khai` cho trang công khai

1. Dashboard → **Project Settings → Data API** → *Exposed schemas* → thêm **`cong_khai`** → Save.
   (Không cần đổi gì khác. Bảng `tai_lieu_su_kien` vẫn bị khoá với khách: bật RLS, không có policy, đã thu hồi quyền.)
2. Thử trong **SQL Editor**:

   ```sql
   set role anon;
   select cong_khai.danh_sach_tai_lieu(null, null);   -- phải ra 1 khối JSON
   select * from tai_lieu_su_kien;                    -- phải báo: permission denied
   reset role;
   ```

3. Lấy **Project URL** và **Publishable key** (`sb_publishable_…`, mục *API Keys*; project cũ dùng *anon key*).
   **Không** dùng secret key / service_role cho trang công khai.
4. **Security Advisor** có thể báo:
   - *RLS Enabled No Policy* cho `tai_lieu_su_kien` → **đúng ý muốn** (không ai đọc trực tiếp được bảng).
   - *Function is SECURITY DEFINER / executable by anon* cho 2 hàm `cong_khai.*` → **đúng ý muốn**: 2 hàm này chỉ trả tài liệu đã đăng,
     đã đặt `search_path = ''`, chỉ cấp quyền chạy cho `anon`.
   - Cảnh báo khác ngoài 2 loại trên → chụp màn hình gửi tôi.

Nếu trang công khai báo không gọi được hàm (lỗi *Could not find the function*), chạy trong SQL Editor: `NOTIFY pgrst, 'reload schema';`

---

## 6. Đưa trang công khai lên Cloudflare

Làm theo file **`README.md` trong `tai-lieu-syt-ma-nguon.zip`** (mục 1). Tóm tắt:

1. Cloudflare → Workers & Pages → Create → Pages → **Drag and drop** → tên `sytvl` → kéo thả **`tai-lieu-syt-cloudflare.zip`** → Deploy.
2. Settings → Variables and Secrets → thêm `SUPABASE_URL` (Text) và `SUPABASE_PUBLISHABLE_KEY` (Secret).
3. Deployments → Create deployment → kéo thả lại file zip (biến chỉ có hiệu lực từ lần tải lên này).
4. Mở `https://sytvl.pages.dev` → tự chuyển sang `/tai-lieu/`, không còn dải vàng "dữ liệu mẫu".

---

## 7. Đưa QLCV lên Vercel

1. Vercel → project QLCV → Settings → Environment Variables → thêm `TAI_LIEU_URL` = `https://sytvl.pages.dev`
   (đúng địa chỉ Cloudflare cấp ở mục 6, **không** có dấu `/` ở cuối) → Save.
2. Chép các file ở mục 1 (kèm **`yarn.lock`** mới sau `yarn install`) sang `D:\SYT\qlcv` như mọi lần → đưa lên.
3. Vercel → Deployments → **Redeploy** (để nhận biến mới).

---

## 8. Kiểm tra sau khi chạy thật

- [ ] Chuyên viên tạo tài liệu → *Gửi duyệt* → admin thấy số ở tab *Chờ duyệt*.
- [ ] Admin *Duyệt & đăng* → tải mã QR → quét bằng điện thoại mở đúng trang, xem được file Drive.
- [ ] Dán link vào Zalo → khung xem trước hiện **đúng tên cuộc họp**.
- [ ] Chuyên viên sửa tài liệu đã đăng → trang công khai **vẫn hiện bản cũ** cho tới khi admin *Duyệt bản sửa*.
- [ ] Chọn *Không công khai* → tài liệu biến khỏi danh sách nhưng quét QR vẫn mở được.
- [ ] *Gỡ* / *Xoá* → quét QR báo "Tài liệu chưa sẵn sàng hoặc không còn" (trong khoảng 1 phút do lưu đệm).
- [ ] `https://sytvl.pages.dev/tai-lieu/` trên máy tính: danh sách, bấm vào 1 tài liệu → khung xem 2 cột.

---

## 9. Lưu ý khi dùng

- **File Google Drive phải chia sẻ "Bất kỳ ai có đường liên kết – Người xem"**, nếu không người dự họp sẽ thấy trang đòi đăng nhập Google.
- Mã QR **không đổi** khi sửa nội dung, thêm/bớt link, đổi công khai. Đổi *loại* sự kiện thì QR cũ vẫn chạy (tự chuyển sang đường dẫn mới).
- Đăng / duyệt xong, trang công khai cập nhật trong khoảng **1 phút** (lưu đệm).
- Bản đã xoá giữ **90 ngày** (tab *Đã xoá*, khôi phục được), sau đó tự xoá hẳn khi admin mở danh sách.
- Chỉ lưu **link**, không lưu file → không tốn dung lượng Supabase.

---

## 10. Gỡ bỏ (chỉ khi cần quay lại như cũ)

1. Trả lại code cũ (bỏ các file ở mục 1, trả `schema.prisma`, `AppSidebar.tsx`, `package.json` về bản trước) → đưa lên lại.
2. Supabase → SQL Editor (đã sao lưu trước):

   ```sql
   DROP SCHEMA IF EXISTS cong_khai CASCADE;
   DROP TABLE IF EXISTS public.tai_lieu_su_kien;
   DROP TYPE IF EXISTS "TrangThaiTaiLieu";
   DROP TYPE IF EXISTS "LoaiSuKien";
   DELETE FROM _prisma_migrations WHERE migration_name = '20261216090000_tai_lieu_su_kien';
   ```

3. Data API → bỏ `cong_khai` khỏi *Exposed schemas*. Cloudflare → xoá project `sytvl` (nếu không dùng nữa).
