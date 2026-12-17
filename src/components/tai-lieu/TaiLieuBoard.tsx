"use client";

// ==========================================================================================
// TÍNH NĂNG MỚI – Trang "Tài liệu họp – tập huấn" (/tai-lieu) trong QLCV.
//   • Mọi cán bộ: tab "Của tôi" – thêm, sửa, gửi duyệt, gửi bản sửa, lấy mã QR khi đã đăng.
//   • Admin: thêm tab "Chờ duyệt (n)", "Tất cả", "Đã xoá" – duyệt / trả lại, gỡ, xoá, khôi phục.
// Trang công khai (sytvl.pages.dev) đọc thẳng Supabase, không đi qua trang này.
// ==========================================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import ToastProvider, { useToast } from "@/components/ca-nhan/ToastProvider";
import ConfirmDialog from "@/components/ca-nhan/ConfirmDialog";
import {
  doiCongKhaiTaiLieu,
  getTaiLieu,
  getTaiLieuDanhSach,
  goTaiLieu,
  huyBanSua,
  khoiPhucTaiLieu,
  xoaTaiLieu,
  type DanhSachTaiLieu,
} from "@/lib/actions/tai-lieu";
import {
  SO_NGAY_GIU_BAN_XOA,
  duongDanCongKhai,
  moTaThoiGian,
  quyenTaiLieu,
  thoiDiemVN,
  type TabTaiLieu,
  type TaiLieuRow,
} from "@/lib/tai-lieu/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import { INPUT, NUT_CHINH, NUT_NHO, NhanLoai, NhanTrangThai, XoayTron } from "./chung-ui";
import NhapTaiLieuModal, { type MoFormTaiLieu } from "./NhapTaiLieuModal";
import DuyetTaiLieuModal from "./DuyetTaiLieuModal";
import MaQrModal from "./MaQrModal";

type XacNhan = {
  tieuDe: string;
  moTa: string;
  ghiChu?: string;
  nut: string;
  chay: () => Promise<{ ok: true } | { ok: false; loi: string }>;
  thongBao: string;
};

const TEN_TAB: Record<TabTaiLieu, string> = {
  "cua-toi": "Của tôi",
  "cho-duyet": "Chờ duyệt",
  "tat-ca": "Tất cả",
  "da-xoa": "Đã xoá",
};

export default function TaiLieuBoard({ tabDau }: { tabDau?: string }) {
  return (
    <ToastProvider>
      <BoardContent tabDau={tabDau} />
    </ToastProvider>
  );
}

function BoardContent({ tabDau }: { tabDau?: string }) {
  const { show } = useToast();
  const [tab, setTab] = useState<TabTaiLieu>(
    (["cua-toi", "cho-duyet", "tat-ca", "da-xoa"] as TabTaiLieu[]).includes(tabDau as TabTaiLieu) ? (tabDau as TabTaiLieu) : "cua-toi"
  );
  const [nam, setNam] = useState<number | null>(null);
  const [tuKhoa, setTuKhoa] = useState("");
  const [tuKhoaTre, setTuKhoaTre] = useState("");
  const [data, setData] = useState<DanhSachTaiLieu | null>(null);
  const [dangTai, setDangTai] = useState(true);
  const [moForm, setMoForm] = useState<MoFormTaiLieu | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [duyet, setDuyet] = useState<TaiLieuRow | null>(null);
  const [qr, setQr] = useState<TaiLieuRow | null>(null);
  const [xacNhan, setXacNhan] = useState<XacNhan | null>(null);
  const [dangXacNhan, setDangXacNhan] = useState(false);
  const [dangMo, setDangMo] = useState<number | null>(null);
  const lanTai = useRef(0);

  // Bấm menu "Duyệt tài liệu" (/tai-lieu?tab=cho-duyet) khi đang ở trang này → đổi tab theo
  useEffect(() => {
    if ((["cua-toi", "cho-duyet", "tat-ca", "da-xoa"] as TabTaiLieu[]).includes(tabDau as TabTaiLieu)) setTab(tabDau as TabTaiLieu);
  }, [tabDau]);

  // Chờ người dùng ngừng gõ 300ms rồi mới tìm
  useEffect(() => {
    const t = setTimeout(() => setTuKhoaTre(tuKhoa), 300);
    return () => clearTimeout(t);
  }, [tuKhoa]);

  const taiLai = useCallback(() => {
    const lan = ++lanTai.current;
    setDangTai(true);
    getTaiLieuDanhSach({ tab, nam, tuKhoa: tuKhoaTre })
      .then((kq) => {
        if (lan !== lanTai.current) return;
        setData(kq);
        if (kq.tab !== tab) setTab(kq.tab); // chuyên viên mở link tab admin → về "Của tôi"
        if (kq.laAdmin) window.dispatchEvent(new Event("qlcv:cho-duyet")); // MỚI 17/12/2026 – cập nhật chấm đỏ "Chờ duyệt" ở menu
      })
      .catch((e) => {
        if (lan === lanTai.current) show("error", "Không tải được danh sách", loiThanThien(e));
      })
      .finally(() => {
        if (lan === lanTai.current) setDangTai(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, nam, tuKhoaTre]);

  useEffect(() => {
    taiLai();
  }, [taiLai]);

  const laAdmin = !!data?.laAdmin;
  const u = { maNV: data?.maNV ?? "", isAdmin: laAdmin };
  const tabs: TabTaiLieu[] = laAdmin ? ["cua-toi", "cho-duyet", "tat-ca", "da-xoa"] : ["cua-toi"];

  /** Mở form / hộp duyệt với dữ liệu MỚI NHẤT (tránh sửa trên bản cũ) */
  async function moVoiBanMoi(id: number, lam: (r: TaiLieuRow) => void) {
    setDangMo(id);
    try {
      const kq = await getTaiLieu(id);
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

  function moThem() {
    setFormKey((k) => k + 1);
    setMoForm({ kieu: "moi" });
  }

  function moSua(r: TaiLieuRow) {
    moVoiBanMoi(r.id, (row) => {
      setFormKey((k) => k + 1);
      setMoForm({ kieu: "sua", row });
    });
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

  function nutThaoTac(r: TaiLieuRow) {
    const q = quyenTaiLieu(u, { ...r, nguoiTao: r.nguoiTao.maNV });
    const url = data?.goc && r.trangThai === "DA_DANG" ? duongDanCongKhai(data.goc, r.loai, r.ma) : null;
    const choBanSua = r.banSua?.trangThai === "CHO_DUYET";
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
          <button type="button" className={NUT_NHO} onClick={() => moSua(r)}>
            {r.trangThai === "DA_DANG" && !laAdmin ? (r.banSua ? "Sửa bản sửa" : "Sửa / bổ sung") : "Sửa"}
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
                moTa: r.congKhai
                  ? "Tài liệu sẽ không hiện trên trang danh sách nữa, nhưng ai có mã QR / link vẫn mở được."
                  : "Tài liệu sẽ hiện trên trang danh sách công khai.",
                nut: "Đồng ý",
                chay: () => doiCongKhaiTaiLieu(r.id, !r.congKhai, r.capNhatLuc),
                thongBao: "Đã đổi chế độ hiển thị.",
              })
            }
          >
            {r.congKhai ? "Ẩn khỏi danh sách" : "Hiện trên danh sách"}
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
                chay: () => huyBanSua(r.id, r.capNhatLuc),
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
                tieuDe: "Gỡ tài liệu xuống?",
                moTa: `"${r.tieuDe}" sẽ chuyển về Nháp: trang công khai và mã QR báo "Tài liệu chưa sẵn sàng". Đăng lại thì mã QR dùng tiếp được.`,
                ghiChu: choBanSua ? "Bản sửa đang chờ duyệt cũng bị huỷ." : undefined,
                nut: "Gỡ xuống",
                chay: () => goTaiLieu(r.id, r.capNhatLuc),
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
                tieuDe: "Xoá tài liệu?",
                moTa: `"${r.tieuDe}" sẽ bị xoá${r.trangThai === "DA_DANG" ? ", mã QR báo \"Không tìm thấy\"" : ""}.`,
                ghiChu: `Admin khôi phục được trong ${SO_NGAY_GIU_BAN_XOA} ngày, sau đó xoá hẳn.`,
                nut: "Xoá",
                chay: () => xoaTaiLieu(r.id, r.capNhatLuc),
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
                tieuDe: "Khôi phục tài liệu?",
                moTa: `"${r.tieuDe}" trở lại đúng trạng thái trước khi xoá.`,
                nut: "Khôi phục",
                chay: () => khoiPhucTaiLieu(r.id),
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

  function nhanPhu(r: TaiLieuRow) {
    return (
      <>
        {r.banSua?.trangThai === "CHO_DUYET" && (
          <span className="rounded-full bg-[#F4F3FF] px-2 py-0.5 text-xs font-medium text-[#5925DC] dark:bg-[#7A5AF8]/15 dark:text-[#BDB4FE]">
            Có bản sửa chờ duyệt
          </span>
        )}
        {r.banSua?.trangThai === "TRA_LAI" && (
          <span
            className="rounded-full bg-error-50 px-2 py-0.5 text-xs font-medium text-error-700 dark:bg-error-500/15 dark:text-error-400"
            title={r.banSua.yKien ?? ""}
          >
            Bản sửa bị trả lại
          </span>
        )}
        {r.taiLieu.some((m) => m.loai === "video") && (
          <span className="rounded-full bg-error-50 px-2 py-0.5 text-xs font-medium text-error-700 dark:bg-error-500/15 dark:text-error-400">▶ Ghi hình</span>
        )}
      </>
    );
  }

  function yKienTraLai(r: TaiLieuRow) {
    const yk = r.trangThai === "TRA_LAI" ? r.yKienDuyet : r.banSua?.trangThai === "TRA_LAI" ? r.banSua.yKien : null;
    if (!yk) return null;
    return (
      <div className="mt-1 rounded bg-error-50 px-2 py-1 text-xs text-error-700 dark:bg-error-500/10 dark:text-error-400">
        <b>Ý kiến admin:</b> {yk}
      </div>
    );
  }

  const rows = data?.rows ?? [];

  return (
    <div className="rounded-2xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
      {/* ----- Tab + nút thêm ----- */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-6 dark:border-white/[0.05]">
        <div className="flex flex-wrap gap-1 rounded-lg bg-gray-100 p-1 dark:bg-gray-900">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                tab === t
                  ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                  : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
              }`}
            >
              {TEN_TAB[t]}
              {t === "cho-duyet" && (data?.demChoDuyet ?? 0) > 0 && (
                <span className="ml-1.5 rounded-full bg-error-500 px-1.5 py-0.5 text-xs text-white">{data?.demChoDuyet}</span>
              )}
            </button>
          ))}
        </div>
        <button type="button" onClick={moThem} className={NUT_CHINH}>
          Thêm tài liệu <span className="text-lg leading-none">+</span>
        </button>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {laAdmin && data && !data.goc && (
          <div className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
            Chưa đặt địa chỉ trang công khai (biến môi trường <code>TAI_LIEU_URL</code> trên Vercel) → chưa tạo được mã QR. Xem{" "}
            <code>docs/HUONG-DAN-TAI-LIEU.md</code>.
          </div>
        )}

        {/* ----- Bộ lọc ----- */}
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
            placeholder="Tìm theo tiêu đề…"
            className={`${INPUT} max-w-xs`}
          />
          {tab !== "cho-duyet" && (
            <select
              value={nam ?? ""}
              onChange={(e) => setNam(e.target.value ? Number(e.target.value) : null)}
              className="h-11 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
            >
              <option value="">Tất cả các năm</option>
              {(data?.cacNam ?? []).map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>
          )}
          {dangTai && <XoayTron />}
          {!dangTai && <span className="text-sm text-gray-500">{rows.length} tài liệu</span>}
        </div>

        {tab === "cho-duyet" && (
          <p className="text-xs text-gray-500">Gồm tài liệu mới chờ duyệt và bản sửa của tài liệu đã đăng. Cũ nhất ở trên.</p>
        )}
        {tab === "da-xoa" && (
          <p className="text-xs text-gray-500">Tài liệu đã xoá được giữ {SO_NGAY_GIU_BAN_XOA} ngày rồi tự xoá hẳn.</p>
        )}

        {/* ----- Bảng (máy tính) ----- */}
        {rows.length > 0 && (
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800">
                  <th className="py-2 pr-3 font-medium">Thời gian</th>
                  <th className="py-2 pr-3 font-medium">Tiêu đề</th>
                  <th className="py-2 pr-3 font-medium">Link</th>
                  <th className="py-2 pr-3 font-medium" title="Lượt mở trang trên trang công khai (mỗi máy tối đa 1 lượt / 12 giờ)">Lượt xem</th>
                  <th className="py-2 pr-3 font-medium">Người nhập</th>
                  <th className="py-2 pr-3 font-medium">Trạng thái</th>
                  <th className="py-2 font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className={`border-b border-gray-100 align-top dark:border-gray-800 ${
                      r.trangThai === "TRA_LAI" || r.banSua?.trangThai === "TRA_LAI" ? "bg-error-25 dark:bg-error-500/5" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap py-3 pr-3 text-gray-700 dark:text-gray-300">{moTaThoiGian(r.tuNgay, r.denNgay, r.gio)}</td>
                    <td className="py-3 pr-3">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <NhanLoai loai={r.loai} />
                        {nhanPhu(r)}
                      </div>
                      <div className="font-medium text-gray-800 dark:text-white/90">{r.tieuDe}</div>
                      {r.diaDiem && <div className="text-xs text-gray-500">{r.diaDiem}</div>}
                      {yKienTraLai(r)}
                    </td>
                    <td className="py-3 pr-3 text-gray-600 dark:text-gray-400">{r.taiLieu.length}</td>
                    {/* MỚI 17/12/2026 – lượt xem */}
                    <td className="py-3 pr-3 tabular-nums text-gray-600 dark:text-gray-400">
                      {r.trangThai === "DA_DANG" || data?.luotXem?.[r.ma] ? (data?.luotXem?.[r.ma] ?? 0).toLocaleString("vi-VN") : "–"}
                    </td>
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

        {/* ----- Thẻ (điện thoại / màn hẹp) ----- */}
        {rows.length > 0 && (
          <div className="space-y-3 lg:hidden">
            {rows.map((r) => (
              <div
                key={r.id}
                className={`rounded-xl border p-4 ${
                  r.trangThai === "TRA_LAI" || r.banSua?.trangThai === "TRA_LAI"
                    ? "border-error-200 bg-error-25 dark:border-error-500/30 dark:bg-error-500/5"
                    : "border-gray-200 dark:border-gray-800"
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <NhanLoai loai={r.loai} />
                  <NhanTrangThai trangThai={r.trangThai} congKhai={r.congKhai} />
                  {nhanPhu(r)}
                </div>
                <div className="font-medium text-gray-800 dark:text-white/90">{r.tieuDe}</div>
                <div className="text-xs text-gray-500">
                  {moTaThoiGian(r.tuNgay, r.denNgay, r.gio)}
                  {r.diaDiem ? ` · ${r.diaDiem}` : ""} · {r.taiLieu.length} link · {r.nguoiTao.hoTen}
                  {/* MỚI 17/12/2026 – lượt xem */}
                  {r.trangThai === "DA_DANG" && ` · ${(data?.luotXem?.[r.ma] ?? 0).toLocaleString("vi-VN")} lượt xem`}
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
                ? "Không có tài liệu nào chờ duyệt."
                : tab === "da-xoa"
                  ? "Không có tài liệu đã xoá."
                  : tuKhoaTre || nam
                    ? "Không có tài liệu khớp bộ lọc."
                    : "Chưa có tài liệu nào. Bấm \"Thêm tài liệu\" để đưa tài liệu tập huấn / cuộc họp lên."}
            </p>
          </div>
        )}
      </div>

      {moForm && data && (
        <NhapTaiLieuModal
          key={formKey}
          mo={moForm}
          laAdmin={laAdmin}
          onClose={() => setMoForm(null)}
          onDaLuu={(kq) => {
            setMoForm(null);
            show("success", "Đã lưu", kq.thongBao);
            taiLai();
            // Vừa đăng (admin) → mở luôn hộp mã QR
            if (kq.trangThai === "DA_DANG" && !kq.laBanSua && laAdmin) moVoiBanMoi(kq.id, setQr);
          }}
        />
      )}

      {duyet && (
        <DuyetTaiLieuModal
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

      {qr && <MaQrModal row={qr} goc={data?.goc ?? null} onClose={() => setQr(null)} />}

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
