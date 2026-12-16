-- ============================================================================================
-- TÍNH NĂNG MỚI – Thông báo chạy chữ (12/2026)
--
-- Migration này CHỈ TẠO MỚI:
--   • 2 kiểu enum "MucThongBaoChay", "TocDoThongBaoChay"
--   • 1 bảng thong_bao_chay (+ chỉ mục, ràng buộc CHECK, bật RLS)
--   • 1 hàm CHỈ ĐỌC cong_khai.thong_bao_chay() cho trang công khai sytvl.pages.dev
--     (schema cong_khai đã có từ migration 20261216090000_tai_lieu_su_kien)
-- KHÔNG sửa / xoá bất kỳ bảng, cột, dữ liệu nào đang có.
--
-- Chạy bằng: npx prisma migrate deploy   (KHÔNG dùng migrate dev / migrate reset trên dữ liệu thật)
-- Gỡ bỏ: xem docs/HUONG-DAN-THONG-BAO-CHAY.md, mục "Gỡ bỏ".
-- ============================================================================================

-- CreateEnum
CREATE TYPE "MucThongBaoChay" AS ENUM ('THUONG', 'KHAN');

-- CreateEnum
CREATE TYPE "TocDoThongBaoChay" AS ENUM ('CHAM', 'VUA', 'NHANH');

-- CreateTable
CREATE TABLE "thong_bao_chay" (
    "id" SERIAL NOT NULL,
    "noi_dung" VARCHAR(300) NOT NULL,
    "muc" "MucThongBaoChay" NOT NULL DEFAULT 'THUONG',
    "toc_do" "TocDoThongBaoChay" NOT NULL DEFAULT 'VUA',
    "lien_ket" VARCHAR(1000),
    "bat_dau" TIMESTAMP(3),
    "ket_thuc" TIMESTAMP(3),
    "dang_bat" BOOLEAN NOT NULL DEFAULT true,
    "hien_qlcv" BOOLEAN NOT NULL DEFAULT true,
    "hien_cong_khai" BOOLEAN NOT NULL DEFAULT false,
    "phong_ap_dung" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "thu_tu" INTEGER NOT NULL DEFAULT 0,
    "nguoi_tao" TEXT NOT NULL,
    "tao_luc" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nguoi_cap_nhat" TEXT,
    "cap_nhat_luc" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "thong_bao_chay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "thong_bao_chay_dang_bat_thu_tu_idx" ON "thong_bao_chay"("dang_bat", "thu_tu");

-- --------------------------------------------------------------------------------------------
-- Ràng buộc viết tay (Prisma không khai báo được) – lớp chặn cuối, Server Action vẫn kiểm tra trước
-- --------------------------------------------------------------------------------------------
ALTER TABLE "thong_bao_chay"
    ADD CONSTRAINT "chk_tbc_noi_dung" CHECK (length(btrim("noi_dung")) > 0),
    ADD CONSTRAINT "chk_tbc_lien_ket" CHECK ("lien_ket" IS NULL OR "lien_ket" ~ '^https://[^[:space:]]+$'),
    ADD CONSTRAINT "chk_tbc_thoi_gian" CHECK ("bat_dau" IS NULL OR "ket_thuc" IS NULL OR "ket_thuc" > "bat_dau"),
    ADD CONSTRAINT "chk_tbc_phong" CHECK ("phong_ap_dung" IS NULL OR cardinality("phong_ap_dung") <= 100);

-- --------------------------------------------------------------------------------------------
-- Bật RLS, KHÔNG tạo policy → vai trò anon / authenticated của Data API không đọc được bảng.
-- Prisma kết nối bằng chủ bảng nên không bị ảnh hưởng.
-- --------------------------------------------------------------------------------------------
ALTER TABLE "thong_bao_chay" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE 'REVOKE ALL ON TABLE public.thong_bao_chay FROM anon';
        EXECUTE 'REVOKE ALL ON SEQUENCE public.thong_bao_chay_id_seq FROM anon';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'REVOKE ALL ON TABLE public.thong_bao_chay FROM authenticated';
        EXECUTE 'REVOKE ALL ON SEQUENCE public.thong_bao_chay_id_seq FROM authenticated';
    END IF;
END $$;

-- --------------------------------------------------------------------------------------------
-- Hàm công khai: các thông báo ĐANG HIỆU LỰC có đánh dấu "hiện trên trang công khai".
-- Chỉ trả nội dung, mức, tốc độ, link. Không trả người tạo, phòng áp dụng, thời gian.
-- Cột thời gian lưu giờ UTC (kiểu Prisma) → so với now() quy về UTC.
-- --------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION cong_khai.thong_bao_chay()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'noiDung', t.noi_dung,
                'muc', t.muc::text,
                'tocDo', t.toc_do::text,
                'lienKet', t.lien_ket
            )
            ORDER BY t.thu_tu, t.id
        ),
        '[]'::jsonb
    )
    FROM public.thong_bao_chay t
    WHERE t.dang_bat
      AND t.hien_cong_khai
      AND (t.bat_dau IS NULL OR t.bat_dau <= (now() AT TIME ZONE 'UTC'))
      AND (t.ket_thuc IS NULL OR t.ket_thuc > (now() AT TIME ZONE 'UTC'));
$$;

REVOKE ALL ON FUNCTION cong_khai.thong_bao_chay() FROM PUBLIC;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE 'GRANT USAGE ON SCHEMA cong_khai TO anon';
        EXECUTE 'GRANT EXECUTE ON FUNCTION cong_khai.thong_bao_chay() TO anon';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'REVOKE ALL ON FUNCTION cong_khai.thong_bao_chay() FROM authenticated';
    END IF;
END $$;
