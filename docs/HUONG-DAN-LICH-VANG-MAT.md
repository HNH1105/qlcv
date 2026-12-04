# Lịch công tác (lịch vắng mặt) — hướng dẫn chạy và đưa lên dữ liệu thật

Ghi ngày 01/12/2026. Nhánh git: `nhap-lich-cong-tac`.

> **Trạng thái 02/12/2026: ĐÃ TRIỂN KHAI.** Đã sao lưu, đã áp migration lên Supabase, bản mới đã lên Vercel
> (`https://qlcvsyt.vercel.app`), API cho mô hình 3D đã bật khoá. Nhật ký triển khai: **mục 9**. Các chỉnh giao diện sau khi chạy thật: **mục 10**.

Chức năng gồm 3 phần:
- **Cá nhân → Lịch công tác**: nhập / sửa / xoá lịch đi công tác, nghỉ phép, học tập, khác.
- **Tra cứu → Lịch công tác**: xem ai vắng trong tuần, theo phòng hoặc theo cá nhân (chỉ xem).
- **API `/api/vang-mat`** cho mô hình 3D (chỉ đọc, cần khoá `X-API-Key`).

---

## 0. Đọc trước: 4 lệnh KHÔNG được chạy trên dữ liệu thật

| Không chạy | Vì sao |
|---|---|
| `npx prisma migrate dev` | Dự án có chỉ mục viết tay (`prisma/migration-giao-ban-partial-unique-index.sql`). `migrate dev` thấy "lệch" sẽ **đòi xoá sạch dữ liệu** để làm lại. |
| `npx prisma migrate reset` | Xoá sạch toàn bộ dữ liệu. |
| `npx prisma db push` | Có thể sửa/xoá cột cho khớp schema, không lưu lịch sử. |
| `npx prisma db seed` | Ghi đè danh mục phòng / nhân viên. |

Chỉ dùng 3 lệnh: `npx prisma migrate status` (xem), `npx prisma migrate deploy` (áp migration mới), `npx prisma generate` (tạo lại Prisma Client).

Migration lần này (`20261201093000_lich_vang_mat`) **chỉ tạo mới** 3 kiểu enum và 1 bảng `lich_vang_mat`. Không sửa, không xoá bảng, cột hay dữ liệu nào đang có. Nó đã được chạy thử trên một cơ sở dữ liệu dựng lại từ toàn bộ migration cũ của dự án: chạy được, không lỗi.

---

## 1. Sao lưu Supabase trước khi làm (bắt buộc)

Làm cả 2 lớp dưới đây.

### Lớp 1 — xem bản sao lưu tự động của Supabase

1. Vào https://supabase.com/dashboard → chọn project QLCV.
2. Menu trái: **Database → Backups**.
3. Nếu thấy danh sách bản sao lưu theo ngày (gói Pro trở lên có tự động mỗi ngày, gói Pro giữ 7 ngày) → ghi lại giờ của bản mới nhất.
4. Nếu **không có** (gói Free không có sao lưu tự động) → lớp 2 là bắt buộc, không được bỏ qua.

### Lớp 2 — tự tải 1 bản sao lưu về máy (pg_dump)

**a) Cài công cụ (chỉ làm 1 lần)**

1. Xem phiên bản Postgres của Supabase: Dashboard → **SQL Editor** → chạy `select version();` (VD: `PostgreSQL 15.x` hoặc `17.x`).
2. Tải bộ cài PostgreSQL cho Windows: https://www.postgresql.org/download/windows/ (bộ cài EDB). Chọn phiên bản **bằng hoặc mới hơn** phiên bản ở bước 1 (chọn 17 là được).
3. Khi cài, ở màn chọn thành phần **chỉ tick "Command Line Tools"** (không cần cài máy chủ Postgres).

**b) Lấy chuỗi kết nối**

Mở `D:\code\qlcv\.env`, copy giá trị **`DIRECT_URL`** (cổng `5432`).
- Không dùng `DATABASE_URL` cổng `6543` cho pg_dump.
- Nếu chuỗi có phần `?...` ở cuối (VD `?schema=public`, `?pgbouncer=true`) thì bỏ phần đó đi khi dán vào lệnh.

**c) Chạy sao lưu** — mở PowerShell:

```powershell
mkdir D:\backup-qlcv
& "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" --format=custom --no-owner --no-privileges --schema=public --file "D:\backup-qlcv\qlcv-truoc-lich-vang-mat.dump" "DAN_DIRECT_URL_VAO_DAY"
```

(Đổi `17` nếu bạn cài bản khác.) Lệnh chạy xong im lặng là thành công.

**d) Kiểm tra file sao lưu có dữ liệu**

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_restore.exe" --list "D:\backup-qlcv\qlcv-truoc-lich-vang-mat.dump" | findstr /i "nhan_vien ke_hoach_tuan tai_khoan _prisma_migrations"
```

Phải thấy các dòng `TABLE DATA public nhan_vien`, `TABLE DATA public ke_hoach_tuan`… Kích thước file phải lớn hơn vài trăm KB. Chép thêm file này sang chỗ khác (USB / Google Drive).

**e) Ghi lại số dòng trước khi làm** — Dashboard → SQL Editor, chạy và chụp màn hình kết quả:

```sql
select 'nhan_vien' bang, count(*) from nhan_vien
union all select 'tai_khoan', count(*) from tai_khoan
union all select 'ke_hoach_tuan', count(*) from ke_hoach_tuan
union all select 'nhiem_vu', count(*) from nhiem_vu
union all select 'noi_dung_giao_ban', count(*) from noi_dung_giao_ban;
```

---

## 2. Áp migration lên cơ sở dữ liệu thật

Mở PowerShell tại thư mục dự án. Nếu đang chạy `npm run dev` thì tắt trước (Ctrl+C).

```powershell
cd D:\code\qlcv
git status
npx prisma migrate status
```

**Kết quả đúng của `migrate status`**: báo đúng **1** migration chưa áp dụng là `20261201093000_lich_vang_mat`.

> Nếu nó liệt kê **thêm migration nào khác**, hoặc báo `failed`, `drift`, `not found in local migrations` → **DỪNG LẠI**, chụp màn hình gửi tôi, không chạy tiếp.

Nếu đúng như trên:

```powershell
npx prisma migrate deploy
```

Kết quả đúng: `Applying migration 20261201093000_lich_vang_mat` rồi `All migrations have been successfully applied.`

Kiểm tra lại:

```powershell
npx prisma migrate status
npx prisma generate
```

- `migrate status` → `Database schema is up to date!`
- `generate` → `Generated Prisma Client`. Nếu báo lỗi `EPERM` / file `.dll.node` đang bị khoá → tắt hết cửa sổ đang chạy `npm run dev` / VS Code terminal rồi chạy lại.

Chạy lại câu SQL ở mục 1e: số dòng các bảng cũ phải **y hệt** trước. Vào **Table Editor** sẽ thấy bảng mới `lich_vang_mat` (rỗng).

---

## 3. Đặt khoá cho API mô hình 3D

Tạo 1 khoá ngẫu nhiên:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Thêm vào cuối file `.env` (và sau này vào biến môi trường của máy chủ):

```
VANG_MAT_API_KEY=chuoi_vua_tao
```

Không có biến này thì API trả lỗi 503 (tắt), các trang khác vẫn chạy bình thường. Khoá này chỉ đặt ở máy chủ QLCV và máy chủ mô hình 3D, không đưa lên trình duyệt, không commit lên git (`.env` đã nằm trong `.gitignore`).

---

## 4. Chạy thử trên máy

```powershell
npm run dev
```

Mở http://localhost:3000 và đăng nhập.

> Máy đang nối thẳng vào dữ liệu thật, nên lịch nhập thử là lịch thật. Thử bằng tài khoản của bạn, thử xong thì xoá (xoá mềm: ẩn khỏi mọi màn hình và khỏi API).

**Danh sách thử**

1. Menu **Cá nhân → Lịch công tác** và **Tra cứu → Lịch công tác** đã hiện.
2. Bấm ô trống `+ Chiều` của một ngày → form mở sẵn "Nửa ngày – Chiều" đúng ngày đó → Lưu → thẻ hiện ở nửa dưới ô ngày.
3. Nhập "Cả ngày" → thẻ phủ kín ô ngày.
4. Nhập "Nhiều ngày" từ chiều Thứ 5 đến hết buổi sáng Thứ 3 tuần sau, nơi công tác "Cần Thơ":
   - Thứ 5: `Chiều · Cần Thơ – Đi`, Thứ 6: `Cần Thơ – Đang đi`, CN có mũi tên `→`.
   - Bấm "Tuần sau →": Thứ 2 có `← Công tác`, Thứ 3 `Sáng · Cần Thơ – Về`.
5. Nhập 1 lịch trùng buổi với lịch vừa tạo → form báo đỏ "Trùng buổi với lịch đã có…", nút Lưu bị khoá.
6. Bấm vào thẻ → Sửa (đổi nơi đến) → Lưu → bảng cập nhật. Bấm thẻ → Xoá → Xoá lịch → thẻ biến mất.
7. Chọn ngày cách hôm nay hơn 7 ngày về trước → báo "Chỉ nhập lùi tối đa 7 ngày" (Admin không bị giới hạn).
8. Đăng nhập tài khoản **Lãnh đạo phòng** → có ô "Lịch của" gồm người cùng phòng → chọn 1 chuyên viên → nhập hộ.
9. **Tra cứu → Theo phòng**: thấy người vừa nhập, dòng "Hôm nay vắng N người"; bỏ tick "Chỉ hiện người có lịch vắng" thì hiện cả phòng. **Theo cá nhân**: chọn người → thấy bảng tuần, không có nút sửa.
10. API (PowerShell, thay khoá):

```powershell
curl.exe -H "X-API-Key: chuoi_vua_tao" "http://localhost:3000/api/vang-mat"
curl.exe "http://localhost:3000/api/vang-mat"
```

Lệnh 1 trả `{"updated": "...", "items": [...]}`; lệnh 2 (không khoá) trả `401`. Lịch nghỉ phép **không** có `note`; nội dung/ghi chú **không bao giờ** xuất hiện trong API.

---

## 5. Đưa lên máy chủ đang chạy

Thứ tự an toàn: **sao lưu (mục 1) → migration (mục 2) → đưa code mới lên**. Migration chỉ thêm bảng mới, nên code cũ đang chạy không bị ảnh hưởng trong lúc chờ đưa code lên.

1. Commit và đẩy nhánh:
   ```powershell
   git add -A
   git commit -m "Thêm lịch công tác / nghỉ phép và API vắng mặt cho mô hình 3D"
   git push -u origin nhap-lich-cong-tac
   ```
   Kiểm tra trước khi commit: `git status` chỉ có các file trong mục 7 (không có `.env`).
2. Gộp vào nhánh chạy chính như các lần trước (merge / pull request).
3. Trên máy chủ: thêm biến môi trường `VANG_MAT_API_KEY`.
4. Máy chủ phải chạy `prisma generate` khi build (giống lần thêm bảng giao ban / phòng phối hợp trước đây). Nếu dùng Vercel mà sau khi deploy trang Lịch công tác báo lỗi Prisma → đặt Build Command là `npx prisma generate && next build` rồi deploy lại.
5. Gửi cho mô hình 3D: địa chỉ `https://<tên-miền-QLCV>/api/vang-mat` và khoá.

---

## 6. Nếu có sự cố

- **Trang mới lỗi, trang cũ vẫn chạy**: quay về bản code trước (deploy lại nhánh cũ). Bảng `lich_vang_mat` để nguyên cũng không ảnh hưởng gì.
- **Muốn gỡ hẳn bảng mới** (mất toàn bộ lịch đã nhập, chỉ làm khi thật cần) — SQL Editor:
  ```sql
  BEGIN;
  DROP TABLE IF EXISTS "lich_vang_mat";
  DROP TYPE IF EXISTS "LoaiVangMat";
  DROP TYPE IF EXISTS "BuoiTrongNgay";
  DROP TYPE IF EXISTS "TrangThaiVangMat";
  DELETE FROM "_prisma_migrations" WHERE migration_name = '20261201093000_lich_vang_mat';
  COMMIT;
  ```
- **Dữ liệu cũ bị sai/mất** (rất khó xảy ra vì migration không đụng bảng cũ): **không tự khôi phục đè** lên cơ sở dữ liệu đang chạy. Nếu có bản sao lưu tự động (mục 1, lớp 1) thì khôi phục từ Dashboard → Database → Backups (project tạm ngưng trong lúc khôi phục). Nếu chỉ có file `.dump`, gửi tôi tình trạng để làm cùng.

---

## 7. Các file đã thay đổi

Sửa (chỉ thêm, không đổi gì cũ):
- `prisma/schema.prisma` — thêm 5 quan hệ ngược ở `NhanVien`; thêm 3 enum + model `LichVangMat` ở cuối file.
- `src/lib/prisma.ts` — thêm `"LichVangMat"` vào danh sách tự lọc bản ghi đã xoá mềm.
- `src/layout/AppSidebar.tsx` — thêm 2 mục menu.

Mới:
- `prisma/migrations/20261201093000_lich_vang_mat/migration.sql` — tạo bảng + CHECK thứ tự ngày.
- `src/lib/lich-vang-mat/chung.ts` — tính buổi, kiểm tra trùng, câu mô tả, quyền, tách mục API.
- `src/lib/actions/lich-vang-mat.ts` — đọc / tạo / sửa / xoá (server).
- `src/components/lich-vang-mat/` — `TuanNav`, `ChonNgay` (ô ngày có lịch bấm chọn), `LichTuanCaNhan`, `NhapLichModal`, `ChiTietLichModal`, `LichCongTacCaNhanBoard`, `TraCuuLichCongTacBoard`.
- `src/app/(admin)/ca-nhan/lich-cong-tac/page.tsx`, `src/app/(admin)/tra-cuu/lich-cong-tac/page.tsx`.
- `src/app/api/vang-mat/route.ts`.
- `docs/HUONG-DAN-LICH-VANG-MAT.md` (file này).

## 8. Quy tắc đã cài

- Mỗi lần vắng = 1 dòng (ngày + buổi bắt đầu → ngày + buổi kết thúc). Xem tuần nào thì lấy các dòng giao với tuần đó.
- Trùng lịch kiểm tra ở máy chủ theo **từng buổi** (sáng / chiều), bỏ qua chính lịch đang sửa; có khoá theo từng người nên 2 lần bấm Lưu cùng lúc không lọt cả 2.
- Nhập: cho mình; Lãnh đạo phòng / Lãnh đạo đơn vị nhập hộ người **cùng phòng**; Admin nhập hộ mọi người.
- Sửa / xoá: người vắng, người đã nhập, Lãnh đạo cùng phòng người vắng, Admin. Lịch đã qua (ngày kết thúc trước hôm nay) bị khoá, chỉ Admin sửa được.
- Nhập lùi tối đa 7 ngày (trừ Admin). Một lịch dài tối đa 366 ngày.
- Xoá là xoá mềm (`is_deleted`), có lưu người xoá và thời điểm.
- Trạng thái duyệt: chưa bật, nhập xong là `DA_DUYET`. Các cột duyệt để dành cho sau này.
- API: chỉ lịch `DA_DUYET`, chưa xoá, giao với khoảng `from`–`to` (mặc định hôm nay → +30 ngày, giờ Việt Nam). Lịch có nửa ngày ở đầu/cuối được tách thành nhiều mục, mỗi mục 1 `session`. `note` chỉ là nơi đến của Công tác / Học tập. Không bao giờ trả `noiDung`, `yKienDuyet`. Lỗi: 401 sai khoá, 400 sai tham số, 503 chưa đặt khoá.

---

## 9. Nhật ký triển khai (02/12/2026)

| Bước | Kết quả |
|---|---|
| Sao lưu | `D:\BKDB\qlcv-truoc-lich-vang-mat.dump` (319 KB, `pg_dump` 18.7, máy chủ Supabase chạy Postgres **17.6**, `--schema=public`). Kiểm tra: đủ **18** bảng `TABLE DATA` (17 bảng QLCV + `_prisma_migrations`), `nhan_vien` **86** dòng, `ke_hoach_tuan` khớp số trên Supabase (~2.000). |
| `npx prisma migrate status` | 9 migration, chỉ thiếu `20261201093000_lich_vang_mat` → đúng như dự kiến. |
| `npx prisma migrate deploy` | Đã áp. Bảng `lich_vang_mat` đã có dữ liệu lịch thật (trang Tra cứu hiện "Hôm nay vắng 1 người – Công tác 1"). |
| Vercel (bản chính thức) | `https://qlcvsyt.vercel.app`. API: `https://qlcvsyt.vercel.app/api/vang-mat`. |
| Khoá API | Đặt `VANG_MAT_API_KEY` ở Vercel → Settings → Environment Variables (**Production**) rồi **Redeploy**. Mở API bằng trình duyệt trả `{"error":"Sai hoặc thiếu X-API-Key"}` = **đúng** (trình duyệt không có khoá). |
| Mô hình 3D | Cloudflare đặt `VANG_MAT_KEY` (giống hệt `VANG_MAT_API_KEY`) + `VANG_MAT_URL` = `https://qlcvsyt.vercel.app/api/vang-mat`, cả 2 dạng **Secret**. Xem `D:\code\soyte3D\docs\API-LICH-VANG-MAT.md` mục 8. |

Bài học:
- Đổi biến môi trường trên Vercel thì phải **Redeploy** mới có hiệu lực. API trả `503 … thiếu VANG_MAT_API_KEY` = chưa đặt khoá hoặc chưa deploy lại.
- Khoá phải **giống hệt** hai bên (Vercel `VANG_MAT_API_KEY` ↔ Cloudflare `VANG_MAT_KEY`), không thừa dấu cách. Đổi khoá thì đổi cả 2 nơi.
- Hai thư mục: Claude ghi code vào **`D:\code\qlcv`**; người dùng chạy / deploy từ **`D:\SYT\qlcv`** (Claude không với tới được) → sau mỗi lần sửa phải chép file từ `D:\code\qlcv` sang (hoặc commit + `git pull`).

## 10. Chỉnh giao diện sau khi chạy thật (02/12/2026)

- **Tra cứu → Theo phòng**:
  - Khung bảng cao vừa phần màn hình còn lại: danh sách dài thì **chỉ phần cán bộ cuộn**; dòng ngày đứng yên ở trên, cột tên đứng yên bên trái, tên phòng dính ngay dưới dòng ngày.
  - Dòng ngày 2 dòng giống trang Cá nhân: thứ (đậm) / ngày (nhỏ), cột hôm nay ghi thêm "· Hôm nay". Điện thoại: cột tên hẹp lại 150 px.
  - **Mặc định mở đúng phòng của người đăng nhập**, hiện đủ người (ô "Chỉ hiện người có lịch vắng" không tick). Tab "Theo cá nhân" mặc định là chính mình.
- **Thanh chọn tuần**: bỏ dòng khoảng ngày "30/11 – 06/12/2026" nằm lơ lửng (dễ đọc nhầm); ô "Đến ngày" đổi thành **"Xem ngày"** có lịch bấm chọn (kèm số tuần), chọn xong chuyển tới tuần đó *(từ 04/12: ô giữ lại ngày vừa chọn — xem mục 11)*.
- **Ô chọn ngày** (form nhập lịch + "Xem ngày"): `src/components/lich-vang-mat/ChonNgay.tsx` dùng flatpickr (cùng thư viện ô "Hạn xử lý"), lịch tiếng Việt, hiện dd/mm/yyyy, tuần bắt đầu Thứ 2; ngày không được chọn (quá 7 ngày về trước, trước "Từ ngày") bị tô mờ.
  - Lý do: `globals.css` của dự án **ẩn biểu tượng lịch** của ô ngày trình duyệt (`::-webkit-calendar-picker-indicator`) → ô `type="date"` bấm vào không hiện lịch.
  - Ô gốc phải khai báo `type="hidden"`: React 19 xoá thuộc tính `type` mà flatpickr đặt mỗi lần vẽ lại → hiện thành 2 ô ngày.
- File đã đổi thêm: `TuanNav.tsx`, `NhapLichModal.tsx`, `TraCuuLichCongTacBoard.tsx`, mới `ChonNgay.tsx`.

Việc còn để ý (chưa làm, chưa ai yêu cầu):
- Ô "Hạn xử lý" bên Nhiệm vụ (`src/components/ca-nhan/HanXuLyInput.tsx`) có thể dính cùng lỗi React 19 ở trên (sau khi chọn hạn hiện thêm 1 ô `yyyy-mm-dd`). Chưa thử để xác nhận; sửa chỉ 1 dòng (`type="hidden"` cho ô gốc).
- Trang đăng nhập `https://qlcvsyt.vercel.app` đang ghi công khai mật khẩu mặc định → nên nhắc cán bộ đổi mật khẩu hoặc bỏ dòng đó.

## 11. Sửa giao diện điện thoại (04/12/2026)

Đã thử trên khung điện thoại giả lập 360 / 390 / 412 px (và màn rộng 1280 px) bằng chính các component này.

- **Nhãn "KH Phòng" / "BC Phòng" mất khi nội dung dài** (`src/components/ca-nhan/KehoachBaoCaoItemCard.tsx`): nội dung bị cắt còn 3 dòng (`line-clamp-3`) mà nhãn nằm cuối nội dung nên bị cắt theo. Nhãn chuyển lên **đầu** nội dung → luôn thấy, trên mọi màn hình.
- **Thanh chọn tuần giật khi chọn ngày ở tuần sau / tương lai** (`TuanNav.tsx`): nút "Tuần này" lúc hiện lúc ẩn (chỉ hiện khi đang xem tuần khác) nên vừa chuyển tuần là nút bật ra, đẩy ô "Xem ngày" sang chỗ khác. Nay nút **luôn có mặt**, chỉ mờ đi khi đang ở tuần này. Điện thoại xếp cố định 2 hàng: `← [Tuần ▾] →` / `Tuần này` + `Xem ngày` (giãn hết bề ngang). Đo lại: đổi tuần không còn xô lệch vị trí nào.
- **Lịch có cột số tuần rộng quá màn điện thoại** (~390 px): trang bị kéo ngang khi lịch mở, chọn xong lịch đóng thì giật về; màn < 375 px còn bị cắt mất cột CN. File mới `src/components/lich-vang-mat/ChonNgay.css` (chỉ áp cho lịch có cột số tuần, class `lich-co-so-tuan`) thu lịch còn ~330 px trên màn ≤ 420 px.
- **Số tuần lệch 1 hàng** so với các ngày (tuần 49 nằm ngang hàng tên thứ, hàng cuối không có số) — do `globals.css` đẩy hàng "T2…CN" xuống mà không đẩy cột tuần. `ChonNgay.tsx` đo và canh lại mỗi lần mở lịch; chữ "Wk" đổi thành "Tuần".
- **Ô "Xem ngày" hiện ngày vừa chọn** (dd/mm/yyyy) thay vì để trống. Chuyển tuần bằng nút khác (← → / Tuần này / chọn tuần) thì ô trống lại. Bỏ tuỳ chọn `xoaSauKhiChon` của `ChonNgay` (không còn chỗ nào dùng).
- Ô "Xem ngày" có ở **cả 2 trang Lịch công tác** (Cá nhân và Tra cứu — `TuanNav` chỉ dùng ở 2 trang này). Phần Kế hoạch / Báo cáo không có ô này (chỉ dùng `WeekSelect`, không đổi).

File đổi: `KehoachBaoCaoItemCard.tsx`, `TuanNav.tsx`, `ChonNgay.tsx`, mới `ChonNgay.css`. Không đổi `globals.css`, không đổi dữ liệu.
