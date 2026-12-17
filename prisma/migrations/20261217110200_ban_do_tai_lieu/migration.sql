-- ============================================================================================
-- TÍNH NĂNG MỚI (17/12/2026) – Bản đồ Google Maps cho tài liệu họp / tập huấn / hội nghị
--
--   • Thêm 1 cột ban_do (cho phép trống) vào bảng tai_lieu_su_kien. Dữ liệu cũ giữ nguyên (NULL).
--     Thêm cột cho phép NULL, không mặc định → Postgres chỉ sửa định nghĩa bảng, không ghi lại dữ liệu.
--   • Thay hàm cong_khai.lay_tai_lieu: GIỮ NGUYÊN mọi trường cũ, chỉ thêm trường "banDo".
--     (CREATE OR REPLACE giữ nguyên quyền đã cấp cho hàm.)
-- Giá trị ban_do: link nhúng https://www.google.com/maps/embed?pb=… (lấy ở Google Maps → Chia sẻ
-- → Nhúng bản đồ) hoặc link Google Maps thường (chỉ hiện nút Mở / Chỉ đường). QLCV kiểm tra trước khi ghi.
--
-- Chạy bằng: npx prisma migrate deploy   (KHÔNG dùng migrate dev / migrate reset / db push)
-- ============================================================================================

ALTER TABLE "tai_lieu_su_kien" ADD COLUMN "ban_do" VARCHAR(2000);

ALTER TABLE "tai_lieu_su_kien"
    ADD CONSTRAINT "chk_tlsk_ban_do" CHECK ("ban_do" IS NULL OR "ban_do" ~ '^https://[^[:space:]]+$');

-- Bản sao hàm của migration 20261216090000 + trường "banDo"
CREATE OR REPLACE FUNCTION cong_khai.lay_tai_lieu(p_ma text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT jsonb_build_object(
        'ma',       t.ma,
        'loai',     t.loai::text,
        'tieuDe',   t.tieu_de,
        'tuNgay',   to_char(t.tu_ngay, 'YYYY-MM-DD'),
        'denNgay',  to_char(t.den_ngay, 'YYYY-MM-DD'),
        'gio',      t.gio,
        'diaDiem',  t.dia_diem,
        'noiDung',  t.noi_dung,
        'doiNoiDungLuc', to_char((t.doi_noi_dung_luc AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh',
                                 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"'),
        'taiLieu',  COALESCE((
            SELECT jsonb_agg(
                       jsonb_build_object('ten', e.v ->> 'ten', 'url', e.v ->> 'url', 'loai', e.v ->> 'loai')
                       ORDER BY e.i)
            FROM jsonb_array_elements(t.tai_lieu) WITH ORDINALITY AS e(v, i)
            WHERE jsonb_typeof(e.v) = 'object'
        ), '[]'::jsonb),
        'banDo',    t.ban_do   -- MỚI
    )
    FROM public.tai_lieu_su_kien t
    WHERE p_ma ~ '^[A-HJKMNP-Z2-9]{8}$'
      AND t.ma = p_ma
      AND t.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu"
      AND t.xoa_luc IS NULL;
$$;

NOTIFY pgrst, 'reload schema';
