"use client";

// Form nhập / sửa 1 lịch vắng mặt. Chọn "Vắng trong bao lâu?" trước rồi mới chọn ngày:
//   Nửa ngày  → 1 ngày + buổi (Sáng / Chiều)
//   Cả ngày   → 1 ngày
//   Nhiều ngày → Từ ngày (từ sáng / từ chiều) … Đến ngày (hết buổi sáng / hết ngày)
// Dù chọn kiểu nào cũng lưu thành ĐÚNG 1 dòng (tuNgay, tuBuoi, denNgay, denBuoi).
// Kiểm tra trùng hiện ngay khi đang nhập (gọi server), và server kiểm tra lại lần nữa khi lưu.
// Component được mount lại mỗi lần mở (parent đặt key) nên state khởi tạo thẳng từ props.

import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import {
  kiemTraTrungLichVangMat,
  suaLichVangMat,
  taoLichVangMat,
  type LichVangMatInput,
} from "@/lib/actions/lich-vang-mat";
import {
  LOAI_VANG_MAT,
  LOAI_VANG_MAT_KEYS,
  SO_NGAY_NHAP_LUI,
  chuSoNgay,
  laChuoiNgay,
  moTaKhoang,
  ngayThang,
  soNgayLamViec,
  toN,
  toS,
  type BuoiKey,
  type KhoangVang,
  type LichVangMatRow,
  type LoaiVangMatKey,
  type NhanVienGon,
} from "@/lib/lich-vang-mat/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import ChonNgay from "./ChonNgay";

type Kieu = "nuaNgay" | "caNgay" | "nhieuNgay";

export type MoForm =
  | { kieu: "moi"; maNV: string; ngay: string; buoi?: BuoiKey }
  | { kieu: "sua"; row: LichVangMatRow };

const INPUT_GOC =
  "w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const INPUT = `h-11 ${INPUT_GOC}`;
const NHAN = "mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300";

function Chip({ chon, onClick, children, className = "" }: { chon: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
        chon
          ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
          : "border-gray-300 bg-white text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
      } ${className}`}
    >
      {children}
    </button>
  );
}

function kieuCua(r: KhoangVang): Kieu {
  if (r.tuNgay !== r.denNgay) return "nhieuNgay";
  return r.tuBuoi === r.denBuoi ? "nuaNgay" : "caNgay";
}

export default function NhapLichModal({
  mo,
  nguoiCoTheNhap,
  homNay,
  isAdmin,
  onClose,
  onDaLuu,
}: {
  mo: MoForm;
  nguoiCoTheNhap: NhanVienGon[];
  homNay: string;
  isAdmin: boolean;
  onClose: () => void;
  onDaLuu: (thongBao: string) => void;
}) {
  const sua = mo.kieu === "sua" ? mo.row : null;
  const kieuDau: Kieu = sua ? kieuCua(sua) : mo.kieu === "moi" && mo.buoi ? "nuaNgay" : "caNgay";
  const ngayDau = sua ? sua.tuNgay : mo.kieu === "moi" ? mo.ngay : homNay;

  const [maNV, setMaNV] = useState(sua ? sua.maNV : mo.kieu === "moi" ? mo.maNV : "");
  const [loai, setLoai] = useState<LoaiVangMatKey>(sua ? sua.loai : "CONG_TAC");
  const [kieu, setKieu] = useState<Kieu>(kieuDau);
  const [ngay, setNgay] = useState(ngayDau);
  const [buoi, setBuoi] = useState<BuoiKey>(sua ? sua.tuBuoi : mo.kieu === "moi" && mo.buoi ? mo.buoi : "SANG");
  const [tu, setTu] = useState(ngayDau);
  const [tuB, setTuB] = useState<BuoiKey>(sua && kieuDau === "nhieuNgay" ? sua.tuBuoi : "SANG");
  const [den, setDen] = useState(sua && kieuDau === "nhieuNgay" ? sua.denNgay : toS(toN(ngayDau) + 1));
  const [denB, setDenB] = useState<BuoiKey>(sua && kieuDau === "nhieuNgay" ? sua.denBuoi : "CHIEU");
  const [diaDiem, setDiaDiem] = useState(sua?.diaDiem ?? "");
  const [noiDung, setNoiDung] = useState(sua?.noiDung ?? "");
  const [dangLuu, setDangLuu] = useState(false);
  const [loiServer, setLoiServer] = useState("");
  const [trung, setTrung] = useState<string | null>(null);

  const L = LOAI_VANG_MAT[loai];
  const nguoiVang = nguoiCoTheNhap.find((x) => x.maNV === maNV);

  function chonKieu(k: Kieu) {
    if (k === kieu) return;
    if (k === "nhieuNgay") {
      setTu(ngay);
      setTuB(kieu === "nuaNgay" ? buoi : "SANG");
      setDen(laChuoiNgay(ngay) ? toS(toN(ngay) + 1) : "");
      setDenB("CHIEU");
    } else if (kieu === "nhieuNgay") {
      setNgay(tu);
    }
    setKieu(k);
  }

  const khoang: KhoangVang | null = useMemo(() => {
    if (kieu === "nuaNgay") return laChuoiNgay(ngay) ? { tuNgay: ngay, tuBuoi: buoi, denNgay: ngay, denBuoi: buoi } : null;
    if (kieu === "caNgay") return laChuoiNgay(ngay) ? { tuNgay: ngay, tuBuoi: "SANG", denNgay: ngay, denBuoi: "CHIEU" } : null;
    return laChuoiNgay(tu) && laChuoiNgay(den) ? { tuNgay: tu, tuBuoi: tuB, denNgay: den, denBuoi: denB } : null;
  }, [kieu, ngay, buoi, tu, tuB, den, denB]);

  const ngayMin = toS(toN(homNay) - SO_NGAY_NHAP_LUI);
  // Ngày nhỏ nhất chọn được trên lịch: Admin không giới hạn; sửa lịch dài ngày đang diễn ra thì vẫn
  // giữ được ngày bắt đầu cũ (lịch bấm chọn sẽ tự bỏ ngày đang có nếu ngày đó nhỏ hơn minDate).
  const minTu = isAdmin ? undefined : sua && sua.tuNgay < ngayMin ? sua.tuNgay : ngayMin;
  const loi = useMemo(() => {
    if (!maNV) return "Chọn người vắng.";
    if (!khoang) return "Chọn ngày.";
    if (kieu === "nhieuNgay" && toN(khoang.denNgay) <= toN(khoang.tuNgay)) {
      return 'Ngày kết thúc phải sau ngày bắt đầu. Vắng trong 1 ngày thì chọn "Cả ngày" hoặc "Nửa ngày".';
    }
    if (toN(khoang.denNgay) - toN(khoang.tuNgay) > 366) return "Một lịch dài tối đa 366 ngày — kiểm tra lại năm.";
    if (!isAdmin) {
      const giuNgayCu = sua && khoang.tuNgay === sua.tuNgay;
      if ((!giuNgayCu && khoang.tuNgay < ngayMin) || khoang.denNgay < ngayMin) {
        return `Chỉ nhập lùi tối đa ${SO_NGAY_NHAP_LUI} ngày (từ ${ngayThang(toN(ngayMin))}).`;
      }
    }
    return "";
  }, [maNV, khoang, kieu, isAdmin, sua, ngayMin]);

  // Báo trùng ngay khi đang nhập (chờ người dùng ngừng gõ 300ms rồi mới hỏi server)
  useEffect(() => {
    if (loi || !khoang) {
      setTrung(null);
      return;
    }
    let huy = false;
    const t = setTimeout(() => {
      kiemTraTrungLichVangMat({ maNV, ...khoang }, sua?.id)
        .then((kq) => {
          if (!huy) setTrung(kq.trung);
        })
        .catch(() => {
          if (!huy) setTrung(null);
        });
    }, 300);
    return () => {
      huy = true;
      clearTimeout(t);
    };
  }, [loi, khoang, maNV, sua?.id]);

  async function luu() {
    if (loi || !khoang || trung) return;
    setDangLuu(true);
    setLoiServer("");
    const input: LichVangMatInput = {
      maNV,
      loai,
      ...khoang,
      diaDiem: L.coNoiDen ? diaDiem : null,
      noiDung,
    };
    try {
      const kq = sua ? await suaLichVangMat(sua.id, input) : await taoLichVangMat(input);
      if (!kq.ok) {
        setLoiServer(kq.loi);
        return;
      }
      onDaLuu(sua ? "Đã cập nhật lịch" : `Đã nhập lịch: ${L.ten} – ${moTaKhoang(khoang)}`);
    } catch (e) {
      setLoiServer(loiThanThien(e, "Không lưu được lịch, vui lòng thử lại."));
    } finally {
      setDangLuu(false);
    }
  }

  const coNhieuNguoi = nguoiCoTheNhap.length > 1;

  return (
    <Modal isOpen onClose={dangLuu ? () => {} : onClose} className="m-4 max-w-[600px] p-5 sm:p-7">
      <h4 className="mb-5 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">
        {sua ? "Sửa lịch" : "Nhập lịch công tác / nghỉ phép"}
      </h4>

      <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
        {/* Người vắng: Lãnh đạo/Admin chọn được người cùng phòng/mọi người; khi sửa không đổi người */}
        {(coNhieuNguoi || sua) && (
          <div>
            <label className={NHAN}>Người vắng</label>
            {sua || !coNhieuNguoi ? (
              <p className="text-sm text-gray-800 dark:text-white/90">
                {sua ? sua.hoTen : nguoiVang?.hoTen}
                {(sua?.chucVu ?? nguoiVang?.chucVu) && (
                  <span className="text-gray-500"> · {sua?.chucVu ?? nguoiVang?.chucVu}</span>
                )}
              </p>
            ) : (
              <select value={maNV} onChange={(e) => setMaNV(e.target.value)} className={INPUT}>
                {nguoiCoTheNhap.map((x, i) => (
                  <option key={x.maNV} value={x.maNV}>
                    {x.hoTen}
                    {i === 0 ? " (tôi)" : ""}
                    {x.chucVu ? ` – ${x.chucVu}` : ""} · {x.tenPhong}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <div>
          <label className={NHAN}>
            Loại <span className="text-error-500">*</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {LOAI_VANG_MAT_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setLoai(k)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  loai === k
                    ? LOAI_VANG_MAT[k].chip
                    : "border-gray-300 bg-white text-gray-700 hover:border-gray-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                }`}
              >
                {LOAI_VANG_MAT[k].ten}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={NHAN}>
            Vắng trong bao lâu? <span className="text-error-500">*</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["nuaNgay", "Nửa ngày", "1 buổi sáng hoặc chiều"],
                ["caNgay", "Cả ngày", "trọn 1 ngày"],
                ["nhieuNgay", "Nhiều ngày", "từ ngày … đến ngày …"],
              ] as [Kieu, string, string][]
            ).map(([k, ten, goiY]) => (
              <Chip key={k} chon={kieu === k} onClick={() => chonKieu(k)} className="flex flex-col items-start">
                <span>{ten}</span>
                <span className="text-xs font-normal opacity-70">{goiY}</span>
              </Chip>
            ))}
          </div>
        </div>

        {kieu !== "nhieuNgay" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={NHAN}>Ngày</label>
              <ChonNgay value={ngay} minDate={minTu} onChange={setNgay} className={INPUT} />
            </div>
            {kieu === "nuaNgay" && (
              <div>
                <label className={NHAN}>Buổi</label>
                <div className="flex gap-2">
                  <Chip chon={buoi === "SANG"} onClick={() => setBuoi("SANG")} className="flex-1">
                    Sáng
                  </Chip>
                  <Chip chon={buoi === "CHIEU"} onClick={() => setBuoi("CHIEU")} className="flex-1">
                    Chiều
                  </Chip>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className={NHAN}>Từ ngày</label>
              <ChonNgay value={tu} minDate={minTu} onChange={setTu} className={INPUT} />
              <div className="flex gap-2">
                <Chip chon={tuB === "SANG"} onClick={() => setTuB("SANG")} className="flex-1">
                  Từ sáng
                </Chip>
                <Chip chon={tuB === "CHIEU"} onClick={() => setTuB("CHIEU")} className="flex-1">
                  Từ chiều
                </Chip>
              </div>
            </div>
            <div className="space-y-2">
              <label className={NHAN}>Đến ngày</label>
              <ChonNgay value={den} minDate={tu || undefined} onChange={setDen} className={INPUT} />
              <div className="flex gap-2">
                <Chip chon={denB === "SANG"} onClick={() => setDenB("SANG")} className="flex-1">
                  Hết buổi sáng
                </Chip>
                <Chip chon={denB === "CHIEU"} onClick={() => setDenB("CHIEU")} className="flex-1">
                  Hết ngày
                </Chip>
              </div>
            </div>
          </div>
        )}

        {khoang && !loi && (
          <div className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:bg-brand-500/10 dark:text-brand-300">
            Sẽ ghi nhận vắng: <b>{moTaKhoang(khoang)}</b> = {chuSoNgay(soNgayLamViec(khoang))}
          </div>
        )}
        {(loi || trung || loiServer) && (
          <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            ⚠ {loiServer || loi || trung}
            {!loiServer && !loi && trung && <div className="mt-1 text-xs opacity-80">Sửa ngày hoặc xoá lịch cũ trước.</div>}
          </div>
        )}

        {L.coNoiDen && (
          <div>
            <label className={NHAN}>{L.nhanNoiDen}</label>
            <input
              type="text"
              value={diaDiem}
              maxLength={200}
              placeholder={L.goiYNoiDen}
              onChange={(e) => setDiaDiem(e.target.value)}
              className={INPUT}
            />
          </div>
        )}

        <div>
          <label className={NHAN}>{loai === "NGHI_PHEP" ? "Ghi chú" : "Nội dung / ghi chú"}</label>
          <textarea
            value={noiDung}
            maxLength={2000}
            rows={3}
            onChange={(e) => setNoiDung(e.target.value)}
            className={`${INPUT_GOC} resize-y`}
          />
        </div>
      </div>

      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={dangLuu}
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.03]"
        >
          Huỷ
        </button>
        <button
          type="button"
          onClick={luu}
          disabled={dangLuu || !!loi || !!trung}
          className="flex items-center gap-2 rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-brand-300"
        >
          {dangLuu && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/70 border-t-transparent" />}
          {dangLuu ? "Đang lưu..." : "Lưu"}
        </button>
      </div>
    </Modal>
  );
}
