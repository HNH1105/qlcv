"use client";

// ==========================================================================================
// MỚI (17/12/2026) – Trang "Hướng dẫn & phần mềm" (/thu-vien) trong QLCV.
//   • Mọi cán bộ: tab "Của tôi" – thêm hướng dẫn, gửi duyệt, gửi bản sửa, lấy mã QR khi đã đăng.
//   • Admin: thêm tab "Chờ duyệt (n)", "Tất cả", "Đã xoá" – duyệt / trả lại, ghim, đánh dấu bản mới,
//     gỡ, xoá, khôi phục; đăng nhóm "Kỹ thuật" (file cài đặt).
// Trang công khai: sytvl.pages.dev/tai-lieu/huong-dan/ và /tai-lieu/ky-thuat/
// ==========================================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import ToastProvider, { useToast } from "@/components/ca-nhan/ToastProvider";
import ConfirmDialog from "@/components/ca-nhan/ConfirmDialog";
import {
  doiCongKhaiThuVien,
  getThuVien,
  getThuVienDanhSach,
  goThuVien,
  huyBanSuaThuVien,
  khoiPhucThuVien,
  xoaThuVien,
  type DanhSachThuVien,
} from "@/lib/actions/thu-vien";
import { SO_NGAY_GIU_BAN_XOA, thoiDiemVN } from "@/lib/tai-lieu/chung";
import { NHOM_THU_VIEN, NHOM_THU_VIEN_KEYS, duongDanThuVien, moTaDoiTuong, quyenThuVien, type NhomThuVienKey, type TabThuVien, type ThuVienRow } from "@/lib/thu-vien/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import { INPUT, NUT_CHINH, NUT_NHO, NhanTrangThai, XoayTron } from "@/components/tai-lieu/chung-ui";
import MaQrChungModal from "@/components/qr/MaQrChungModal";
import { NhanChuDe, NhanNhom } from "./chung-ui";
import NhapThuVienModal, { type MoFormThuVien } from "./NhapThuVienModal";
import DuyetThuVienModal from "./DuyetThuVienModal";
import ThayBangModal from "./ThayBangModal";

type XacNhan = { tieuDe: string; moTa: string; ghiChu?: string; nut: string; chay: () => Promise<{ ok: true } | { ok: false; loi: string }>; thongBao: string };

const TEN_TAB: Record<TabThuVien, string> = { "cua-toi": "Của tôi", "cho-duyet": "Chờ duyệt", "tat-ca": "Tất cả", "da-xoa": "Đã xoá" };
const TAB_HOP_LE: TabThuVien[] = ["cua-toi", "cho-duyet", "tat-ca", "da-xoa"];

export default function ThuVienBoard({ tabDau }: { tabDau?: string }) {
  return (
    <ToastProvider>
      <BoardContent tabDau={tabDau} />
    </ToastProvider>
  );
}

function BoardContent({ tabDau }: { tabDau?: string }) {
  const { show } = useToast();
  const [tab, setTab] = useState<TabThuVien>(TAB_HOP_LE.includes(tabDau as TabThuVien) ? (tabDau as TabThuVien) : "cua-toi");
  const [nhom, setNhom] = useState<NhomThuVienKey | null>(null);
  const [tuKhoa, setTuKhoa] = useState("");
  const [tuKhoaTre, setTuKhoaTre] = useState("");
  const [data, setData] = useState<DanhSachThuVien | null>(null);
  const [dangTai, setDangTai] = useState(true);
  const [moForm, setMoForm] = useState<MoFormThuVien | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [duyet, setDuyet] = useState<ThuVienRow | null>(null);
  const [qr, setQr] = useState<ThuVienRow | null>(null);
  const [thayBang, setThayBang] = useState<ThuVienRow | null>(null);
  const [xacNhan, setXacNhan] = useState<XacNhan | null>(null);
  const [dangXacNhan, setDangXacNhan] = useState(false);
  const [dangMo, setDangMo] = useState<number | null>(null);
  const lanTai = useRef(0);

  useEffect(() => {
    if (TAB_HOP_LE.includes(tabDau as TabThuVien)) setTab(tabDau as TabThuVien);
  }, [tabDau]);

  useEffect(() => {
    const t = setTimeout(() => setTuKhoaTre(tuKhoa), 300);
    return () => clearTimeout(t);
  }, [tuKhoa]);

  const taiLai = useCallback(() => {
    const lan = ++lanTai.current;
    setDangTai(true);
    getThuVienDanhSach({ tab, nhom, tuKhoa: tuKhoaTre })
      .then((kq) => {
        if (lan !== lanTai.current) return;
        setData(kq);
        if (kq.tab !== tab) setTab(kq.tab);
        if (kq.laAdmin) window.dispatchEvent(new Event("qlcv:cho-duyet")); // MỚI 17/12/2026 – cập nhật chấm đỏ "Chờ duyệt" ở menu
      })
      .catch((e) => {
        if (lan === lanTai.current) show("error", "Không tải được danh sách", loiThanThien(e));
      })
      .finally(() => {
        if (lan === lanTai.current) setDangTai(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, nhom, tuKhoaTre]);

  useEffect(() => {
    taiLai();
  }, [taiLai]);

  const laAdmin = !!data?.laAdmin;
  const u = { maNV: data?.maNV ?? "", isAdmin: laAdmin };
  const tabs: TabThuVien[] = laAdmin ? TAB_HOP_LE : ["cua-toi"];

  async function moVoiBanMoi(id: number, lam: (r: ThuVienRow) => void) {
    setDangMo(id);
    try {
      const kq = await getThuVien(id);
      if (!kq.ok) {
        show("error", "Không mở được", kq.loi);
        taiLai();
        return;
      }
      lam(kq.row);
    } catch (e) {
      show("error", "Không mở được", loiThanThien(e));
    } finally {
      setDangMo(null);
    }
  }

  async function chayXacNhan() {
    if (!xacNhan) return;
    setDangXacNhan(true);
    try {
      const kq = await xacNhan.chay();
      if (!kq.ok) show("error", "Chưa thực hiện được", kq.loi);
      else show("success", "Xong", xacNhan.thongBao);
      setXacNhan(null);
      taiLai();
    } catch (e) {
      show("error", "Có lỗi", loiThanThien(e));
    } finally {
      setDangXacNhan(false);
    }
  }

  function nutThaoTac(r: ThuVienRow) {
    const q = quyenThuVien(u, { ...r, nguoiTao: r.nguoiTao.maNV });
    const url = data?.goc && r.trangThai === "DA_DANG" ? duongDanThuVien(data.goc, r.nhom, r.ma) : null;
    return (
      <div className="flex flex-wrap gap-1.5">
        {(q.duyet || q.duyetBanSua) && (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md bg-brand-500 px-2 py-1 text-xs font-medium text-white hover:bg-brand-600"
            onClick={() => moVoiBanMoi(r.id, setDuyet)}
          >
            {q.duyetBanSua && !q.duyet ? "Duyệt bản sửa" : "Duyệt"}
          </button>
        )}
        {q.sua && (
          <button
            type="button"
            className={NUT_NHO}
            onClick={() =>
              moVoiBanMoi(r.id, (row) => {
                setFormKey((k) => k + 1);
                setMoForm({ kieu: "sua", row });
              })
            }
          >
            {r.trangThai === "DA_DANG" && !laAdmin ? (r.banSua ? "Sửa bản sửa" : "Sửa / cập nhật") : "Sửa"}
          </button>
        )}
        {q.maQr && (
          <button type="button" className={NUT_NHO} onClick={() => setQr(r)}>
            Mã QR
          </button>
        )}
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className={NUT_NHO}>
            Xem trang ↗
          </a>
        )}
        {q.doiCongKhai && (
          <button
            type="button"
            className={NUT_NHO}
            onClick={() =>
              setXacNhan({
                tieuDe: r.congKhai ? "Chuyển sang Không công khai?" : "Chuyển sang Công khai?",
                moTa: r.congKhai ? "Bài sẽ không hiện trong thư viện nữa, nhưng ai có mã QR / link vẫn mở được." : "Bài sẽ hiện trong thư viện công khai.",
                nut: "Đồng ý",
                chay: () => doiCongKhaiThuVien(r.id, !r.congKhai, r.capNhatLuc),
                thongBao: "Đã đổi chế độ hiển thị.",
              })
            }
          >
            {r.congKhai ? "Ẩn khỏi danh sách" : "Hiện trên danh sách"}
          </button>
        )}
        {q.datThayBang && (
          <button type="button" className={NUT_NHO} onClick={() => moVoiBanMoi(r.id, setThayBang)}>
            {r.thayBang ? "Bản mới…" : "Đã có bản mới…"}
          </button>
        )}
        {q.huyBanSua && (
          <button
            type="button"
            className={NUT_NHO}
            onClick={() =>
              setXacNhan({
                tieuDe: "Huỷ bản sửa?",
                moTa: "Bản sửa đang chờ / bị trả lại sẽ bị bỏ. Bản đang công khai giữ nguyên.",
                nut: "Huỷ bản sửa",
                chay: () => huyBanSuaThuVien(r.id, r.capNhatLuc),
                thongBao: "Đã huỷ bản sửa.",
              })
            }
          >
            Huỷ bản sửa
          </button>
        )}
        {q.go && (
          <button
            type="button"
            className={NUT_NHO}
            onClick={() =>
              setXacNhan({
                tieuDe: "Gỡ bài xuống?",
                moTa: `"${r.tieuDe}" sẽ chuyển về Nháp: trang công khai và mã QR báo "chưa sẵn sàng". Đăng lại thì mã QR dùng tiếp được.`,
                nut: "Gỡ xuống",
                chay: () => goThuVien(r.id, r.capNhatLuc),
                thongBao: "Đã gỡ về Nháp.",
              })
            }
          >
            Gỡ xuống
          </button>
        )}
        {q.xoa && (
          <button
            type="button"
            className={`${NUT_NHO} text-error-600`}
            onClick={() =>
              setXacNhan({
                tieuDe: "Xoá bài?",
                moTa: `"${r.tieuDe}" sẽ bị xoá${r.trangThai === "DA_DANG" ? ", mã QR báo \"Không tìm thấy\"" : ""}.`,
                ghiChu: `Admin khôi phục được trong ${SO_NGAY_GIU_BAN_XOA} ngày, sau đó xoá hẳn.`,
                nut: "Xoá",
                chay: () => xoaThuVien(r.id, r.capNhatLuc),
                thongBao: "Đã xoá.",
              })
            }
          >
            Xoá
          </button>
        )}
        {q.khoiPhuc && (
          <button
            type="button"
            className={NUT_NHO}
            onClick={() =>
              setXacNhan({
                tieuDe: "Khôi phục bài?",
                moTa: `"${r.tieuDe}" trở lại đúng trạng thái trước khi xoá.`,
                nut: "Khôi phục",
                chay: () => khoiPhucThuVien(r.id),
                thongBao: "Đã khôi phục.",
              })
            }
          >
            Khôi phục
          </button>
        )}
        {dangMo === r.id && <XoayTron />}
      </div>
    );
  }

  function nhanPhu(r: ThuVienRow) {
    return (
      <>
        {r.ghim && <span className="rounded-full bg-brand-500 px-2 py-0.5 text-xs font-semibold text-white">GHIM</span>}
        {r.thayBang && (
          <span className="rounded-full bg-warning-50 px-2 py-0.5 text-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-400" title={r.thayBangTieuDe ?? r.thayBang}>
            Đã có bản mới
          </span>
        )}
        {r.banSua?.trangThai === "CHO_DUYET" && (
          <span className="rounded-full bg-[#F4F3FF] px-2 py-0.5 text-xs font-medium text-[#5925DC] dark:bg-[#7A5AF8]/15 dark:text-[#BDB4FE]">Có bản sửa chờ duyệt</span>
        )}
        {r.banSua?.trangThai === "TRA_LAI" && (
          <span className="rounded-full bg-error-50 px-2 py-0.5 text-xs font-medium text-error-700 dark:bg-error-500/15 dark:text-error-400" title={r.banSua.yKien ?? ""}>
            Bản sửa bị trả lại
          </span>
        )}
      </>
    );
  }

  function yKienTraLai(r: ThuVienRow) {
    const yk = r.trangThai === "TRA_LAI" ? r.yKienDuyet : r.banSua?.trangThai === "TRA_LAI" ? r.banSua.yKien : null;
    if (!yk) return null;
    return (
      <div className="mt-1 rounded bg-error-50 px-2 py-1 text-xs text-error-700 dark:bg-error-500/10 dark:text-error-400">
        <b>Ý kiến admin:</b> {yk}
      </div>
    );
  }

  const rows = data?.rows ?? [];
  const coLoi = (r: ThuVienRow) => r.trangThai === "TRA_LAI" || r.banSua?.trangThai === "TRA_LAI";

  return (
    <div className="rounded-2xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-6 dark:border-white/[0.05]">
        <div className="flex flex-wrap gap-1 rounded-lg bg-gray-100 p-1 dark:bg-gray-900">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                tab === t ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
              }`}
            >
              {TEN_TAB[t]}
              {t === "cho-duyet" && (data?.demChoDuyet ?? 0) > 0 && <span className="ml-1.5 rounded-full bg-error-500 px-1.5 py-0.5 text-xs text-white">{data?.demChoDuyet}</span>}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setFormKey((k) => k + 1);
            setMoForm({ kieu: "moi" });
          }}
          className={NUT_CHINH}
        >
          Thêm hướng dẫn <span className="text-lg leading-none">+</span>
        </button>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {laAdmin && data && !data.goc && (
          <div className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
            Chưa đặt biến môi trường <code>TAI_LIEU_URL</code> trên Vercel → chưa tạo được mã QR.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <input type="search" value={tuKhoa} onChange={(e) => setTuKhoa(e.target.value)} placeholder="Tìm theo tiêu đề hoặc mã…" className={`${INPUT} max-w-xs`} />
          <select
            value={nhom ?? ""}
            onChange={(e) => setNhom((e.target.value || null) as NhomThuVienKey | null)}
            className="h-11 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
          >
            <option value="">Tất cả nhóm</option>
            {NHOM_THU_VIEN_KEYS.map((k) => (
              <option key={k} value={k}>
                {NHOM_THU_VIEN[k].ten}
              </option>
            ))}
          </select>
          {dangTai ? <XoayTron /> : <span className="text-sm text-gray-500">{rows.length} bài</span>}
        </div>

        {tab === "cho-duyet" && <p className="text-xs text-gray-500">Gồm bài mới chờ duyệt và bản sửa của bài đã đăng. Cũ nhất ở trên.</p>}
        {tab === "da-xoa" && <p className="text-xs text-gray-500">Bài đã xoá được giữ {SO_NGAY_GIU_BAN_XOA} ngày rồi tự xoá hẳn.</p>}

        {rows.length > 0 && (
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800">
                  <th className="py-2 pr-3 font-medium">Bài</th>
                  <th className="py-2 pr-3 font-medium">Dành cho</th>
                  <th className="py-2 pr-3 font-medium">Link</th>
                  <th className="py-2 pr-3 font-medium" title="Lượt mở trang trên trang công khai (mỗi máy tối đa 1 lượt / 12 giờ)">
                    Lượt xem
                  </th>
                  <th className="py-2 pr-3 font-medium">Người nhập</th>
                  <th className="py-2 pr-3 font-medium">Trạng thái</th>
                  <th className="py-2 font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={`border-b border-gray-100 align-top dark:border-gray-800 ${coLoi(r) ? "bg-error-25 dark:bg-error-500/5" : ""}`}>
                    <td className="py-3 pr-3">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <NhanNhom nhom={r.nhom} />
                        <NhanChuDe chuDe={r.chuDe} />
                        {nhanPhu(r)}
                      </div>
                      <div className="font-medium text-gray-800 dark:text-white/90">{r.tieuDe}</div>
                      <div className="text-xs text-gray-500">
                        <span className="font-mono">{r.ma}</span>
                        {r.phienBan ? ` · Phiên bản ${r.phienBan}` : ""}
                        {r.thayBang ? ` · Bản mới: ${r.thayBang}` : ""}
                      </div>
                      {yKienTraLai(r)}
                    </td>
                    <td className="py-3 pr-3 text-gray-600 dark:text-gray-400">{moTaDoiTuong(r.doiTuong)}</td>
                    <td className="py-3 pr-3 text-gray-600 dark:text-gray-400">{r.taiLieu.length}</td>
                    <td className="py-3 pr-3 tabular-nums text-gray-600 dark:text-gray-400">{r.trangThai === "DA_DANG" || r.luotXem ? r.luotXem.toLocaleString("vi-VN") : "–"}</td>
                    <td className="py-3 pr-3 text-gray-600 dark:text-gray-400">
                      {r.nguoiTao.hoTen}
                      <div className="text-xs text-gray-400">{thoiDiemVN(r.taoLuc)}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <NhanTrangThai trangThai={r.trangThai} congKhai={r.congKhai} />
                      {r.xoaLuc && <div className="mt-1 text-xs text-error-600">Xoá lúc {thoiDiemVN(r.xoaLuc)}</div>}
                    </td>
                    <td className="py-3">{nutThaoTac(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {rows.length > 0 && (
          <div className="space-y-3 lg:hidden">
            {rows.map((r) => (
              <div
                key={r.id}
                className={`rounded-xl border p-4 ${coLoi(r) ? "border-error-200 bg-error-25 dark:border-error-500/30 dark:bg-error-500/5" : "border-gray-200 dark:border-gray-800"}`}
              >
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <NhanNhom nhom={r.nhom} />
                  <NhanChuDe chuDe={r.chuDe} />
                  <NhanTrangThai trangThai={r.trangThai} congKhai={r.congKhai} />
                  {nhanPhu(r)}
                </div>
                <div className="font-medium text-gray-800 dark:text-white/90">{r.tieuDe}</div>
                <div className="text-xs text-gray-500">
                  <span className="font-mono">{r.ma}</span> · {moTaDoiTuong(r.doiTuong)} · {r.taiLieu.length} link · {r.nguoiTao.hoTen}
                  {r.trangThai === "DA_DANG" && ` · ${r.luotXem.toLocaleString("vi-VN")} lượt xem`}
                </div>
                {yKienTraLai(r)}
                <div className="mt-3">{nutThaoTac(r)}</div>
              </div>
            ))}
          </div>
        )}

        {!dangTai && rows.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 px-4 py-10 text-center dark:border-gray-700">
            <p className="text-sm text-gray-500">
              {tab === "cho-duyet"
                ? "Không có bài nào chờ duyệt."
                : tab === "da-xoa"
                  ? "Không có bài đã xoá."
                  : tuKhoaTre || nhom
                    ? "Không có bài khớp bộ lọc."
                    : 'Chưa có bài nào. Bấm "Thêm hướng dẫn" để đưa tài liệu hướng dẫn sử dụng phần mềm, thiết bị lên.'}
            </p>
          </div>
        )}
      </div>

      {moForm && data && (
        <NhapThuVienModal
          key={formKey}
          mo={moForm}
          laAdmin={laAdmin}
          onClose={() => setMoForm(null)}
          onDaLuu={(kq) => {
            setMoForm(null);
            show("success", "Đã lưu", kq.thongBao);
            taiLai();
            if (kq.trangThai === "DA_DANG" && !kq.laBanSua && laAdmin) moVoiBanMoi(kq.id, setQr);
          }}
        />
      )}

      {duyet && (
        <DuyetThuVienModal
          key={`d${duyet.id}-${duyet.capNhatLuc}`}
          row={duyet}
          onClose={() => setDuyet(null)}
          onXong={(kq) => {
            const id = duyet.id;
            setDuyet(null);
            show("success", "Xong", kq.thongBao);
            taiLai();
            if (kq.moQr) moVoiBanMoi(id, setQr);
          }}
        />
      )}

      {thayBang && (
        <ThayBangModal
          key={`t${thayBang.id}-${thayBang.capNhatLuc}`}
          row={thayBang}
          onClose={() => setThayBang(null)}
          onXong={(tb) => {
            setThayBang(null);
            show("success", "Xong", tb);
            taiLai();
          }}
        />
      )}

      {qr && (
        <MaQrChungModal
          url={data?.goc ? duongDanThuVien(data.goc, qr.nhom, qr.ma) : null}
          tieuDe={qr.tieuDe}
          dongPhu={`${NHOM_THU_VIEN[qr.nhom].ten}${qr.phienBan ? ` · Phiên bản ${qr.phienBan}` : ""}`}
          tenFile={`QR-${NHOM_THU_VIEN[qr.nhom].slug}-${qr.ma}`}
          tieuDeHop="Mã QR hướng dẫn / phần mềm"
          canhBao={
            qr.trangThai !== "DA_DANG" ? (
              <div className="rounded-lg border border-warning-200 bg-warning-50 px-3 py-2 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
                Bài chưa đăng: quét bây giờ sẽ báo &quot;chưa sẵn sàng&quot;. Mã giữ nguyên sau khi đăng.
              </div>
            ) : undefined
          }
          ghiChu="Mã QR không đổi khi sửa bài. Có bản mới thì dùng nút “Đã có bản mới…” – QR cũ tự dẫn sang bài mới."
          nutThem={data?.goc ? [{ ten: "Xem trang", href: duongDanThuVien(data.goc, qr.nhom, qr.ma) }] : undefined}
          onClose={() => setQr(null)}
        />
      )}

      <ConfirmDialog
        isOpen={!!xacNhan}
        title={xacNhan?.tieuDe ?? ""}
        description={xacNhan?.moTa ?? ""}
        note={xacNhan?.ghiChu}
        confirmText={xacNhan?.nut}
        isLoading={dangXacNhan}
        onConfirm={chayXacNhan}
        onClose={() => !dangXacNhan && setXacNhan(null)}
      />
    </div>
  );
}
