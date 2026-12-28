"use client";

// ==========================================================================================
// MỚI (17/12/2026) – Hộp duyệt link rút gọn (chỉ admin): link mới, hoặc đích mới của link đang chạy.
// Hiện rõ TÊN MIỀN đích để admin kiểm tra (tránh link lừa đảo / trang lạ).
// ==========================================================================================

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { duyetLink, traLaiLink } from "@/lib/actions/link-rut-gon";
import { thoiDiemVN } from "@/lib/tai-lieu/chung";
import { GIOI_HAN_LINK, duongDanLink, kiemTraDich, type LinkRow } from "@/lib/link-rut-gon/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import { INPUT_GOC, NUT_CHINH, NUT_NHO, NUT_PHU, XoayTron } from "@/components/tai-lieu/chung-ui";

function KhoiDich({ tieuDe, url, goc, mau }: { tieuDe: string; url: string; goc: string | null; mau?: "cu" | "moi" }) {
  const kt = kiemTraDich(url, goc);
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    host = "(không đọc được)";
  }
  return (
    <div
      className={`rounded-lg border px-3 py-2.5 ${
        mau === "moi" ? "border-warning-300 bg-warning-50/60 dark:border-warning-500/40 dark:bg-warning-500/10" : mau === "cu" ? "border-gray-200 opacity-70 dark:border-gray-800" : "border-gray-200 dark:border-gray-800"
      }`}
    >
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">{tieuDe}</div>
      <div className="text-sm">
        Tên miền: <b className="text-gray-900 dark:text-white">{host}</b>
      </div>
      <div className="mt-1 break-all font-mono text-xs text-gray-600 dark:text-gray-400">{url}</div>
      {!kt.ok && <div className="mt-1 text-xs text-error-600">{kt.loi}</div>}
      {kt.ok && kt.canhBao && <div className="mt-1 text-xs text-warning-700 dark:text-warning-400">{kt.canhBao}</div>}
      <a href={url} target="_blank" rel="noopener noreferrer nofollow" className={`${NUT_NHO} mt-2`}>
        Mở thử đích ↗
      </a>
    </div>
  );
}

export default function DuyetLinkModal({ row, goc, onClose, onXong }: { row: LinkRow; goc: string | null; onClose: () => void; onXong: (thongBao: string, moQr?: boolean) => void }) {
  const laDoiDich = row.trangThai === "DA_DANG" && !!row.dichChoDuyet;
  const [traLai, setTraLai] = useState(false);
  const [yKien, setYKien] = useState("");
  const [dangGui, setDangGui] = useState<"duyet" | "tralai" | null>(null);
  const [loi, setLoi] = useState("");

  async function duyet() {
    setDangGui("duyet");
    setLoi("");
    try {
      const kq = await duyetLink(row.id, row.capNhatLuc);
      if (!kq.ok) return setLoi(kq.loi);
      onXong(kq.thongBao, !laDoiDich); // MỚI (28/12/2026) – duyệt link mới → mở mã QR; duyệt đổi đích thì không (QR giữ nguyên)
    } catch (e) {
      setLoi(loiThanThien(e));
    } finally {
      setDangGui(null);
    }
  }

  async function guiTraLai() {
    if (!yKien.trim()) return setLoi("Nhập ý kiến (lý do trả lại).");
    setDangGui("tralai");
    setLoi("");
    try {
      const kq = await traLaiLink(row.id, yKien, row.capNhatLuc);
      if (!kq.ok) return setLoi(kq.loi);
      onXong(kq.thongBao);
    } catch (e) {
      setLoi(loiThanThien(e));
    } finally {
      setDangGui(null);
    }
  }

  return (
    <Modal isOpen onClose={dangGui ? () => {} : onClose} className="m-4 max-w-[640px] p-5 sm:p-7">
      <h4 className="mb-1 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">{laDoiDich ? "Duyệt đổi đích link" : "Duyệt link rút gọn"}</h4>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        {row.nguoiTao.hoTen} · cập nhật {thoiDiemVN(row.capNhatLuc)}
      </p>
      <div className="max-h-[66vh] space-y-4 overflow-y-auto pr-1">
        <div className="rounded-lg bg-gray-50 px-3 py-2.5 dark:bg-white/[0.03]">
          <div className="font-medium text-gray-800 dark:text-white/90">{row.tieuDe}</div>
          <div className="font-mono text-sm text-brand-600">{goc ? duongDanLink(goc, row.ma) : `/r/${row.ma}`}</div>
          {row.ngayHetHan && <div className="text-xs text-gray-500">Hạn dùng tới hết ngày {row.ngayHetHan.split("-").reverse().join("/")}</div>}
        </div>
        {laDoiDich ? (
          <>
            <KhoiDich tieuDe="Đích đang chạy" url={row.dich} goc={goc} mau="cu" />
            <KhoiDich tieuDe="Đích mới xin đổi" url={row.dichChoDuyet!} goc={goc} mau="moi" />
          </>
        ) : (
          <KhoiDich tieuDe="Địa chỉ đích" url={row.dich} goc={goc} />
        )}
        <p className="text-xs text-gray-500">Kiểm tra tên miền là trang chính thức (Google Forms, cổng thông tin, Drive…); không duyệt link trang lạ, trang yêu cầu đăng nhập tài khoản.</p>
        {traLai && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Ý kiến trả lại <span className="text-error-500">*</span>
            </label>
            <textarea value={yKien} maxLength={GIOI_HAN_LINK.yKien} rows={3} autoFocus onChange={(e) => setYKien(e.target.value)} className={`${INPUT_GOC} resize-y`} />
          </div>
        )}
        {loi && <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">⚠ {loi}</div>}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <button type="button" onClick={onClose} disabled={!!dangGui} className={NUT_PHU}>
          Đóng
        </button>
        {traLai ? (
          <button
            type="button"
            onClick={guiTraLai}
            disabled={!!dangGui}
            className="inline-flex items-center gap-2 rounded-lg bg-error-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-error-600 disabled:opacity-50"
          >
            {dangGui === "tralai" && <XoayTron trang />}
            Gửi trả lại
          </button>
        ) : (
          <button type="button" onClick={() => setTraLai(true)} disabled={!!dangGui} className={NUT_PHU}>
            Trả lại
          </button>
        )}
        <button type="button" onClick={duyet} disabled={!!dangGui} className={NUT_CHINH}>
          {dangGui === "duyet" && <XoayTron trang />}
          {laDoiDich ? "Duyệt đích mới" : "Duyệt – cho chạy"}
        </button>
      </div>
    </Modal>
  );
}
