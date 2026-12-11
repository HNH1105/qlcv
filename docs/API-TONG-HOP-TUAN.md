# Bot Zalo tổng hợp tuần: QLCV → Apps Script → Zalo

Ghi ngày 11/12/2026. Mỗi **thứ Bảy khoảng 10:00** (giờ VN), Apps Script gọi API QLCV rồi gửi vào nhóm Zalo:

- **Tin 1 – Checklist giao ban**: toàn Sở và từng phòng có bao nhiêu nội dung hoàn thành / tổng (%), còn bao nhiêu chưa hoàn thành.
- **Tin 2 – Nhập Kế hoạch – Báo cáo**: với Báo cáo tuần này và Kế hoạch tuần sau, mỗi phòng có bao nhiêu người, bao nhiêu người đã nhập, bao nhiêu mục, bao nhiêu mục đánh dấu "của Phòng". Cuối tin có dòng tổng toàn Sở và tên các phòng chưa có KH/BC phòng.

Tin dài quá 2000 ký tự (giới hạn của Zalo) thì bot tự tách thêm tin "(tiếp)".

---

## 1. Phần QLCV: API mới

**File mới duy nhất:** `src/app/api/tong-hop-tuan/route.ts`
Không sửa file cũ nào. Không đổi database, không có migration. API chỉ đọc dữ liệu.

### Đưa lên Vercel

1. Chép file từ `D:\code\qlcv\src\app\api\tong-hop-tuan\route.ts` sang `D:\SYT\qlcv\src\app\api\tong-hop-tuan\route.ts` (thư mục bạn deploy).
2. Tạo khoá ngẫu nhiên (PowerShell):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Vercel → Settings → Environment Variables → thêm **`TONG_HOP_API_KEY`** = chuỗi vừa tạo (Production).
   Đây là khoá **riêng**, không dùng chung `VANG_MAT_API_KEY` của mô hình 3D.
4. Commit + push như mọi lần → Vercel tự deploy. Nếu đặt biến **sau** khi deploy thì phải **Redeploy** mới có hiệu lực.
5. Kiểm tra:
   ```powershell
   curl.exe -H "X-API-Key: KHOA_CUA_BAN" "https://qlcvsyt.vercel.app/api/tong-hop-tuan"
   curl.exe "https://qlcvsyt.vercel.app/api/tong-hop-tuan"
   ```
   Lệnh 1 trả JSON. Lệnh 2 (không khoá) trả `401`. Nếu thấy `503 … thiếu TONG_HOP_API_KEY` = chưa đặt khoá hoặc chưa Redeploy.

### Tham số

`GET /api/tong-hop-tuan?nam=2026&tuan=50&giaoBanId=12`. Cả 3 tham số đều tuỳ chọn.

| Tham số | Mặc định |
|---|---|
| `nam`, `tuan` | Tuần **báo cáo** = tuần hiện tại (giờ VN). Tuần **kế hoạch** luôn = tuần kế tiếp (tự qua năm mới: T53/2026 → T1/2027). |
| `giaoBanId` | Cuộc giao ban của đúng tuần đó. Tuần đó chưa tạo thì lấy cuộc gần nhất trước đó, trả kèm `"laTuanKhac": true`. |

Lỗi: `401` sai khoá · `400` sai tham số · `404` không có `giaoBanId` đó · `503` chưa đặt khoá · `500` lỗi máy chủ.

### Cách tính (khớp màn hình QLCV)

- **Giao ban** (giống màn Checklist / nút Thống kê):
  - Nội dung **Loại bỏ** không tính vào tổng và tỷ lệ.
  - Nội dung **Chuyển tuần sau** vẫn tính là chưa hoàn thành.
  - API vẫn trả `quaHan`, `daChuyenTuan`, `daLoaiBo` để dùng sau. Tin Zalo hiện **không** hiển thị các số này (theo yêu cầu).
- **Số người của phòng** = cán bộ đang hoạt động (`nhan_vien.hoat_dong = true`).
- **Người đã nhập** = cán bộ có ít nhất 1 dòng chưa xoá trong tuần đó. Tính cả dòng cá nhân lẫn dòng nhập thẳng cho phòng.
- **Số mục** = số dòng của phòng trong tuần. **Mục phòng** = dòng có đánh dấu "là của Phòng" (`la_cua_phong`).
- API **không bao giờ** trả nội dung, kết quả hay ghi chú. Chỉ có số liệu và tên cán bộ chưa nhập (dùng khi bật tuỳ chọn hiện tên).

---

## 2. Phần Apps Script

Code nằm ở `D:\code\bot-zalo-tong-hop-tuan\`: `Config.gs`, `Zalo.gs`, `TongHop.gs`, `Trigger.gs`, `appsscript.json`.

### Cài đặt

1. Mở project Apps Script. Tạo 4 file trùng tên như trên, dán code vào từng file. File `Code.gs` mặc định nếu trống thì xoá.
2. ⚙️ **Cài đặt dự án** (Project Settings):
   - Múi giờ: **(GMT+07:00) Hà Nội / Hồ Chí Minh**.
   - **Thuộc tính tập lệnh** (Script Properties): thêm các khoá dưới đây. Đặt ở đây an toàn hơn ghi thẳng vào Config.gs.

   | Thuộc tính | Giá trị |
   |---|---|
   | `QLCV_API_KEY` | đúng giá trị `TONG_HOP_API_KEY` trên Vercel |
   | `ZALO_TOKEN` | token bot Zalo. Có thể dùng lại token của project "lịch tuần". |
   | `ZALO_GROUP_CHAT_ID` | chat_id nhóm nhận tổng hợp (có thể dùng lại nhóm của "lịch tuần") |
   | `ZALO_ADMIN_CHAT_ID` | chat_id riêng của bạn: nhận tin gửi thử và tin báo lỗi |

3. Chạy lần lượt (chọn tên hàm ở thanh trên → ▶ Chạy). Lần đầu Google sẽ hỏi cấp quyền: chọn tài khoản → Nâng cao → Cho phép.

   | Thứ tự | Hàm | Để làm gì |
   |---|---|---|
   | 1 | `zaloKiemTraBot` | Kiểm tra token Zalo |
   | 2 | `xemTruocTongHop` | Gọi QLCV, in nội dung tin vào **Nhật ký thực thi**. **Không gửi** gì. |
   | 3 | `guiThuTongHopChoAdmin` | Gửi thử **riêng cho bạn** (không gửi nhóm) |
   | 4 | `caiTriggerTongHopTuan` | Cài lịch: thứ Bảy khoảng 10:00 hằng tuần |

   Muốn xem lịch đã cài: chạy `xemTrigger`, hoặc mở biểu tượng ⏰ **Trình kích hoạt**. Gỡ lịch: `xoaTriggerTongHopTuan`.

### Cách bot chạy

- Google chạy lệch khoảng **±15 phút** quanh 10:00, không đúng từng phút.
- **Chống gửi trùng**: mỗi tuần chỉ gửi 1 lần vào nhóm. Tuần đã gửi được ghi ở Script Property `TH_TUAN_DA_GUI`. Muốn gửi lại ngay: chạy `guiTongHopNgay`.
- QLCV chưa phản hồi (Vercel khởi động chậm) → thử lại tối đa 3 lần. Vẫn lỗi → gửi tin "⚠️ BOT TỔNG HỢP TUẦN QLCV BỊ LỖI" cho `ZALO_ADMIN_CHAT_ID`, **không** gửi gì vào nhóm.

### Tuỳ chọn trong `Config.gs`

| Hằng | Mặc định | Ý nghĩa |
|---|---|---|
| `TH_PHONG_BO_QUA_KHBC` | `["BGD"]` | Phòng không đưa vào phần Kế hoạch – Báo cáo. Ban Giám đốc không lập kế hoạch phòng. |
| `TH_PHONG_BO_QUA_GIAO_BAN` | `[]` | Phòng không đưa vào phần Giao ban |
| `TH_AN_PHONG_KHONG_CO_GB` | `true` | Phòng không có nội dung giao ban nào thì không liệt kê |
| `TH_HIEN_TEN_CHUA_NHAP` | `false` | `true` = thêm dòng "↳ Chưa nhập BC/KH: tên…" dưới mỗi phòng |
| `TH_SO_TEN_TOI_DA` | `6` | Mỗi dòng "chưa nhập" hiện tối đa bao nhiêu tên, còn lại ghi "(+n)" |
| `TH_THU_GUI`, `TH_GIO_GUI`, `TH_PHUT_GUI` | `SATURDAY`, `10`, `0` | Lịch gửi. Đổi xong phải chạy lại `caiTriggerTongHopTuan`. |

### Lỗi thường gặp

| Nhật ký / tin báo lỗi | Cách xử lý |
|---|---|
| `HTTP 401` | `QLCV_API_KEY` khác `TONG_HOP_API_KEY` trên Vercel (thừa dấu cách, sai 1 ký tự) |
| `HTTP 503 … thiếu TONG_HOP_API_KEY` | Chưa đặt biến trên Vercel, hoặc đặt rồi nhưng chưa Redeploy |
| `HTTP 404` (trang HTML) | Bản QLCV đang chạy chưa có file route mới |
| `Lỗi gửi Zalo … ` | Sai token hoặc chat_id. Chạy `zaloKiemTraBot`, rồi `zaloLayChatId` để lấy lại chat_id. |
| `Tuần 2026-50 đã gửi rồi – bỏ qua` | Bình thường: tuần này đã gửi. Muốn gửi lại thì chạy `guiTongHopNgay`. |
