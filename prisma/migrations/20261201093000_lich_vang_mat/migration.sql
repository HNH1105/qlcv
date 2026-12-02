-- ============================================================================================
-- Lịch vắng mặt (công tác / nghỉ phép) — chỉ TẠO MỚI 3 kiểu enum + 1 bảng lich_vang_mat.
-- KHÔNG sửa/xoá bất kỳ bảng, cột, dữ liệu nào đang có.
-- Chạy bằng: npx prisma migrate deploy   (KHÔNG dùng migrate dev trên dữ liệu thật)
-- ============================================================================================

-- CreateEnum
CREATE TYPE "LoaiVangMat" AS ENUM ('CONG_TAC', 'NGHI_PHEP', 'HOC_TAP', 'KHAC');

-- CreateEnum
CREATE TYPE "BuoiTrongNgay" AS ENUM ('SANG', 'CHIEU');

-- CreateEnum
CREATE TYPE "TrangThaiVangMat" AS ENUM ('CHO_DUYET', 'DA_DUYET', 'TU_CHOI', 'DA_HUY');

-- CreateTable
CREATE TABLE "lich_vang_mat" (
    "id" SERIAL NOT NULL,
    "ma_nv" TEXT NOT NULL,
    "loai" "LoaiVangMat" NOT NULL,
    "tu_ngay" DATE NOT NULL,
    "tu_buoi" "BuoiTrongNgay" NOT NULL DEFAULT 'SANG',
    "den_ngay" DATE NOT NULL,
    "den_buoi" "BuoiTrongNgay" NOT NULL DEFAULT 'CHIEU',
    "dia_diem" TEXT,
    "noi_dung" TEXT,
    "trang_thai" "TrangThaiVangMat" NOT NULL DEFAULT 'DA_DUYET',
    "nguoi_duyet_id" TEXT,
    "duyet_luc" TIMESTAMP(3),
    "y_kien_duyet" TEXT,
    "nguoi_tao_id" TEXT NOT NULL,
    "tao_luc" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nguoi_cap_nhat_id" TEXT,
    "ngay_cap_nhat" TIMESTAMP(3) NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "xoa_luc" TIMESTAMP(3),
    "nguoi_xoa_id" TEXT,

    CONSTRAINT "lich_vang_mat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lich_vang_mat_tu_ngay_den_ngay_idx" ON "lich_vang_mat"("tu_ngay", "den_ngay");

-- CreateIndex
CREATE INDEX "lich_vang_mat_ma_nv_tu_ngay_idx" ON "lich_vang_mat"("ma_nv", "tu_ngay");

-- CreateIndex
CREATE INDEX "lich_vang_mat_trang_thai_idx" ON "lich_vang_mat"("trang_thai");

-- CreateIndex
CREATE INDEX "lich_vang_mat_is_deleted_idx" ON "lich_vang_mat"("is_deleted");

-- AddForeignKey
ALTER TABLE "lich_vang_mat" ADD CONSTRAINT "lich_vang_mat_ma_nv_fkey" FOREIGN KEY ("ma_nv") REFERENCES "nhan_vien"("ma_nv") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_vang_mat" ADD CONSTRAINT "lich_vang_mat_nguoi_tao_id_fkey" FOREIGN KEY ("nguoi_tao_id") REFERENCES "nhan_vien"("ma_nv") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_vang_mat" ADD CONSTRAINT "lich_vang_mat_nguoi_cap_nhat_id_fkey" FOREIGN KEY ("nguoi_cap_nhat_id") REFERENCES "nhan_vien"("ma_nv") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_vang_mat" ADD CONSTRAINT "lich_vang_mat_nguoi_duyet_id_fkey" FOREIGN KEY ("nguoi_duyet_id") REFERENCES "nhan_vien"("ma_nv") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_vang_mat" ADD CONSTRAINT "lich_vang_mat_nguoi_xoa_id_fkey" FOREIGN KEY ("nguoi_xoa_id") REFERENCES "nhan_vien"("ma_nv") ON DELETE SET NULL ON UPDATE CASCADE;


-- CHECK viết tay (Prisma schema không khai báo được): ngày/buổi kết thúc không được trước
-- ngày/buổi bắt đầu. Cùng 1 ngày thì chỉ chặn trường hợp "chiều → sáng".
ALTER TABLE "lich_vang_mat" ADD CONSTRAINT "chk_lvm_thu_tu_ngay" CHECK (
    "den_ngay" > "tu_ngay"
    OR ("den_ngay" = "tu_ngay" AND NOT ("tu_buoi" = 'CHIEU' AND "den_buoi" = 'SANG'))
);
