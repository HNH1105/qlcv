-- ============================================================================================
-- GỠ BỎ (CHỈ KHI CẦN QUAY LẠI NHƯ CŨ) – thư viện hướng dẫn, link rút gọn, lượt xem, bản đồ (17/12/2026)
-- Chạy trong Supabase → SQL Editor SAU KHI đã sao lưu. Mất toàn bộ dữ liệu của các phần mới.
-- Không đụng tài liệu họp (trừ cột ban_do) và thông báo chạy chữ.
-- Sau đó: xoá 3 thư mục migration 20261217110000/110100/110200, bỏ phần MỚI 17/12/2026 trong
-- schema.prisma (3 model, 3 enum, dòng banDo của TaiLieuSuKien) và chạy:
--   DELETE FROM _prisma_migrations WHERE migration_name LIKE '20261217110%';
-- ============================================================================================

DROP FUNCTION IF EXISTS cong_khai.danh_sach_thu_vien(text);
DROP FUNCTION IF EXISTS cong_khai.lay_thu_vien(text);
DROP FUNCTION IF EXISTS cong_khai.dem_xem(text);
DROP FUNCTION IF EXISTS cong_khai.mo_link(text);
DROP FUNCTION IF EXISTS cong_khai.dem_link(text);
DROP TABLE IF EXISTS public.tai_lieu_thu_vien;
DROP TABLE IF EXISTS public.luot_xem_tai_lieu;
DROP TABLE IF EXISTS public.link_rut_gon;
DROP TYPE IF EXISTS "NhomThuVien";
DROP TYPE IF EXISTS "ChuDeThuVien";
DROP TYPE IF EXISTS "DoiTuongThuVien";

-- Bản đồ: trả hàm lay_tai_lieu về bản cũ rồi bỏ cột
CREATE OR REPLACE FUNCTION cong_khai.lay_tai_lieu(p_ma text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT jsonb_build_object(
        'ma', t.ma, 'loai', t.loai::text, 'tieuDe', t.tieu_de,
        'tuNgay', to_char(t.tu_ngay, 'YYYY-MM-DD'), 'denNgay', to_char(t.den_ngay, 'YYYY-MM-DD'),
        'gio', t.gio, 'diaDiem', t.dia_diem, 'noiDung', t.noi_dung,
        'doiNoiDungLuc', to_char((t.doi_noi_dung_luc AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"'),
        'taiLieu', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('ten', e.v ->> 'ten', 'url', e.v ->> 'url', 'loai', e.v ->> 'loai') ORDER BY e.i)
            FROM jsonb_array_elements(t.tai_lieu) WITH ORDINALITY AS e(v, i)
            WHERE jsonb_typeof(e.v) = 'object'), '[]'::jsonb)
    )
    FROM public.tai_lieu_su_kien t
    WHERE p_ma ~ '^[A-HJKMNP-Z2-9]{8}$' AND t.ma = p_ma
      AND t.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu" AND t.xoa_luc IS NULL;
$$;
ALTER TABLE "tai_lieu_su_kien" DROP CONSTRAINT IF EXISTS "chk_tlsk_ban_do";
ALTER TABLE "tai_lieu_su_kien" DROP COLUMN IF EXISTS "ban_do";

NOTIFY pgrst, 'reload schema';
