"use client";

// ==========================================================================================
// MỚI (17/12/2026) – Hộp "Đã có bản mới" (admin): gõ mã 9 ký tự của bài mới thay bài này.
// Bài cũ ẩn khỏi danh sách công khai khi bài mới đã đăng; mở bằng QR cũ vẫn được, có dải vàng
// "Hướng dẫn này đã có bản mới" + nút sang bài mới.
// ==========================================================================================

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { datThayBangThuVien, timThuVienTheoMa } from "@/lib/actions/thu-vien";
import { RE_MA_TV, type ThuVienRow } from "@/lib/thu-vien/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import { INPUT, NHAN, NUT_CHINH, NUT_PHU, XoayTron } from "@/components/tai-lieu/chung-ui";

export default function ThayBangModal({ row, onClose, onXong }: { row: ThuVienRow; onClose: () => void; onXong: (thongBao: string) => void }) {
  const [ma, setMa] = useState(row.thayBang ?? "");
  const [timThay, setTimThay] = useState<{ tieuDe: string; daDang: boolean } | null>(null);
  const [loiTim, setLoiTim] = useState("");
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState("");
  const maChuan = ma.trim().toUpperCase();

  useEffect(() => {
    setTimThay(null);
    setLoiTim("");
    if (!RE_MA_TV.test(maChuan)) return;
    let huy = false;
    const t = setTimeout(() => {
      timThuVienTheoMa(maChuan)
        .then((kq) => {
          if (huy) return;
          if (kq.ok) setTimThay({ tieuDe: kq.tieuDe, daDang: kq.trangThai === "DA_DANG" });
          else setLoiTim(kq.loi);
        })
        .catch(() => undefined);
    }, 300);
    return () => {
      huy = true;
      clearTimeout(t);
    };
  }, [maChuan]);

  async function luu(maMoi: string | null) {
    setDangGui(true);
    setLoi("");
    try {
      const kq = await datThayBangThuVien(row.id, maMoi, row.capNhatLuc);
      if (!kq.ok) {
        setLoi(kq.loi);
        return;
      }
      onXong(kq.thongBao);
    } catch (e) {
      setLoi(loiThanThien(e));
    } finally {
      setDangGui(false);
    }
  }

  return (
    <Modal isOpen onClose={dangGui ? () => {} : onClose} className="m-4 max-w-[560px] p-5 sm:p-7">
      <h4 className="mb-1 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">Đánh dấu &quot;đã có bản mới&quot;</h4>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        Bài: <b className="text-gray-700 dark:text-gray-300">{row.tieuDe}</b> ({row.ma})
      </p>
      <div className="space-y-3">
        <div>
          <label className={NHAN}>Mã bài mới (9 ký tự)</label>
          <input type="text" value={ma} maxLength={12} placeholder="VD: K7M2QX9PA" onChange={(e) => setMa(e.target.value)} className={`${INPUT} font-mono uppercase`} />
          <p className="mt-1 text-xs text-gray-400">Xem mã ở cột Mã trong danh sách (thêm bài mới trước, rồi quay lại đây).</p>
        </div>
        {timThay && (
          <div className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:bg-white/[0.03] dark:text-gray-300">
            Bài mới: <b>{timThay.tieuDe}</b>
            {!timThay.daDang && <div className="mt-1 text-xs text-warning-700 dark:text-warning-400">Bài mới chưa đăng → bài này vẫn hiện bình thường tới khi bài mới được đăng.</div>}
          </div>
        )}
        {loiTim && <p className="text-sm text-error-600">{loiTim}</p>}
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-gray-500">
          <li>Bài này ẩn khỏi danh sách trang công khai (khi bài mới đã đăng).</li>
          <li>Ai quét QR cũ vẫn mở được, thấy dải vàng &quot;Hướng dẫn này đã có bản mới&quot; + nút sang bài mới.</li>
        </ul>
        {loi && <p className="rounded-lg bg-error-50 px-3 py-2 text-sm text-error-700">{loi}</p>}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        {row.thayBang && (
          <button type="button" onClick={() => luu(null)} disabled={dangGui} className={`${NUT_PHU} mr-auto text-error-600`}>
            Bỏ đánh dấu
          </button>
        )}
        <button type="button" onClick={onClose} disabled={dangGui} className={NUT_PHU}>
          Đóng
        </button>
        <button type="button" onClick={() => luu(maChuan)} disabled={dangGui || !timThay} className={NUT_CHINH}>
          {dangGui && <XoayTron trang />}
          Lưu
        </button>
      </div>
    </Modal>
  );
}
