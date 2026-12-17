"use client";

// ==========================================================================================
// MỚI (17/12/2026) – Form thêm / sửa bài thư viện "Hướng dẫn & phần mềm".
//   • Nhóm: Hướng dẫn (mọi cán bộ) · Kỹ thuật – file cài đặt (chỉ admin).
//   • Chủ đề: chọn 1 trong 3 · Dành cho: tick loại đơn vị (không tick = tất cả đơn vị).
//   • Link: dán link Drive (file / thư mục) / YouTube / link khác – tự nhận loại như tài liệu họp.
//   • Gửi duyệt / Đăng / Lưu bài đã đăng: BẮT BUỘC tick cam kết không chứa thông tin người bệnh,
//     tài khoản, mật khẩu (server kiểm tra lại).
//   • Admin: ghim lên trang chủ + thứ tự.
// Component được mount lại mỗi lần mở (parent đặt key) nên state khởi tạo thẳng từ props.
// ==========================================================================================

import { useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { suaThuVien, taoThuVien, type ThuVienInput } from "@/lib/actions/thu-vien";
import { KIEU_LINK, goiYLoaiLink, loaiHopLe, phanTichLink, type LoaiLink } from "@/lib/tai-lieu/chung";
import {
  CHU_DE,
  CHU_DE_KEYS,
  DOI_TUONG,
  DOI_TUONG_KEYS,
  GIOI_HAN_TV,
  NHOM_THU_VIEN,
  NHOM_THU_VIEN_KEYS,
  kiemTraThuVien,
  type ChuDeThuVienKey,
  type DoiTuongThuVienKey,
  type HanhDongLuu,
  type NhomThuVienKey,
  type ThuVienRow,
  type TrangThaiTaiLieuKey,
} from "@/lib/thu-vien/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import { BieuTuongLink, INPUT, INPUT_GOC, NHAN, NUT_CHINH, NUT_NHO, NUT_PHU, XoayTron } from "@/components/tai-lieu/chung-ui";
import { OCamKet } from "./chung-ui";

export type MoFormThuVien = { kieu: "moi" } | { kieu: "sua"; row: ThuVienRow };

type DongLink = { khoa: number; ten: string; url: string; loai: LoaiLink; tuChon: boolean };
let demKhoa = 0;
const khoaMoi = () => ++demKhoa;

const TEN_LOAI_LINK: Record<LoaiLink, string> = {
  drive: "Drive – xem nhúng",
  video: "Video hướng dẫn",
  link: "Link (mở tab mới)",
};

const NUT_CHON = (dangChon: boolean) =>
  `rounded-lg border px-3 py-2 text-left text-sm transition ${
    dangChon
      ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
      : "border-gray-300 bg-white text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
  }`;

export default function NhapThuVienModal({
  mo,
  laAdmin,
  onClose,
  onDaLuu,
}: {
  mo: MoFormThuVien;
  laAdmin: boolean;
  onClose: () => void;
  onDaLuu: (kq: { thongBao: string; id: number; trangThai: TrangThaiTaiLieuKey; laBanSua: boolean }) => void;
}) {
  const row = mo.kieu === "sua" ? mo.row : null;
  const daDang = row?.trangThai === "DA_DANG";
  const suaBanSua = !!row && daDang && !laAdmin;
  const nguon = suaBanSua && row?.banSua ? row.banSua.noiDung : row;

  const [nhom, setNhom] = useState<NhomThuVienKey>(nguon?.nhom ?? "HUONG_DAN");
  const [chuDe, setChuDe] = useState<ChuDeThuVienKey | null>(nguon?.chuDe ?? null);
  const [doiTuong, setDoiTuong] = useState<DoiTuongThuVienKey[]>(nguon?.doiTuong ?? []);
  const [tieuDe, setTieuDe] = useState(nguon?.tieuDe ?? "");
  const [phienBan, setPhienBan] = useState(nguon?.phienBan ?? "");
  const [donViBienSoan, setDonViBienSoan] = useState(nguon?.donViBienSoan ?? "");
  const [noiDung, setNoiDung] = useState(nguon?.noiDung ?? "");
  const [congKhai, setCongKhai] = useState(row ? row.congKhai : true);
  const [ghim, setGhim] = useState(row?.ghim ?? false);
  const [thuTu, setThuTu] = useState(String(row?.thuTu ?? 0));
  const [camKet, setCamKet] = useState(false);
  const [links, setLinks] = useState<DongLink[]>(() =>
    nguon && nguon.taiLieu.length > 0
      ? nguon.taiLieu.map((m) => ({ khoa: khoaMoi(), ten: m.ten, url: m.url, loai: m.loai, tuChon: true }))
      : [{ khoa: khoaMoi(), ten: "", url: "", loai: "drive", tuChon: false }]
  );
  const [dangLuu, setDangLuu] = useState<HanhDongLuu | null>(null);
  const [loiServer, setLoiServer] = useState("");
  const [daBamLuu, setDaBamLuu] = useState(false);
  const [canCamKet, setCanCamKet] = useState(false);

  function input(): ThuVienInput {
    return {
      nhom,
      chuDe: (chuDe ?? "") as ChuDeThuVienKey,
      doiTuong,
      tieuDe,
      phienBan: phienBan || null,
      donViBienSoan: donViBienSoan || null,
      noiDung: noiDung || null,
      taiLieu: links.filter((l) => l.ten.trim() || l.url.trim()).map((l) => ({ ten: l.ten, url: l.url, loai: l.loai })),
      congKhai,
      camKet,
      ghim,
      thuTu: Number(thuTu) || 0,
    };
  }

  const loiNhap = useMemo(() => {
    const kt = kiemTraThuVien(input(), false);
    return kt.ok ? "" : kt.loi;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nhom, chuDe, doiTuong, tieuDe, phienBan, donViBienSoan, noiDung, links]);

  function doiLink(khoa: number, sua: Partial<DongLink>) {
    setLinks((ds) =>
      ds.map((l) => {
        if (l.khoa !== khoa) return l;
        const moi = { ...l, ...sua };
        if (sua.url !== undefined && !l.tuChon) moi.loai = goiYLoaiLink(sua.url);
        return moi;
      })
    );
  }

  function diChuyen(i: number, buoc: -1 | 1) {
    setLinks((ds) => {
      const j = i + buoc;
      if (j < 0 || j >= ds.length) return ds;
      const out = [...ds];
      [out[i], out[j]] = [out[j], out[i]];
      return out;
    });
  }

  async function luu(hanhDong: HanhDongLuu) {
    setDaBamLuu(true);
    setLoiServer("");
    const vao = input();
    const kt = kiemTraThuVien(vao, hanhDong !== "nhap" || daDang);
    if (!kt.ok) {
      setLoiServer(kt.loi);
      return;
    }
    const canTick = hanhDong !== "nhap" || daDang;
    if (canTick && !camKet) {
      setCanCamKet(true);
      setLoiServer("Tick xác nhận tài liệu không chứa thông tin người bệnh, tài khoản, mật khẩu.");
      return;
    }
    setDangLuu(hanhDong);
    try {
      const kq = row ? await suaThuVien(row.id, vao, hanhDong, row.capNhatLuc) : await taoThuVien(vao, hanhDong);
      if (!kq.ok) {
        setLoiServer(kq.loi);
        return;
      }
      onDaLuu({ thongBao: kq.thongBao, id: "id" in kq ? kq.id : row!.id, trangThai: kq.trangThai, laBanSua: "laBanSua" in kq ? kq.laBanSua : false });
    } catch (e) {
      setLoiServer(loiThanThien(e, "Không lưu được, vui lòng thử lại."));
    } finally {
      setDangLuu(null);
    }
  }

  const tieuDeForm = !row ? "Thêm hướng dẫn / phần mềm" : suaBanSua ? "Sửa bài đã đăng (gửi bản sửa)" : "Sửa bài";

  return (
    <Modal isOpen onClose={dangLuu ? () => {} : onClose} className="m-4 max-w-[780px] p-5 sm:p-7">
      <h4 className="mb-4 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">{tieuDeForm}</h4>

      <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
        {row?.trangThai === "TRA_LAI" && row.yKienDuyet && (
          <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            <b>Admin trả lại:</b> {row.yKienDuyet}
          </div>
        )}
        {suaBanSua && (
          <div className="rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
            Bản đang hiện công khai <b>giữ nguyên</b> cho tới khi admin duyệt bản sửa. Mã QR không đổi.
            {row?.banSua?.trangThai === "TRA_LAI" && (
              <div className="mt-1 text-error-700 dark:text-error-400">
                <b>Bản sửa bị trả lại:</b> {row.banSua.yKien}
              </div>
            )}
          </div>
        )}
        {laAdmin && daDang && (
          <div className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
            Bài đang công khai: lưu xong trang công khai đổi sau tối đa khoảng 1 phút. Mã QR giữ nguyên.
          </div>
        )}

        {/* ----- Nhóm ----- */}
        <div>
          <label className={NHAN}>
            Nhóm <span className="text-error-500">*</span>
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            {NHOM_THU_VIEN_KEYS.map((k) => {
              const khoa = k === "KY_THUAT" && !laAdmin;
              return (
                <button key={k} type="button" disabled={khoa} onClick={() => setNhom(k)} className={`${NUT_CHON(nhom === k)} disabled:cursor-not-allowed disabled:opacity-50`}>
                  <div className="font-medium">{NHOM_THU_VIEN[k].ten}</div>
                  <div className="text-xs opacity-75">{khoa ? "Chỉ admin đăng file cài đặt" : NHOM_THU_VIEN[k].moTa}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ----- Chủ đề ----- */}
        <div>
          <label className={NHAN}>
            Chủ đề <span className="text-error-500">*</span>
          </label>
          <div className="grid gap-2 sm:grid-cols-3">
            {CHU_DE_KEYS.map((k) => (
              <button key={k} type="button" onClick={() => setChuDe(k)} className={NUT_CHON(chuDe === k)}>
                <div className="font-medium">{CHU_DE[k].ten}</div>
                <div className="text-xs opacity-75">{CHU_DE[k].moTa}</div>
              </button>
            ))}
          </div>
        </div>

        {/* ----- Dành cho ----- */}
        <div>
          <label className={NHAN}>Dành cho</label>
          <div className="flex flex-wrap gap-2">
            {DOI_TUONG_KEYS.map((k) => {
              const co = doiTuong.includes(k);
              return (
                <label
                  key={k}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                    co ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={co}
                    onChange={(e) => setDoiTuong((ds) => (e.target.checked ? DOI_TUONG_KEYS.filter((x) => x === k || ds.includes(x)) : ds.filter((x) => x !== k)))}
                    className="h-4 w-4 rounded border-gray-300 text-brand-500"
                  />
                  {DOI_TUONG[k]}
                </label>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-gray-400">
            {doiTuong.length === 0 || doiTuong.length === DOI_TUONG_KEYS.length ? "Không tick (hoặc tick đủ) = dành cho tất cả đơn vị." : "Người xem lọc theo loại đơn vị trên trang công khai."}
          </p>
        </div>

        {/* ----- Tiêu đề ----- */}
        <div>
          <label className={NHAN}>
            Tiêu đề <span className="text-error-500">*</span>
          </label>
          <input
            type="text"
            value={tieuDe}
            maxLength={GIOI_HAN_TV.tieuDe}
            placeholder={nhom === "KY_THUAT" ? "VD: Bộ cài phần mềm ký số VNPT-CA" : "VD: Hướng dẫn sử dụng iOffice trên điện thoại"}
            onChange={(e) => setTieuDe(e.target.value)}
            className={INPUT}
          />
        </div>

        <div className={`grid gap-4 ${nhom === "KY_THUAT" ? "sm:grid-cols-2" : ""}`}>
          {nhom === "KY_THUAT" && (
            <div>
              <label className={NHAN}>Phiên bản</label>
              <input type="text" value={phienBan} maxLength={GIOI_HAN_TV.phienBan} placeholder="VD: 2.3.1 (Windows 64-bit)" onChange={(e) => setPhienBan(e.target.value)} className={INPUT} />
            </div>
          )}
          <div>
            <label className={NHAN}>Đơn vị biên soạn</label>
            <input
              type="text"
              value={donViBienSoan}
              maxLength={GIOI_HAN_TV.donViBienSoan}
              placeholder="VD: Văn phòng Sở Y tế / VNPT Vĩnh Long"
              onChange={(e) => setDonViBienSoan(e.target.value)}
              className={INPUT}
            />
          </div>
        </div>

        <div>
          <label className={NHAN}>{nhom === "KY_THUAT" ? "Ghi chú / các bước cài đặt" : "Mô tả ngắn"}</label>
          <textarea
            value={noiDung}
            maxLength={GIOI_HAN_TV.noiDung}
            rows={3}
            placeholder={nhom === "KY_THUAT" ? "Yêu cầu máy, các bước cài, lỗi thường gặp… Xuống dòng được." : "Không bắt buộc. Xuống dòng được."}
            onChange={(e) => setNoiDung(e.target.value)}
            className={`${INPUT_GOC} resize-y`}
          />
        </div>

        {/* ----- Link ----- */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Tài liệu / file (link) <span className="text-error-500">*</span>
            </label>
            <span className="text-xs text-gray-400">
              {links.length}/{GIOI_HAN_TV.soLink}
            </span>
          </div>
          <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
            Dán link file / thư mục Google Drive, Docs, YouTube hoặc trang tải chính thức. File Drive cần chia sẻ &quot;Bất kỳ ai có đường liên kết – Người
            xem&quot;. File cài đặt: trang công khai có nút <b>Tải về</b> cho file Drive.
          </p>
          <div className="space-y-2">
            {links.map((l, i) => {
              const kieu = l.url.trim() ? phanTichLink(l.url).kieu : null;
              const saiLoai = !!l.url.trim() && !loaiHopLe(l.url, l.loai);
              const khongHttps = !!l.url.trim() && !/^https:\/\//i.test(l.url.trim());
              return (
                <div key={l.khoa} className="rounded-lg border border-gray-200 p-3 dark:border-gray-800">
                  <div className="grid gap-2 sm:grid-cols-[1fr_1.6fr]">
                    <input
                      type="text"
                      value={l.ten}
                      maxLength={200}
                      placeholder={`Tên ${i + 1}, VD: Tài liệu PDF / Bộ cài`}
                      onChange={(e) => doiLink(l.khoa, { ten: e.target.value })}
                      className={INPUT}
                    />
                    <input type="url" value={l.url} maxLength={1000} placeholder="https://drive.google.com/..." onChange={(e) => doiLink(l.khoa, { url: e.target.value })} className={INPUT} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {l.url.trim() && <BieuTuongLink url={l.url} video={l.loai === "video"} className="h-4 w-4" />}
                    <select
                      value={l.loai}
                      onChange={(e) => doiLink(l.khoa, { loai: e.target.value as LoaiLink, tuChon: true })}
                      className="h-8 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                    >
                      {(Object.keys(TEN_LOAI_LINK) as LoaiLink[]).map((k) => (
                        <option key={k} value={k}>
                          {TEN_LOAI_LINK[k]}
                        </option>
                      ))}
                    </select>
                    {kieu && !khongHttps && <span className="text-xs text-gray-500">Nhận ra: {KIEU_LINK[kieu].ten}</span>}
                    {khongHttps && <span className="text-xs text-error-600">Link phải bắt đầu bằng https://</span>}
                    {!khongHttps && saiLoai && <span className="text-xs text-warning-700 dark:text-warning-400">Không nhúng được kiểu này → khi lưu sẽ tự đổi loại</span>}
                    <span className="ml-auto flex gap-1">
                      <button type="button" className={NUT_NHO} onClick={() => diChuyen(i, -1)} disabled={i === 0} title="Lên">
                        ↑
                      </button>
                      <button type="button" className={NUT_NHO} onClick={() => diChuyen(i, 1)} disabled={i === links.length - 1} title="Xuống">
                        ↓
                      </button>
                      <button
                        type="button"
                        className={`${NUT_NHO} text-error-600`}
                        onClick={() => setLinks((ds) => (ds.length > 1 ? ds.filter((x) => x.khoa !== l.khoa) : [{ ...ds[0], ten: "", url: "", tuChon: false }]))}
                      >
                        Xoá
                      </button>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          {links.length < GIOI_HAN_TV.soLink && (
            <button
              type="button"
              onClick={() => setLinks((ds) => [...ds, { khoa: khoaMoi(), ten: "", url: "", loai: "drive", tuChon: false }])}
              className={`${NUT_NHO} mt-2`}
            >
              + Thêm link
            </button>
          )}
        </div>

        {/* ----- Hiển thị ----- */}
        {!suaBanSua && (
          <div>
            <label className={NHAN}>Hiển thị trên trang công khai</label>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  [true, "Công khai", "Hiện trong thư viện + mở được bằng QR"],
                  [false, "Không công khai", "Không hiện trong danh sách, chỉ ai có QR / link mới xem"],
                ] as const
              ).map(([gt, ten, moTa]) => (
                <button key={String(gt)} type="button" onClick={() => setCongKhai(gt)} className={NUT_CHON(congKhai === gt)}>
                  <div className="font-medium">{ten}</div>
                  <div className="text-xs opacity-75">{moTa}</div>
                </button>
              ))}
            </div>
            {!laAdmin && <p className="mt-1 text-xs text-gray-400">Đây là đề xuất của bạn; admin quyết khi duyệt.</p>}
          </div>
        )}

        {/* ----- Admin: ghim ----- */}
        {laAdmin && (
          <div className="flex flex-wrap items-center gap-4 rounded-lg bg-gray-50 px-3 py-2.5 dark:bg-white/[0.03]">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input type="checkbox" checked={ghim} onChange={(e) => setGhim(e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-brand-500" />
              Ghim lên trang chủ (khu &quot;Hướng dẫn &amp; phần mềm&quot;, tối đa 8 bài)
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              Thứ tự
              <input
                type="number"
                min={0}
                max={GIOI_HAN_TV.thuTuMax}
                value={thuTu}
                onChange={(e) => setThuTu(e.target.value)}
                className="h-9 w-20 rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
              <span className="text-xs text-gray-400">(nhỏ lên trước)</span>
            </label>
          </div>
        )}

        <OCamKet checked={camKet} onChange={setCamKet} loi={canCamKet} />

        {(loiServer || (daBamLuu && loiNhap)) && (
          <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            ⚠ {loiServer || loiNhap}
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <button type="button" onClick={onClose} disabled={!!dangLuu} className={NUT_PHU}>
          Huỷ
        </button>
        {daDang ? (
          <button type="button" onClick={() => luu("gui")} disabled={!!dangLuu} className={NUT_CHINH}>
            {dangLuu && <XoayTron trang />}
            {laAdmin ? "Lưu" : "Gửi bản sửa"}
          </button>
        ) : (
          <>
            <button type="button" onClick={() => luu("nhap")} disabled={!!dangLuu} className={NUT_PHU}>
              {dangLuu === "nhap" && <XoayTron />}
              Lưu nháp
            </button>
            <button type="button" onClick={() => luu(laAdmin ? "dang" : "gui")} disabled={!!dangLuu} className={NUT_CHINH}>
              {dangLuu && dangLuu !== "nhap" && <XoayTron trang />}
              {laAdmin ? "Đăng ngay" : "Gửi duyệt"}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
