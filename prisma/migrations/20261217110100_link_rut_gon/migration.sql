-- ============================================================================================
-- TÍNH NĂNG MỚI (17/12/2026) – Link rút gọn sytvl.pages.dev/r/<mã>
--
-- Migration này CHỈ TẠO MỚI:
--   • 1 bảng link_rut_gon (+ chỉ mục, CHECK, bật RLS, khoá khỏi Data API)
--   • 2 hàm trong schema cong_khai: mo_link (chỉ đọc) và dem_link (chỉ cộng lượt mở)
-- KHÔNG sửa / xoá bảng, cột, hàm nào đang có. Dùng lại (chỉ tham chiếu) enum "TrangThaiTaiLieu".
-- Link chỉ tạo được trong QLCV (phải đăng nhập); admin duyệt xong link mới chạy.
--
-- Chạy bằng: npx prisma migrate deploy   (KHÔNG dùng migrate dev / migrate reset / db push)
-- ============================================================================================

CREATE TABLE "link_rut_gon" (
    "id" SERIAL NOT NULL,
    "ma" VARCHAR(40) NOT NULL,
    "tieu_de" VARCHAR(200) NOT NULL,
    "dich" VARCHAR(2000) NOT NULL,
    "dich_cho_duyet" VARCHAR(2000),
    "dang_bat" BOOLEAN NOT NULL DEFAULT true,
    "het_han" TIMESTAMP(3),
    "so_lan_mo" INTEGER NOT NULL DEFAULT 0,
    "mo_lan_cuoi" TIMESTAMP(3),
    "trang_thai" "TrangThaiTaiLieu" NOT NULL DEFAULT 'NHAP',
    "nguoi_tao" TEXT NOT NULL,
    "tao_luc" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nguoi_cap_nhat" TEXT,
    "cap_nhat_luc" TIMESTAMP(3) NOT NULL,
    "nguoi_duyet" TEXT,
    "duyet_luc" TIMESTAMP(3),
    "y_kien_duyet" VARCHAR(500),
    "xoa_luc" TIMESTAMP(3),

    CONSTRAINT "link_rut_gon_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "link_rut_gon_ma_key" ON "link_rut_gon"("ma");
CREATE INDEX "link_rut_gon_nguoi_tao_idx" ON "link_rut_gon"("nguoi_tao");

-- ma: chữ thường + số, nối bằng "-" (tự sinh 5 ký tự hoặc tự đặt VD "hoi-nghi-2027")
-- dich: đích ĐANG CHẠY; dich_cho_duyet: đích MỚI chờ admin duyệt (link đã chạy mà bị sửa đích)
ALTER TABLE "link_rut_gon"
    ADD CONSTRAINT "chk_lrg_ma"   CHECK (length("ma") BETWEEN 3 AND 40 AND "ma" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    ADD CONSTRAINT "chk_lrg_dich" CHECK ("dich" ~ '^https://[^[:space:]]+$'),
    ADD CONSTRAINT "chk_lrg_dich_cho_duyet"
        CHECK ("dich_cho_duyet" IS NULL OR ("trang_thai" = 'DA_DANG' AND "dich_cho_duyet" ~ '^https://[^[:space:]]+$')),
    ADD CONSTRAINT "chk_lrg_duyet" CHECK ("trang_thai" <> 'DA_DANG' OR "duyet_luc" IS NOT NULL),
    ADD CONSTRAINT "chk_lrg_so_lan_mo" CHECK ("so_lan_mo" >= 0);

ALTER TABLE "link_rut_gon" ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON TABLE public.link_rut_gon FROM %I', r);
            EXECUTE format('REVOKE ALL ON SEQUENCE public.link_rut_gon_id_seq FROM %I', r);
        END IF;
    END LOOP;
END $$;

-- Mở link rút gọn. Không có / đã xoá → NULL. Chỉ trả đích khi đã duyệt + đang bật + chưa hết hạn.
-- Trả kèm hetHan để worker tự kiểm tra lại khi đang dùng bản lưu đệm.
CREATE OR REPLACE FUNCTION cong_khai.mo_link(p_ma text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT CASE
        WHEN l.trang_thai <> 'DA_DANG'::public."TrangThaiTaiLieu" THEN jsonb_build_object('tinhTrang', 'chua-kich-hoat')
        WHEN NOT l.dang_bat THEN jsonb_build_object('tinhTrang', 'tam-tat')
        WHEN l.het_han IS NOT NULL AND l.het_han <= (now() AT TIME ZONE 'UTC') THEN jsonb_build_object('tinhTrang', 'het-han')
        ELSE jsonb_build_object('tinhTrang', 'ok', 'dich', l.dich,
                 'hetHan', to_char(l.het_han, 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
    END
    FROM public.link_rut_gon l
    WHERE length(p_ma) BETWEEN 3 AND 40 AND p_ma ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      AND l.ma = p_ma AND l.xoa_luc IS NULL;
$$;

-- Cộng 1 lượt mở (worker gọi, đã lọc bot + mỗi máy tối đa 1 lượt / 12 giờ).
-- KHÔNG đụng cap_nhat_luc (QLCV dùng cột này để chặn 2 người sửa đè nhau).
CREATE OR REPLACE FUNCTION cong_khai.dem_link(p_ma text)
RETURNS void LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
    UPDATE public.link_rut_gon
       SET so_lan_mo = so_lan_mo + 1, mo_lan_cuoi = (now() AT TIME ZONE 'UTC')
     WHERE ma = p_ma AND trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu" AND dang_bat AND xoa_luc IS NULL;
$$;

REVOKE ALL ON FUNCTION cong_khai.mo_link(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION cong_khai.dem_link(text) FROM PUBLIC;
DO $$
DECLARE f text;
BEGIN
    FOREACH f IN ARRAY ARRAY['mo_link(text)', 'dem_link(text)'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            EXECUTE 'GRANT USAGE ON SCHEMA cong_khai TO anon';
            EXECUTE 'GRANT EXECUTE ON FUNCTION cong_khai.' || f || ' TO anon';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            EXECUTE 'REVOKE ALL ON FUNCTION cong_khai.' || f || ' FROM authenticated';
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
