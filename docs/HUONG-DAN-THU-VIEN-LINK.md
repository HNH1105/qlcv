# Hướng dẫn & phần mềm · Link rút gọn · Lượt xem · Bản đồ — cài đặt và sử dụng (17/12/2026)

Đợt này thêm 4 việc, dùng chung hệ thống tài liệu họp đang chạy (QLCV + trang công khai `sytvl.pages.dev`):

| Tính năng | Trong QLCV | Trên trang công khai |
|---|---|---|
| **Thư viện "Hướng dẫn & phần mềm"** | Menu *Tài liệu → Thư viện hướng dẫn* (mọi cán bộ gửi, admin duyệt; nhóm *Kỹ thuật* chỉ admin đăng) | `/tai-lieu/huong-dan/`, `/tai-lieu/ky-thuat/`, bài: `/tai-lieu/huong-dan/<mã 9 ký tự>` |
| **Link rút gọn** | Menu *Tài liệu → Link rút gọn* (chỉ tạo được khi đăng nhập QLCV, admin duyệt) | `sytvl.pages.dev/r/<mã>` → chuyển sang link dài |
| **Lượt xem** | Cột *Lượt xem* (tài liệu họp + thư viện), cột *Lượt mở* (link rút gọn) | Không hiện số |
| **Bản đồ Google Maps** | Ô *Bản đồ (Google Maps)* trong form tài liệu họp / tập huấn / hội nghị | Khung bản đồ + nút **Chỉ đường** ở trang chi tiết |

Không cần thêm khoá API, biến môi trường hay dịch vụ mới. Không thêm thư viện npm (không đổi `package.json`, `yarn.lock`).

---

## 0. Đọc trước: lệnh KHÔNG được chạy trên dữ liệu thật

`npx prisma migrate dev` · `npx prisma migrate reset` · `npx prisma db push` · `npx prisma db seed`.
Chỉ dùng: `npx prisma migrate status`, `npx prisma migrate deploy`, `npx prisma generate`.

---

## 1. Các file thay đổi

### QLCV (`D:\code\qlcv`)

| File | Mới / sửa |
|---|---|
| `prisma/migrations/20261217110000_thu_vien_luot_xem/migration.sql` | **Mới** – bảng thư viện + bảng lượt xem + 3 hàm `cong_khai` |
| `prisma/migrations/20261217110100_link_rut_gon/migration.sql` | **Mới** – bảng link rút gọn + 2 hàm `cong_khai` |
| `prisma/migrations/20261217110200_ban_do_tai_lieu/migration.sql` | **Mới** – thêm cột `ban_do` (cho phép trống) vào `tai_lieu_su_kien`, hàm `lay_tai_lieu` trả thêm `banDo` |
| `prisma/schema.prisma` | Sửa: thêm dòng `banDo` vào model `TaiLieuSuKien` + phần MỚI cuối file (3 enum, 3 model) |
| `src/lib/tai-lieu/ban-do.ts` | **Mới** – đọc / kiểm tra link bản đồ |
| `src/lib/tai-lieu/chung.ts`, `src/lib/actions/tai-lieu.ts` | Sửa (đánh dấu `MỚI 17/12/2026`): trường `banDo`, đọc lượt xem, xoá lượt xem khi xoá hẳn |
| `src/components/tai-lieu/BanDo.tsx` | **Mới** – khung bản đồ xem trước |
| `src/components/tai-lieu/NhapTaiLieuModal.tsx`, `DuyetTaiLieuModal.tsx`, `chung-ui.tsx`, `TaiLieuBoard.tsx` | Sửa: ô Bản đồ, so sánh bản đồ khi duyệt, cột Lượt xem |
| `src/lib/thu-vien/chung.ts`, `src/lib/actions/thu-vien.ts`, `src/components/thu-vien/*`, `src/app/(admin)/thu-vien/page.tsx` | **Mới** – thư viện |
| `src/lib/link-rut-gon/chung.ts`, `src/lib/actions/link-rut-gon.ts`, `src/components/link-rut-gon/*`, `src/app/(admin)/link-rut-gon/page.tsx` | **Mới** – link rút gọn |
| `src/components/qr/MaQrChungModal.tsx` | **Mới** – hộp mã QR dùng chung (hộp QR cũ của tài liệu họp giữ nguyên) |
| `src/layout/AppSidebar.tsx` | Sửa (17/12/2026): menu *Tài liệu* (Tạo link tài liệu họp · Thư viện hướng dẫn · Link rút gọn), *Check list Giao ban*, bỏ *Tài liệu hướng dẫn*, *Tạo mã QR* trỏ về `sytvl.pages.dev/tao-ma-qr/`, *Quản trị → Chờ duyệt* có số đỏ |
| `src/lib/actions/cho-duyet.ts` | **Mới** – đếm việc chờ duyệt cho chấm đỏ ở menu (chỉ đọc, chỉ admin) |
| `src/components/tai-lieu/TaiLieuBoard.tsx`, `src/components/thu-vien/ThuVienBoard.tsx`, `src/components/link-rut-gon/LinkRutGonBoard.tsx` | Sửa (17/12/2026 chiều, 1 dòng MỚI mỗi file): tải lại danh sách xong thì báo menu cập nhật số đỏ |
| `docs/HUONG-DAN-THU-VIEN-LINK.md`, `docs/GO-BO-THU-VIEN-LINK.sql` | **Mới** – tài liệu này + lệnh gỡ bỏ |

### Trang công khai (`D:\code\tai-lieu-syt`)

| File | Mới / sửa |
|---|---|
| `worker/index.ts` | Sửa: `/api/thu-vien`, trang chi tiết thư viện, `/r/<mã>`, đếm lượt xem / lượt mở, cho nhúng `www.google.com` (bản đồ) |
| `worker/du-lieu-mau.ts` | Sửa: dữ liệu mẫu thư viện, link, bản đồ |
| `scripts/build-worker.mjs` | Sửa: thêm `/r/*` vào `_routes.json` |
| `public/_headers` | Sửa: cho nhúng bản đồ Google |
| `src/lib/chung.ts`, `src/lib/api.ts`, `src/lib/thong-bao.ts` | Sửa (đánh dấu `MỚI`) |
| `src/lib/ban-do.ts`, `src/lib/dung-thu-vien.ts` | **Mới** |
| `src/components/ChiTietTaiLieu.tsx`, `TrangChu.tsx`, `DauTrang.tsx`, `ui.tsx` | Sửa: bản đồ, khu "Hướng dẫn & phần mềm" ở trang chủ, menu, thẻ bài |
| `src/components/DanhSachThuVien.tsx`, `ChiTietThuVien.tsx`, `TrinhChieuThuVien.tsx`, `TrangLink.tsx` | **Mới** |
| `src/app/tai-lieu/huong-dan/`, `src/app/tai-lieu/ky-thuat/`, `src/app/khung/thu-vien/`, `src/app/khung/trinh-chieu-thu-vien/`, `src/app/khung/link/` | **Mới** – trang / khung trang |
| `README.md` | Sửa: thêm đường dẫn mới |
| `src/components/TaoMaQr.tsx`, `src/app/tao-ma-qr/page.tsx` | **Mới (17/12/2026)** – tiện ích *Tạo mã QR* `sytvl.pages.dev/tao-ma-qr/` (menu *Tiện ích → Tạo mã QR*): mã vẽ ngay trên trình duyệt, không gọi API, không lưu gì; tải PNG 1.000/2.000/4.000 px hoặc SVG; ô tick *Chèn logo Sở Y tế* (mức sửa lỗi H, logo lấy từ `/logo-syt.svg`) |
| `src/components/DauTrang.tsx` | Sửa (17/12/2026 chiều): thêm nhóm menu *Tiện ích ▾* (Tạo mã QR), bỏ dòng mô tả dưới mục menu |
| `src/lib/cau-hinh.ts`, `worker/index.ts`, `public/og-syt.jpg` | Sửa (17/12/2026 chiều): tên trang **"Cổng tài liệu Sở Y tế"**, ảnh xem trước Zalo/Facebook làm lại |
| `public/fonts/*` (8 file woff2 + `OFL.txt`), `src/app/globals.css`, `src/app/layout.tsx`, `public/_headers` | **Mới / sửa (17/12/2026 chiều)**: phông Be Vietnam Pro tự lưu trên trang (không gọi Google), lưu đệm 1 năm |
| `src/components/TrangChu.tsx`, `BannerMoiDang.tsx`, `ui.tsx`, `DanhSachLoai.tsx` | Sửa (17/12/2026 chiều): trang chủ thay dải số liệu + 3 khu theo loại bằng khu *Mới cập nhật* có tab; nhãn chữ trên thẻ / hàng / khung 7 ngày tới đổi thành icon; banner điện thoại thấp hơn |
| `src/app/layout.tsx`, `src/lib/cau-hinh.ts` | Sửa (17/12/2026): chân trang *Hỗ trợ kỹ thuật: Nguyễn Hoàng Huệ \| SĐT: 078.789.5345* (sửa trong `HO_TRO_KY_THUAT`) |
| `DanhSachLoai.tsx`, `DanhSachThuVien.tsx`, `ChiTietThuVien.tsx`, `TrangLink.tsx`, `lib/thong-bao.ts` | Sửa (17/12/2026): bỏ các dòng gợi ý thừa ("gõ không dấu…", "VD: …"), rút gọn thông báo; trang QR không gọi `/api/thong-bao-chay` |

---

## 2. Triển khai — làm đúng thứ tự

**Sao lưu → migration → đưa QLCV lên → đưa trang công khai lên.**
(Migration phải chạy TRƯỚC khi đưa QLCV lên: code mới đọc cột `ban_do` và 3 bảng mới.)

### Bước 1 – Sao lưu database (bắt buộc)

Như các lần trước: `pg_dump` về máy (bản 18), hoặc Supabase → Database → Backups.

### Bước 2 – Chép code sang máy deploy và chạy migration

1. Chép các file QLCV ở mục 1 từ `D:\code\qlcv` sang `D:\SYT\qlcv` (giữ đúng thư mục). Tắt `yarn dev` nếu đang chạy.
2. Mở terminal:

   ```bat
   cd D:\SYT\qlcv
   yarn install
   npx prisma migrate status
   ```

   **Kết quả đúng của `migrate status`**: đúng **3** migration chưa áp dụng:
   `20261217110000_thu_vien_luot_xem`, `20261217110100_link_rut_gon`, `20261217110200_ban_do_tai_lieu`.
   Thấy migration lạ khác, hoặc báo *drift / reset* → **dừng lại**, gửi nguyên kết quả để hỏi.

3. Áp migration và tạo lại Prisma Client:

   ```bat
   npx prisma migrate deploy
   npx prisma migrate status
   npx prisma generate
   ```

   `migrate status` lần 2 phải báo *Database schema is up to date*. `generate` lỗi `EPERM` → tắt hết cửa sổ `yarn dev` / terminal VS Code rồi chạy lại.

### Bước 3 – Chạy thử QLCV trên máy (nên làm)

```bat
yarn dev
```

Mở `http://localhost:3000`:
- Menu **Tài liệu → Thư viện hướng dẫn** → *Thêm hướng dẫn* → lưu nháp được.
- Menu **Tài liệu → Link rút gọn** → *Tạo link rút gọn* → lưu nháp được.
- Đăng nhập admin: **Quản trị → Chờ duyệt** có 3 menu con (Tài liệu họp · Hướng dẫn · Link rút gọn); có việc chờ duyệt thì hiện số đỏ. Gửi duyệt 1 bài bằng tài khoản chuyên viên → số tăng (tự cập nhật khi đổi trang, khi quay lại tab hoặc sau ≤ 2 phút).
- **Tài liệu → Tạo link tài liệu họp**: có cột *Lượt xem*; mở *Sửa* 1 tài liệu → có ô *Bản đồ (Google Maps)*.

### Bước 4 – Đưa QLCV lên Vercel

Commit và push từ `D:\SYT\qlcv` như mọi lần. `yarn.lock` không đổi. Biến `TAI_LIEU_URL=https://sytvl.pages.dev` đã có từ trước – không cần thêm gì.

### Bước 5 – Đưa trang công khai lên Cloudflare

```bat
cd D:\code\tai-lieu-syt
npm run build
git add .
git commit -m "Thu vien huong dan, link rut gon /r/, luot xem, ban do, giao dien moi"
git push
```

`npm run build` phải kết thúc bằng dòng `✔ out/_worker.js … + out/_routes.json (… đường dẫn tĩnh bỏ qua worker)`
(chạy để kiểm tra trước khi push; Cloudflare tự build lại sau khi push). Không thêm biến môi trường.
Không đưa file `.dev.vars` lên GitHub.

### Bước 6 – Nếu trang công khai báo lỗi gọi hàm

Migration đã có lệnh báo Supabase nạp lại hàm. Nếu vẫn lỗi *Could not find the function* → Supabase → SQL Editor:

```sql
NOTIFY pgrst, 'reload schema';
```

Schema `cong_khai` đã nằm trong *Exposed schemas* từ đợt tài liệu họp — không cần làm lại.

---

## 3. Kiểm tra sau khi chạy thật

1. QLCV (admin): thêm 1 bài *Hướng dẫn* có 1 link Drive, tick xác nhận, **Đăng ngay** → hộp mã QR hiện ra → *Xem trang*.
   Trang `sytvl.pages.dev/tai-lieu/huong-dan/<mã>` mở được, nút **Xem** / **Tải về** chạy.
2. Mở `sytvl.pages.dev/tai-lieu/huong-dan/` → bài vừa đăng nằm đúng chủ đề; bấm lọc *Bệnh viện* vẫn thấy (bài "Tất cả đơn vị").
3. Tạo 1 link rút gọn (VD đích là Google Form) → **Chạy ngay** → mở `sytvl.pages.dev/r/<mã>` trên điện thoại → chuyển đúng.
   Bấm *Tắt* → sau tối đa 5 phút mở lại thấy "Link đang tạm tắt".
4. Mở 1 tài liệu họp trên điện thoại → quay lại QLCV, tải lại danh sách → *Lượt xem* tăng 1.
   (Mở lại trên cùng máy trong 12 giờ không tăng nữa – đúng thiết kế.)
5. Sửa 1 tài liệu họp → ô *Bản đồ* bấm gợi ý **TT Hội nghị tỉnh** → Lưu → trang chi tiết có khung bản đồ ghim đúng chỗ + nút **Chỉ đường**
   (trên điện thoại bấm Chỉ đường mở thẳng app Google Maps).
6. Admin thêm 1 bài nhóm **Kỹ thuật** (VD bộ cài phần mềm, link file Drive, ghi *Phiên bản*) → trang `/tai-lieu/ky-thuat/` có bài, trang chi tiết có nút **Tải về**.
7. Bấm *Đã có bản mới…* ở 1 bài cũ, gõ mã bài mới → bài cũ biến khỏi danh sách; mở link / QR bài cũ thấy dải vàng "đã có bản mới".

---

## 4. Cách dùng nhanh

### Thư viện Hướng dẫn & phần mềm

- **Nhóm**: *Hướng dẫn sử dụng* (mọi cán bộ gửi) · *Kỹ thuật – phần mềm* (file cài đặt, driver – chỉ admin).
- **Chủ đề** (chọn 1): Phần mềm dùng chung · Phần mềm chuyên môn · Máy tính & thiết bị.
- **Dành cho** (tick loại đơn vị): Cơ quan Sở · Bệnh viện · Trạm y tế · Đơn vị khác thuộc Sở. Không tick = tất cả đơn vị.
- **Link**: dán link file / thư mục Drive, Docs, YouTube… File Drive phải chia sẻ *Bất kỳ ai có đường liên kết*.
  Trang công khai có nút **Tải về** cho file Drive, **Tải PDF** cho Docs / Slides.
- **Bắt buộc tick** "Tài liệu không chứa thông tin người bệnh, tài khoản, mật khẩu" khi Gửi duyệt / Đăng / Lưu bài đã đăng.
- **Đã có bản mới** (admin): đăng bài mới trước, rồi ở bài cũ bấm *Đã có bản mới…* → gõ mã 9 ký tự của bài mới.
  Bài cũ tự ẩn khỏi danh sách; ai quét QR cũ thấy dải vàng + nút sang bài mới. Không phải in lại QR.
- **Ghim** (admin): bài ghim hiện ở khu *Hướng dẫn & phần mềm* trên trang chủ (tối đa 8, *Thứ tự* nhỏ lên trước).
- Bài thuộc *Phần mềm chuyên môn* luôn hiện ghi chú: *"Tài liệu hướng dẫn sử dụng phần mềm, thiết bị; không thay thế văn bản chuyên môn, phác đồ của Bộ Y tế."*

### Link rút gọn

- Dùng cho giấy mời, khảo sát, đăng ký… có đường dẫn dài. Tài liệu họp / hướng dẫn **đã có** link ngắn + QR riêng (QLCV sẽ nhắc nếu dán nhầm).
- **Mã**: tự sinh 5 ký tự (VD `/r/hn27x`) hoặc tự đặt (VD `/r/hoi-nghi-2027`, chữ thường không dấu, số, dấu `-`).
  Link **đã chạy thì không đổi mã** (có thể đã in QR).
- **Đổi đích**: link đã in QR thì chỉ cần đổi đích trong QLCV. Chuyên viên đổi → admin duyệt (trong lúc chờ vẫn trỏ đích cũ); admin đổi → áp dụng ngay.
- **Hạn dùng** (không bắt buộc): hết ngày đã chọn → mở link báo "Link đã hết hạn".
- **Tắt / Bật lại**: chủ link hoặc admin. **Xoá** link đang chạy: chỉ admin.
- Thay đổi trên QLCV có hiệu lực ở trang công khai sau **tối đa 5 phút**.
- Admin duyệt: xem kỹ **tên miền đích** (hiện chữ đậm), bấm *Mở thử đích* trước khi duyệt.

### Bản đồ cho tài liệu họp / tập huấn / hội nghị

Ô *Bản đồ (Google Maps)* có sẵn **5 nút gợi ý** (theo thứ tự): **Trụ sở 1 · Trụ sở 2 · BV Đa khoa tỉnh · TT Hội nghị tỉnh ·
KS Sài Gòn – Vĩnh Long**. Bấm 1 nút là gắn bản đồ có ghim đúng địa điểm (ô *Địa điểm* đang trống thì điền luôn tên).
Thêm / sửa địa điểm gợi ý: mảng `DIA_DIEM_GOI_Y` trong `src/lib/tai-lieu/ban-do.ts` (QLCV) **và** `src/lib/ban-do.ts` (trang công khai).

Địa điểm khác: bấm *Bỏ bản đồ* (nếu đang có), rồi:

1. Mở Google Maps trên máy tính, tìm đúng địa điểm.
2. Bấm **Chia sẻ → Nhúng bản đồ → Sao chép HTML**.
3. Dán vào ô **Bản đồ (Google Maps)** trong form → xem trước ngay bên dưới → Lưu.

Dán link thường (`maps.app.goo.gl/…`) cũng được, nhưng Google không cho nhúng loại này nên trang chỉ có nút *Mở Google Maps / Chỉ đường*.
Không dùng khoá API Google.

### Lượt xem / lượt mở

- Chỉ tính người mở bằng trình duyệt (bỏ máy quét tự động, bản xem trước link của Facebook…); mỗi máy tối đa 1 lượt / 12 giờ; không tính trang trình chiếu QR.
- Mở trong Zalo vẫn được tính. Số liệu mang tính tham khảo (xoá cookie / đổi trình duyệt sẽ tính thêm).

---

## 5. Giới hạn gói miễn phí

- Cloudflare: 100.000 lượt gọi worker / ngày (đặt lại lúc 7:00 sáng giờ VN). Trang danh sách, file tĩnh không tính.
  Mỗi lần mở trang chi tiết, gọi `/api`, mở `/r/<mã>` tính 1 lượt. Việc đếm lượt xem chạy nền, không tính thêm lượt.
- Supabase: không giới hạn số lần gọi hàm; dữ liệu mới rất nhỏ (vài trăm KB cho hàng nghìn bài / link).
- Supabase gói Free tạm dừng project sau 1 tuần không có truy cập. QLCV dùng hằng ngày nên bình thường không sao;
  nghỉ dài ngày (Tết) có thể đặt 1 Google Apps Script chạy mỗi ngày gọi `https://sytvl.pages.dev/api/thong-bao-chay` để giữ project hoạt động.

---

## 6. Gỡ bỏ (chỉ khi cần quay lại như cũ)

Sao lưu trước, rồi chạy file `docs/GO-BO-THU-VIEN-LINK.sql` trong Supabase → SQL Editor, làm tiếp các bước ghi ở đầu file.
Tài liệu họp và thông báo chạy chữ không bị ảnh hưởng (trừ cột bản đồ).

---

## 7. Chưa làm trong đợt này (cố ý)

- **Bài liên quan** ở trang hướng dẫn: số bài còn ít, lọc theo chủ đề / đơn vị đã đủ; làm sau khi thư viện nhiều bài.
- **Thông báo chuông QLCV khi có bài / link chờ duyệt**: phải thêm giá trị vào enum `LoaiThongBao` đang dùng cho nhiệm vụ
  (đụng tính năng cũ). Thay vào đó: tab *Chờ duyệt* có số đỏ, menu *Quản trị → Chờ duyệt* có chấm đỏ kèm số.
