-- ============================================================================================
-- TÍNH NĂNG MỚI – Tài liệu tập huấn / cuộc họp + mã QR (12/2026)
--
-- Migration này CHỈ TẠO MỚI:
--   • 2 kiểu enum "LoaiSuKien", "TrangThaiTaiLieu"
--   • 1 bảng tai_lieu_su_kien (+ chỉ mục, ràng buộc CHECK, bật RLS)
--   • 1 schema riêng cong_khai với 2 hàm CHỈ ĐỌC cho trang công khai sytvl.pages.dev
-- KHÔNG sửa / xoá bất kỳ bảng, cột, dữ liệu nào đang có.
--
-- Chạy bằng: npx prisma migrate deploy   (KHÔNG dùng migrate dev / migrate reset trên dữ liệu thật)
-- Gỡ bỏ: xem docs/HUONG-DAN-TAI-LIEU.md, mục "Gỡ bỏ".
-- ============================================================================================

-- CreateEnum
CREATE TYPE "LoaiSuKien" AS ENUM ('TAP_HUAN', 'HOP', 'HOI_NGHI', 'KHAC');

-- CreateEnum
CREATE TYPE "TrangThaiTaiLieu" AS ENUM ('NHAP', 'CHO_DUYET', 'TRA_LAI', 'DA_DANG');

-- CreateTable
CREATE TABLE "tai_lieu_su_kien" (
    "id" SERIAL NOT NULL,
    "ma" VARCHAR(8) NOT NULL,
    "loai" "LoaiSuKien" NOT NULL DEFAULT 'TAP_HUAN',
    "tieu_de" VARCHAR(300) NOT NULL,
    "tu_ngay" DATE NOT NULL,
    "den_ngay" DATE,
    "gio" VARCHAR(5),
    "dia_diem" VARCHAR(200),
    "noi_dung" VARCHAR(5000),
    "tai_lieu" JSONB NOT NULL DEFAULT '[]',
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

    CONSTRAINT "tai_lieu_su_kien_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tai_lieu_su_kien_ma_key" ON "tai_lieu_su_kien"("ma");

-- CreateIndex
CREATE INDEX "tai_lieu_su_kien_trang_thai_tu_ngay_idx" ON "tai_lieu_su_kien"("trang_thai", "tu_ngay");

-- CreateIndex
CREATE INDEX "tai_lieu_su_kien_nguoi_tao_idx" ON "tai_lieu_su_kien"("nguoi_tao");


-- ============================================================================================
-- RÀNG BUỘC VIẾT TAY (Prisma schema không khai báo được CHECK) – database tự chặn dữ liệu sai.
-- Server Action vẫn kiểm tra trước và báo lỗi dễ hiểu; đây chỉ là lớp chặn cuối.
-- ============================================================================================
ALTER TABLE "tai_lieu_su_kien" ADD CONSTRAINT "chk_tlsk_ma"
    CHECK ("ma" ~ '^[A-HJKMNP-Z2-9]{8}$');                       -- 8 ký tự, không có 0/O, 1/I/L (dễ đọc nhầm)

ALTER TABLE "tai_lieu_su_kien" ADD CONSTRAINT "chk_tlsk_den_ngay"
    CHECK ("den_ngay" IS NULL OR "den_ngay" >= "tu_ngay");      -- kết thúc không trước bắt đầu

ALTER TABLE "tai_lieu_su_kien" ADD CONSTRAINT "chk_tlsk_gio"
    CHECK ("gio" IS NULL OR "gio" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');   -- dạng HH:mm

ALTER TABLE "tai_lieu_su_kien" ADD CONSTRAINT "chk_tlsk_tai_lieu"
    CHECK (jsonb_typeof("tai_lieu") = 'array' AND jsonb_array_length("tai_lieu") <= 30);

ALTER TABLE "tai_lieu_su_kien" ADD CONSTRAINT "chk_tlsk_dang_luc"
    CHECK ("trang_thai" <> 'DA_DANG' OR "dang_luc" IS NOT NULL);  -- đã đăng phải có thời điểm đăng

ALTER TABLE "tai_lieu_su_kien" ADD CONSTRAINT "chk_tlsk_ban_sua"
    CHECK ("ban_sua" IS NULL OR ("trang_thai" = 'DA_DANG' AND jsonb_typeof("ban_sua") = 'object'));


-- ============================================================================================
-- BẢO VỆ BẢNG KHỎI DATA API CỦA SUPABASE
-- Bật RLS và KHÔNG tạo policy nào → vai trò anon / authenticated của Data API không đọc được gì.
-- Prisma (QLCV) kết nối bằng chính tài khoản đã tạo bảng (chủ bảng) nên KHÔNG bị RLS chặn.
-- Thu hồi luôn quyền mặc định mà Supabase có thể đã cấp cho anon / authenticated trên bảng mới.
-- (Bọc trong khối DO để database không có các role này – VD chạy thử trên máy – không báo lỗi.)
-- ============================================================================================
ALTER TABLE "tai_lieu_su_kien" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE 'REVOKE ALL ON TABLE public.tai_lieu_su_kien FROM anon';
        EXECUTE 'REVOKE ALL ON SEQUENCE public.tai_lieu_su_kien_id_seq FROM anon';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'REVOKE ALL ON TABLE public.tai_lieu_su_kien FROM authenticated';
        EXECUTE 'REVOKE ALL ON SEQUENCE public.tai_lieu_su_kien_id_seq FROM authenticated';
    END IF;
END $$;


-- ============================================================================================
-- SCHEMA cong_khai – lớp đọc DUY NHẤT của trang công khai sytvl.pages.dev
-- Chỉ có 2 hàm, không có bảng hay view. Hàm chạy với quyền chủ hàm (SECURITY DEFINER) để đọc
-- bảng thật, nhưng CHỈ trả những gì được phép công khai:
--   • KHÔNG BAO GIỜ trả: id, trạng thái, cong_khai, người tạo/sửa/duyệt, ý kiến duyệt, ban_sua.
--   • danh_sach_tai_lieu: chỉ DA_DANG + cong_khai = true + chưa xoá.
--   • lay_tai_lieu: DA_DANG + chưa xoá, tìm đúng theo mã (công khai hay không đều được).
-- search_path = '' → mọi tên đều ghi đầy đủ schema, chống chèn hàm/bảng giả.
-- Muốn trang công khai dùng được: Supabase → API settings → Exposed schemas → thêm "cong_khai".
-- ============================================================================================
CREATE SCHEMA IF NOT EXISTS cong_khai;

-- Danh sách cho trang công khai. p_nam mặc định = năm hiện tại (giờ Việt Nam);
-- p_loai = TAP_HUAN | HOP | HOI_NGHI | KHAC, bỏ trống = mọi loại. Trả về 1 JSON:
-- { capNhat, homNay, nam, loai, cacNam[], demLoai{}, gan[], moiDang[], items[] }
CREATE OR REPLACE FUNCTION cong_khai.danh_sach_tai_lieu(p_nam integer DEFAULT NULL, p_loai text DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    WITH ts AS (
        SELECT
            (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS hom_nay,
            CASE
                WHEN p_nam BETWEEN 2000 AND 2100 THEN p_nam
                ELSE EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Ho_Chi_Minh'))::integer
            END AS nam,
            CASE
                WHEN upper(btrim(COALESCE(p_loai, ''))) IN ('TAP_HUAN', 'HOP', 'HOI_NGHI', 'KHAC')
                    THEN upper(btrim(p_loai))
                ELSE NULL
            END AS loai
    ),
    -- Tất cả tài liệu được công khai (mọi loại)
    cong_bo AS (
        SELECT t.*
        FROM public.tai_lieu_su_kien t
        WHERE t.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu"
          AND t.cong_khai
          AND t.xoa_luc IS NULL
    ),
    -- Theo loại đang xem
    theo_loai AS (
        SELECT c.* FROM cong_bo c, ts WHERE ts.loai IS NULL OR c.loai::text = ts.loai
    ),
    the AS (
        SELECT
            l.id,
            l.tu_ngay,
            l.gio,
            l.dang_luc,
            COALESCE(l.den_ngay, l.tu_ngay) AS ngay_cuoi,
            jsonb_build_object(
                'ma',        l.ma,
                'loai',      l.loai::text,
                'tieuDe',    l.tieu_de,
                'tuNgay',    to_char(l.tu_ngay, 'YYYY-MM-DD'),
                'denNgay',   to_char(l.den_ngay, 'YYYY-MM-DD'),
                'gio',       l.gio,
                'diaDiem',   l.dia_diem,
                'soTaiLieu', jsonb_array_length(l.tai_lieu),
                'coVideo',   l.tai_lieu @> '[{"loai":"video"}]'::jsonb,
                'dangLuc',   to_char((l.dang_luc AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh',
                                     'YYYY-MM-DD"T"HH24:MI:SS"+07:00"')
            ) AS j
        FROM theo_loai l
    )
    SELECT jsonb_build_object(
        'capNhat', to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"'),
        'homNay',  to_char(ts.hom_nay, 'YYYY-MM-DD'),
        'nam',     ts.nam,
        'loai',    ts.loai,
        -- Các năm có tài liệu (theo loại đang xem), mới nhất trước
        'cacNam', COALESCE((
            SELECT jsonb_agg(y ORDER BY y DESC)
            FROM (SELECT DISTINCT EXTRACT(YEAR FROM t.tu_ngay)::integer AS y FROM theo_loai t) n
        ), '[]'::jsonb),
        -- Số tài liệu từng loại trong năm đang xem (cho bộ lọc bên trái)
        'demLoai', (
            SELECT jsonb_build_object(
                'TAP_HUAN', count(*) FILTER (WHERE c.loai::text = 'TAP_HUAN'),
                'HOP',      count(*) FILTER (WHERE c.loai::text = 'HOP'),
                'HOI_NGHI', count(*) FILTER (WHERE c.loai::text = 'HOI_NGHI'),
                'KHAC',     count(*) FILTER (WHERE c.loai::text = 'KHAC'),
                'TAT_CA',   count(*)
            )
            FROM cong_bo c
            WHERE EXTRACT(YEAR FROM c.tu_ngay)::integer = ts.nam
        ),
        -- Đang diễn ra / hôm nay / 7 ngày tới (không phụ thuộc năm – qua năm mới vẫn đúng)
        'gan', COALESCE((
            SELECT jsonb_agg(x.j ORDER BY x.tu_ngay, x.gio NULLS FIRST, x.id)
            FROM the x
            WHERE x.ngay_cuoi >= ts.hom_nay AND x.tu_ngay <= ts.hom_nay + 7
        ), '[]'::jsonb),
        -- 12 tài liệu đăng gần nhất (mọi năm)
        'moiDang', COALESCE((
            SELECT jsonb_agg(m.j ORDER BY m.dang_luc DESC, m.id DESC)
            FROM (SELECT x.* FROM the x ORDER BY x.dang_luc DESC NULLS LAST, x.id DESC LIMIT 12) m
        ), '[]'::jsonb),
        -- Tài liệu của năm đang xem, mới nhất trước
        'items', COALESCE((
            SELECT jsonb_agg(x.j ORDER BY x.tu_ngay DESC, x.gio DESC NULLS LAST, x.id DESC)
            FROM the x
            WHERE EXTRACT(YEAR FROM x.tu_ngay)::integer = ts.nam
        ), '[]'::jsonb)
    )
    FROM ts;
$$;

-- Chi tiết 1 tài liệu theo đúng mã (dùng cho trang /tai-lieu/<loại>/<mã> và mã QR).
-- Không có / chưa đăng / đã xoá → trả NULL. Danh sách link được dựng lại, chỉ giữ ten, url, loai.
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
        ), '[]'::jsonb)
    )
    FROM public.tai_lieu_su_kien t
    WHERE p_ma ~ '^[A-HJKMNP-Z2-9]{8}$'
      AND t.ma = p_ma
      AND t.trang_thai = 'DA_DANG'::public."TrangThaiTaiLieu"
      AND t.xoa_luc IS NULL;
$$;

-- Quyền: mặc định Postgres cho PUBLIC gọi mọi hàm mới → thu hồi, chỉ cấp riêng cho anon (Data API).
REVOKE ALL ON SCHEMA cong_khai FROM PUBLIC;
REVOKE ALL ON FUNCTION cong_khai.danh_sach_tai_lieu(integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION cong_khai.lay_tai_lieu(text) FROM PUBLIC;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE 'GRANT USAGE ON SCHEMA cong_khai TO anon';
        EXECUTE 'GRANT EXECUTE ON FUNCTION cong_khai.danh_sach_tai_lieu(integer, text) TO anon';
        EXECUTE 'GRANT EXECUTE ON FUNCTION cong_khai.lay_tai_lieu(text) TO anon';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'REVOKE ALL ON FUNCTION cong_khai.danh_sach_tai_lieu(integer, text) FROM authenticated';
        EXECUTE 'REVOKE ALL ON FUNCTION cong_khai.lay_tai_lieu(text) FROM authenticated';
    END IF;
END $$;
