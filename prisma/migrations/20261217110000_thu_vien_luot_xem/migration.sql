-- ============================================================================================
-- TÍNH NĂNG MỚI (17/12/2026) – Thư viện "Hướng dẫn & phần mềm" + Lượt xem tài liệu
--
-- Migration này CHỈ TẠO MỚI:
--   • 3 kiểu enum "NhomThuVien", "ChuDeThuVien", "DoiTuongThuVien"
--   • 2 bảng tai_lieu_thu_vien, luot_xem_tai_lieu (+ chỉ mục, CHECK, bật RLS, khoá khỏi Data API)
--   • 3 hàm trong schema cong_khai (đã có từ migration 20261216090000):
--       danh_sach_thu_vien, lay_thu_vien (chỉ đọc) và dem_xem (chỉ cộng lượt xem)
-- KHÔNG sửa / xoá bảng, cột, hàm, enum nào đang có. Dùng lại (chỉ tham chiếu) enum
-- "TrangThaiTaiLieu" và CHỈ ĐỌC bảng tai_lieu_su_kien (để dem_xem biết tài liệu họp đã đăng chưa).
--
-- Chạy bằng: npx prisma migrate deploy   (KHÔNG dùng migrate dev / migrate reset / db push)
-- Gỡ bỏ (nếu cần): xem docs/HUONG-DAN-THU-VIEN-LINK.md mục "Gỡ bỏ".
-- ============================================================================================

-- --------------------------------------------------------------------------- 1. ENUM -------
CREATE TYPE "NhomThuVien" AS ENUM ('HUONG_DAN', 'KY_THUAT');
-- Chủ đề: 3 nhóm cố định (thứ tự ở đây = thứ tự hiện trên trang). Thêm nhóm: ALTER TYPE ... ADD VALUE.
CREATE TYPE "ChuDeThuVien" AS ENUM ('PHAN_MEM_DUNG_CHUNG', 'CHUYEN_MON', 'MAY_TINH_THIET_BI');
-- Dành cho: theo loại đơn vị. Bài không chọn loại nào = dành cho tất cả đơn vị.
CREATE TYPE "DoiTuongThuVien" AS ENUM ('CO_QUAN_SO', 'BENH_VIEN', 'TRAM_Y_TE', 'DON_VI_KHAC');

-- --------------------------------------------------------------------------- 2. THƯ VIỆN --
CREATE TABLE "tai_lieu_thu_vien" (
    "id" SERIAL NOT NULL,
    "ma" VARCHAR(9) NOT NULL,
    "nhom" "NhomThuVien" NOT NULL DEFAULT 'HUONG_DAN',
    "chu_de" "ChuDeThuVien" NOT NULL,
    "doi_tuong" "DoiTuongThuVien"[] DEFAULT ARRAY[]::"DoiTuongThuVien"[],
    "tieu_de" VARCHAR(300) NOT NULL,
    "noi_dung" VARCHAR(5000),
    "phien_ban" VARCHAR(50),
    "don_vi_bien_soan" VARCHAR(120),
    "tai_lieu" JSONB NOT NULL DEFAULT '[]',
    "ghim" BOOLEAN NOT NULL DEFAULT false,
    "thu_tu" INTEGER NOT NULL DEFAULT 0,
    "thay_bang" VARCHAR(9),
    "trang_thai" "TrangThaiTaiLieu" NOT NULL DEFAULT 'NHAP',
    "cong_khai" BOOLEAN NOT NULL DEFAULT true,
    "dang_luc" TIMESTAMP(3),
    "doi_noi_dung_luc" TIMESTAMP(3),
    "ban_sua" JSONB,
    "nguoi_tao" TEXT NOT NULL,
    "tao_luc" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nguoi_cap_nhat" TEXT,
    "cap_nhat_luc" TIMESTAMP(3) NOT NULL,
    "nguoi_duyet" TEXT,
    "duyet_luc" TIMESTAMP(3),
    "y_kien_duyet" VARCHAR(500),
    "xoa_luc" TIMESTAMP(3),

    CONSTRAINT "tai_lieu_thu_vien_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tai_lieu_thu_vien_ma_key" ON "tai_lieu_thu_vien"("ma");
CREATE INDEX "tai_lieu_thu_vien_nhom_trang_thai_idx" ON "tai_lieu_thu_vien"("nhom", "trang_thai");
CREATE INDEX "tai_lieu_thu_vien_nguoi_tao_idx" ON "tai_lieu_thu_vien"("nguoi_tao");

-- Lưới an toàn cuối (QLCV đã kiểm tra trước khi ghi)
ALTER TABLE "tai_lieu_thu_vien"
    ADD CONSTRAINT "chk_tltv_ma"        CHECK ("ma" ~ '^[A-HJKMNP-Z2-9]{9}$'),  -- 9 ký tự ≠ 8 ký tự của tài liệu họp
    ADD CONSTRAINT "chk_tltv_tai_lieu"  CHECK (CASE WHEN jsonb_typeof("tai_lieu") = 'array'
                                                    THEN jsonb_array_length("tai_lieu") <= 30 ELSE false END),
    ADD CONSTRAINT "chk_tltv_dang_luc"  CHECK ("trang_thai" <> 'DA_DANG' OR "dang_luc" IS NOT NULL),
    ADD CONSTRAINT "chk_tltv_ban_sua"   CHECK ("ban_sua" IS NULL OR ("trang_thai" = 'DA_DANG' AND jsonb_typeof("ban_sua") = 'object')),
    ADD CONSTRAINT "chk_tltv_thay_bang" CHECK ("thay_bang" IS NULL OR ("thay_bang" ~ '^[A-HJKMNP-Z2-9]{9}$' AND "thay_bang" <> "ma"));

-- --------------------------------------------------------------------------- 3. LƯỢT XEM --
-- Dùng chung cho tài liệu họp (mã 8 ký tự) và thư viện (mã 9 ký tự) → KHÔNG phải thêm cột vào
-- bảng cũ. Chỉ hàm cong_khai.dem_xem ghi; QLCV chỉ đọc.
CREATE TABLE "luot_xem_tai_lieu" (
    "ma" VARCHAR(9) NOT NULL,
    "luot" INTEGER NOT NULL DEFAULT 0,
    "xem_lan_cuoi" TIMESTAMP(3),

    CONSTRAINT "luot_xem_tai_lieu_pkey" PRIMARY KEY ("ma")
);

ALTER TABLE "luot_xem_tai_lieu"
    ADD CONSTRAINT "chk_lxtl_ma"   CHECK ("ma" ~ '^[A-HJKMNP-Z2-9]{8,9}$'),
    ADD CONSTRAINT "chk_lxtl_luot" CHECK ("luot" >= 0);

-- --------------------------------------------------------------------------- 4. KHOÁ BẢNG --
-- Bật RLS, không tạo policy nào → Data API (anon / authenticated) không đọc / ghi được.
-- Prisma (QLCV) kết nối bằng role postgres nên không bị ảnh hưởng. Trang công khai chỉ dùng hàm.
ALTER TABLE "tai_lieu_thu_vien" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "luot_xem_tai_lieu" ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON TABLE public.tai_lieu_thu_vien FROM %I', r);
            EXECUTE format('REVOKE ALL ON SEQUENCE public.tai_lieu_thu_vien_id_seq FROM %I', r);
            EXECUTE format('REVOKE ALL ON TABLE public.luot_xem_tai_lieu FROM %I', r);
        END IF;
    END LOOP;
END $$;

-- --------------------------------------------------------------------------- 5. HÀM CÔNG KHAI
-- Danh sách thư viện. p_nhom = HUONG_DAN | KY_THUAT → "items" của nhóm đó; bỏ trống → items rỗng
-- (trang chủ chỉ cần "ghim" + "demNhom"). Chỉ DA_DANG + cong_khai + chưa xoá, và ẨN bài đã có bản
-- mới (thay_bang trỏ tới bài đã đăng). doiTuong rỗng = tất cả đơn vị; lọc theo đơn vị làm ở trình
-- duyệt (dữ liệu ít). KHÔNG trả: id, người tạo/duyệt, ý kiến duyệt, ban_sua, link tài liệu.
CREATE OR REPLACE FUNCTION cong_khai.danh_sach_thu_vien(p_nhom text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    WITH tham AS (
        SELECT CASE WHEN upper(btrim(COALESCE(p_nhom, ''))) IN ('HUONG_DAN', 'KY_THUAT')
                    THEN upper(btrim(p_nhom)) END AS nhom
    ),
    cong_bo AS (
        SELECT t.* FROM public.tai_lieu_thu_vien t
        WHERE t.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu" AND t.cong_khai AND t.xoa_luc IS NULL
          AND NOT EXISTS (
              SELECT 1 FROM public.tai_lieu_thu_vien m
              WHERE t.thay_bang IS NOT NULL AND m.ma = t.thay_bang
                AND m.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu" AND m.xoa_luc IS NULL)
    ),
    the AS (
        SELECT c.id, c.nhom, c.chu_de, c.ghim, c.thu_tu,
               COALESCE(c.doi_noi_dung_luc, c.dang_luc) AS moi_luc,
               jsonb_build_object(
                   'ma', c.ma, 'nhom', c.nhom::text, 'chuDe', c.chu_de::text, 'tieuDe', c.tieu_de,
                   'doiTuong', to_jsonb(COALESCE(c.doi_tuong::text[], ARRAY[]::text[])),
                   'phienBan', c.phien_ban, 'ghim', c.ghim,
                   'soTaiLieu', jsonb_array_length(c.tai_lieu),
                   'coVideo', c.tai_lieu @> '[{"loai":"video"}]'::jsonb,
                   'capNhat', to_char((COALESCE(c.doi_noi_dung_luc, c.dang_luc) AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh',
                                      'YYYY-MM-DD"T"HH24:MI:SS"+07:00"')
               ) AS j
        FROM cong_bo c
    )
    SELECT jsonb_build_object(
        'capNhat', to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"'),
        'nhom', tham.nhom,
        'demNhom', (SELECT jsonb_build_object(
                        'HUONG_DAN', count(*) FILTER (WHERE c.nhom = 'HUONG_DAN'),
                        'KY_THUAT',  count(*) FILTER (WHERE c.nhom = 'KY_THUAT'))
                    FROM cong_bo c),
        'ghim', COALESCE((SELECT jsonb_agg(g.j ORDER BY g.thu_tu, g.moi_luc DESC, g.id DESC)
                          FROM (SELECT x.* FROM the x WHERE x.ghim
                                ORDER BY x.thu_tu, x.moi_luc DESC, x.id DESC LIMIT 8) g), '[]'::jsonb),
        'items', COALESCE((SELECT jsonb_agg(x.j ORDER BY x.chu_de, x.ghim DESC, x.thu_tu, x.moi_luc DESC, x.id DESC)
                           FROM the x WHERE x.nhom::text = tham.nhom), '[]'::jsonb)
    ) FROM tham;
$$;

-- Chi tiết 1 bài theo mã 9 ký tự (kể cả bài "không công khai" – ai có mã / QR là mở được).
-- Link dựng lại chỉ gồm ten, url, loai (không lộ trường lạ nếu JSON có thêm).
-- thayBang: bài mới thay thế (chỉ khi bài mới đã đăng, chưa xoá) → trang hiện dải "đã có bản mới".
CREATE OR REPLACE FUNCTION cong_khai.lay_thu_vien(p_ma text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT jsonb_build_object(
        'ma', t.ma, 'nhom', t.nhom::text, 'chuDe', t.chu_de::text, 'tieuDe', t.tieu_de, 'noiDung', t.noi_dung,
        'doiTuong', to_jsonb(COALESCE(t.doi_tuong::text[], ARRAY[]::text[])),
        'phienBan', t.phien_ban, 'donViBienSoan', t.don_vi_bien_soan,
        'dangLuc', to_char((t.dang_luc AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"'),
        'doiNoiDungLuc', to_char((t.doi_noi_dung_luc AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"'),
        'thayBang', (SELECT jsonb_build_object('ma', m.ma, 'nhom', m.nhom::text, 'tieuDe', m.tieu_de)
                     FROM public.tai_lieu_thu_vien m
                     WHERE t.thay_bang IS NOT NULL AND m.ma = t.thay_bang
                       AND m.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu" AND m.xoa_luc IS NULL),
        'taiLieu', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('ten', e.v ->> 'ten', 'url', e.v ->> 'url', 'loai', e.v ->> 'loai') ORDER BY e.i)
            FROM jsonb_array_elements(t.tai_lieu) WITH ORDINALITY AS e(v, i)
            WHERE jsonb_typeof(e.v) = 'object'), '[]'::jsonb)
    )
    FROM public.tai_lieu_thu_vien t
    WHERE p_ma ~ '^[A-HJKMNP-Z2-9]{9}$' AND t.ma = p_ma
      AND t.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu" AND t.xoa_luc IS NULL;
$$;

-- Cộng 1 lượt xem khi mở trang chi tiết (worker gọi, đã lọc bot + mỗi máy tối đa 1 lượt / 12 giờ).
-- Chỉ cho bài đã đăng, chưa xoá: tài liệu họp (8 ký tự) hoặc thư viện (9 ký tự).
-- Chỉ ĐỌC bảng tai_lieu_su_kien, không sửa.
CREATE OR REPLACE FUNCTION cong_khai.dem_xem(p_ma text)
RETURNS void LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
    INSERT INTO public.luot_xem_tai_lieu AS l (ma, luot, xem_lan_cuoi)
    SELECT p_ma, 1, (now() AT TIME ZONE 'UTC')
    WHERE (p_ma ~ '^[A-HJKMNP-Z2-9]{8}$' AND EXISTS (
              SELECT 1 FROM public.tai_lieu_su_kien t
              WHERE t.ma = p_ma AND t.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu" AND t.xoa_luc IS NULL))
       OR (p_ma ~ '^[A-HJKMNP-Z2-9]{9}$' AND EXISTS (
              SELECT 1 FROM public.tai_lieu_thu_vien t
              WHERE t.ma = p_ma AND t.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu" AND t.xoa_luc IS NULL))
    ON CONFLICT (ma) DO UPDATE SET luot = l.luot + 1, xem_lan_cuoi = EXCLUDED.xem_lan_cuoi;
$$;

-- Quyền: chỉ anon (worker Cloudflare dùng publishable key) gọi được; authenticated không.
REVOKE ALL ON FUNCTION cong_khai.danh_sach_thu_vien(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION cong_khai.lay_thu_vien(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION cong_khai.dem_xem(text) FROM PUBLIC;
DO $$
DECLARE f text;
BEGIN
    FOREACH f IN ARRAY ARRAY['danh_sach_thu_vien(text)', 'lay_thu_vien(text)', 'dem_xem(text)'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            EXECUTE 'GRANT USAGE ON SCHEMA cong_khai TO anon';
            EXECUTE 'GRANT EXECUTE ON FUNCTION cong_khai.' || f || ' TO anon';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            EXECUTE 'REVOKE ALL ON FUNCTION cong_khai.' || f || ' FROM authenticated';
        END IF;
    END LOOP;
END $$;

-- Báo PostgREST (Supabase Data API) nạp lại danh sách hàm ngay
NOTIFY pgrst, 'reload schema';
