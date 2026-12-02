"use client";

// Trang Cá nhân → Lịch công tác: xem lịch vắng mặt của mình theo tuần, nhập / sửa / xoá.
// Lãnh đạo phòng/đơn vị (người cùng phòng) và Admin (mọi người) có thêm ô "Lịch của" để nhập hộ.

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import ToastProvider, { useToast } from "@/components/ca-nhan/ToastProvider";
import { getLichVangMatTuan, getNguoiCoTheNhapCho } from "@/lib/actions/lich-vang-mat";
import {
  coQuyenNhapCho,
  coQuyenSuaXoa,
  daKhoa,
  homNayVN,
  thuHaiCuaTuan,
  toN,
  toS,
  tuanCuaNgay,
  type BuoiKey,
  type LichVangMatRow,
  type NguoiDungQuyen,
  type NhanVienGon,
} from "@/lib/lich-vang-mat/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import TuanNav from "./TuanNav";
import LichTuanCaNhan from "./LichTuanCaNhan";
import NhapLichModal, { type MoForm } from "./NhapLichModal";
import ChiTietLichModal from "./ChiTietLichModal";

export default function LichCongTacCaNhanBoard() {
  return (
    <ToastProvider>
      <BoardContent />
    </ToastProvider>
  );
}

function BoardContent() {
  const user = useAuth();
  const { show } = useToast();
  const u: NguoiDungQuyen | null = user
    ? { maNV: user.maNV, maPhong: user.maPhong, quyen: user.quyen, isAdmin: !!user.isAdmin }
    : null;

  const [{ nam, tuan }, setTuan] = useState(() => tuanCuaNgay(toN(homNayVN())));
  const [nguoiCoTheNhap, setNguoiCoTheNhap] = useState<NhanVienGon[]>([]);
  const [maNVXem, setMaNVXem] = useState(user?.maNV ?? "");
  const [homNay, setHomNay] = useState(homNayVN());
  const [nhanVien, setNhanVien] = useState<NhanVienGon | null>(null);
  const [rows, setRows] = useState<LichVangMatRow[]>([]);
  const [dangTai, setDangTai] = useState(true);
  const [moForm, setMoForm] = useState<MoForm | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [chiTiet, setChiTiet] = useState<LichVangMatRow | null>(null);
  const lanTai = useRef(0);

  useEffect(() => {
    getNguoiCoTheNhapCho()
      .then(setNguoiCoTheNhap)
      .catch((e) => show("error", "Không tải được danh sách cán bộ", loiThanThien(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const taiLai = useCallback(() => {
    if (!maNVXem) return;
    const lan = ++lanTai.current;
    setDangTai(true);
    getLichVangMatTuan(nam, tuan, maNVXem)
      .then((kq) => {
        if (lan !== lanTai.current) return; // đã đổi tuần/người trong lúc chờ — bỏ kết quả cũ
        setHomNay(kq.homNay);
        setNhanVien(kq.nhanVien);
        setRows(kq.rows);
      })
      .catch((e) => {
        if (lan === lanTai.current) show("error", "Không tải được lịch", loiThanThien(e));
      })
      .finally(() => {
        if (lan === lanTai.current) setDangTai(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nam, tuan, maNVXem]);

  useEffect(() => {
    taiLai();
  }, [taiLai]);

  if (!user || !u) return null;

  const nvXem = nhanVien ?? nguoiCoTheNhap.find((x) => x.maNV === maNVXem) ?? null;
  const coTheNhap = !!nvXem && coQuyenNhapCho(u, nvXem);
  const n0 = thuHaiCuaTuan(nam, tuan);
  const nHomNay = toN(homNay);

  function moNhap(ngay?: string, buoi?: BuoiKey) {
    const macDinh = nHomNay >= n0 && nHomNay <= n0 + 6 ? homNay : toS(n0);
    setChiTiet(null);
    setFormKey((k) => k + 1);
    setMoForm({ kieu: "moi", maNV: coTheNhap ? maNVXem : user!.maNV, ngay: ngay ?? macDinh, buoi });
  }

  function coTheSua(r: LichVangMatRow) {
    return (
      coQuyenSuaXoa(u!, { maNV: r.maNV, maPhong: r.maPhong, nguoiTaoId: r.nguoiTao.maNV }) &&
      (u!.isAdmin || !daKhoa(r, homNay))
    );
  }

  const ds = nguoiCoTheNhap.length > 0 ? nguoiCoTheNhap : [];

  return (
    <div className="rounded-2xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-6 dark:border-white/[0.05]">
        <TuanNav nam={nam} tuan={tuan} onChange={(n, t) => setTuan({ nam: n, tuan: t })} />
        <button
          type="button"
          onClick={() => moNhap()}
          className="flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600"
        >
          Nhập lịch <span className="text-lg leading-none">+</span>
        </button>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          {ds.length > 1 ? (
            <label className="flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              Lịch của
              <select
                value={maNVXem}
                onChange={(e) => setMaNVXem(e.target.value)}
                className="h-[42px] rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              >
                {ds.map((x, i) => (
                  <option key={x.maNV} value={x.maNV}>
                    {x.hoTen}
                    {i === 0 ? " (tôi)" : ""}
                    {x.chucVu ? ` – ${x.chucVu}` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
              Lịch của {nvXem?.hoTen ?? user.hoTen}
            </h3>
          )}
          {dangTai && <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-brand-500" />}
        </div>

        <LichTuanCaNhan
          nam={nam}
          tuan={tuan}
          homNay={homNay}
          rows={rows}
          coTheNhap={coTheNhap}
          onNhapNhanh={(ngay, buoi) => moNhap(ngay, buoi)}
          onXem={setChiTiet}
        />

        <p className="text-xs text-gray-400">
          Bấm ô trống &quot;+ Sáng&quot; / &quot;+ Chiều&quot; để nhập nhanh đúng buổi đó. Bấm vào lịch để xem, sửa, xoá.
        </p>
      </div>

      {moForm && (
        <NhapLichModal
          key={formKey}
          mo={moForm}
          nguoiCoTheNhap={ds.length ? ds : [{ maNV: user.maNV, hoTen: user.hoTen, chucVu: user.chucVu, maPhong: user.maPhong, tenPhong: user.tenPhong }]}
          homNay={homNay}
          isAdmin={u.isAdmin}
          onClose={() => setMoForm(null)}
          onDaLuu={(tb) => {
            setMoForm(null);
            show("success", "Đã lưu", tb);
            taiLai();
          }}
        />
      )}

      {chiTiet && (
        <ChiTietLichModal
          row={chiTiet}
          coTheSua={coTheSua(chiTiet)}
          daKhoa={daKhoa(chiTiet, homNay)}
          onClose={() => setChiTiet(null)}
          onSua={() => {
            const r = chiTiet;
            setChiTiet(null);
            setFormKey((k) => k + 1);
            setMoForm({ kieu: "sua", row: r });
          }}
          onDaXoa={(tb) => {
            setChiTiet(null);
            show("success", "Đã xoá", tb);
            taiLai();
          }}
        />
      )}
    </div>
  );
}
