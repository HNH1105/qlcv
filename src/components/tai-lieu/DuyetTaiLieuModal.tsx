"use client";

// ==========================================================================================
// TÍNH NĂNG MỚI – Hộp duyệt (chỉ admin)
//   • Tài liệu mới (Chờ duyệt): xem trước giống trang công khai → [Duyệt & đăng] hoặc [Trả lại].
//   • Bản sửa của tài liệu đã đăng: so sánh cũ / mới → [Duyệt bản sửa] hoặc [Trả lại bản sửa].
// ==========================================================================================

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { duyetBanSua, duyetTaiLieu, traLaiBanSua, traLaiTaiLieu } from "@/lib/actions/tai-lieu";
import {
  GIOI_HAN,
  LOAI_SU_KIEN,
  TEN_TRUONG,
  moTaThoiGian,
  noiDungCua,
  soSanh,
  thoiDiemVN,
  type LoaiSuKienKey,
  type NoiDungTaiLieu,
  type TaiLieuRow,
} from "@/lib/tai-lieu/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import { DongTaiLieu, INPUT_GOC, NUT_CHINH, NUT_PHU, XemTruocTaiLieu, XoayTron, moTaLoaiLink } from "./chung-ui";
import { moTaBanDo } from "@/lib/tai-lieu/ban-do"; // MỚI 17/12/2026

function giaTri(nd: NoiDungTaiLieu, k: keyof typeof TEN_TRUONG): string {
  if (k === "loai") return LOAI_SU_KIEN[nd.loai as LoaiSuKienKey].ten;
  if (k === "banDo") return moTaBanDo(nd.banDo); // MỚI 17/12/2026
  const v = nd[k];
  return v ? String(v) : "(trống)";
}

export default function DuyetTaiLieuModal({
  row,
  onClose,
  onXong,
}: {
  row: TaiLieuRow;
  onClose: () => void;
  onXong: (kq: { thongBao: string; moQr: boolean }) => void;
}) {
  const laBanSua = row.trangThai === "DA_DANG" && row.banSua?.trangThai === "CHO_DUYET";
  const [congKhai, setCongKhai] = useState(row.congKhai);
  const [traLai, setTraLai] = useState(false);
  const [yKien, setYKien] = useState("");
  const [dangGui, setDangGui] = useState<"duyet" | "tralai" | null>(null);
  const [loi, setLoi] = useState("");

  const cu = noiDungCua(row);
  const moi = laBanSua ? row.banSua!.noiDung : cu;
  const ss = laBanSua ? soSanh(cu, moi) : null;
  // Admin đã sửa bản chính SAU khi chuyên viên gửi bản sửa → duyệt sẽ ghi đè các sửa đó
  const banChinhDoiSauKhiGui =
    laBanSua && !!row.doiNoiDungLuc && !!row.banSua?.guiLuc && row.doiNoiDungLuc > row.banSua.guiLuc;

  async function duyet() {
    setDangGui("duyet");
    setLoi("");
    try {
      const kq = laBanSua ? await duyetBanSua(row.id, row.capNhatLuc) : await duyetTaiLieu(row.id, congKhai, row.capNhatLuc);
      if (!kq.ok) {
        setLoi(kq.loi);
        return;
      }
      onXong({
        thongBao: laBanSua
          ? "Đã duyệt bản sửa. Trang công khai đổi sau tối đa khoảng 1 phút, mã QR giữ nguyên."
          : `Đã duyệt và đăng (${congKhai ? "Công khai" : "Không công khai"}).`,
        moQr: !laBanSua,
      });
    } catch (e) {
      setLoi(loiThanThien(e));
    } finally {
      setDangGui(null);
    }
  }

  async function guiTraLai() {
    if (!yKien.trim()) {
      setLoi("Nhập ý kiến (lý do trả lại).");
      return;
    }
    setDangGui("tralai");
    setLoi("");
    try {
      const kq = laBanSua ? await traLaiBanSua(row.id, yKien, row.capNhatLuc) : await traLaiTaiLieu(row.id, yKien, row.capNhatLuc);
      if (!kq.ok) {
        setLoi(kq.loi);
        return;
      }
      onXong({ thongBao: laBanSua ? "Đã trả lại bản sửa." : "Đã trả lại cho người gửi.", moQr: false });
    } catch (e) {
      setLoi(loiThanThien(e));
    } finally {
      setDangGui(null);
    }
  }

  return (
    <Modal isOpen onClose={dangGui ? () => {} : onClose} className="m-4 max-w-[820px] p-5 sm:p-7">
      <h4 className="mb-1 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">
        {laBanSua ? "Duyệt bản sửa" : "Duyệt tài liệu"}
      </h4>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        {laBanSua
          ? `${row.tenNguoiGuiBanSua ?? ""} gửi lúc ${thoiDiemVN(row.banSua?.guiLuc)}`
          : `${row.nguoiTao.hoTen} gửi · cập nhật ${thoiDiemVN(row.capNhatLuc)}`}
      </p>

      <div className="max-h-[66vh] space-y-5 overflow-y-auto pr-1">
        {!laBanSua && <XemTruocTaiLieu nd={cu} />}

        {laBanSua && ss && (
          <div className="space-y-4">
            {banChinhDoiSauKhiGui && (
              <div className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
                ⚠ Bản chính đã được admin sửa <b>sau khi</b> bản sửa này được gửi. Duyệt sẽ thay bản chính bằng đúng nội dung bên dưới — xem kỹ trước khi duyệt.
              </div>
            )}
            <div className="rounded-lg border border-gray-200 dark:border-gray-800">
              <div className="border-b border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 dark:border-gray-800 dark:text-gray-300">
                Thông tin thay đổi
              </div>
              {ss.truong.length === 0 ? (
                <p className="px-4 py-3 text-sm text-gray-500">Không đổi thông tin chung.</p>
              ) : (
                <table className="w-full text-sm">
                  <tbody>
                    {ss.truong.map((k) => (
                      <tr key={k} className="border-b border-gray-100 last:border-0 dark:border-gray-800">
                        <td className="w-28 px-4 py-2 align-top font-medium text-gray-600 dark:text-gray-400">{TEN_TRUONG[k]}</td>
                        <td className="px-2 py-2 align-top text-gray-500 line-through dark:text-gray-500">{giaTri(cu, k)}</td>
                        <td className="px-2 py-2 align-top">
                          <span className="rounded bg-warning-50 px-1 text-gray-800 dark:bg-warning-500/15 dark:text-white/90">{giaTri(moi, k)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {(ss.truong.includes("tuNgay") || ss.truong.includes("denNgay") || ss.truong.includes("gio")) && (
                <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-500 dark:border-gray-800">
                  Thời gian: {moTaThoiGian(cu.tuNgay, cu.denNgay, cu.gio)} → <b>{moTaThoiGian(moi.tuNgay, moi.denNgay, moi.gio)}</b>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                Tài liệu: {ss.linkThem.length} thêm · {ss.linkBo.length} bỏ · {ss.linkDoi.length} đổi tên/loại
                {ss.doiThuTu ? " · đổi thứ tự" : ""}
              </div>
              {ss.linkThem.map((m, i) => (
                <DongTaiLieu key={`t${i}`} m={m} mau="them" />
              ))}
              {ss.linkDoi.map((d, i) => (
                <div key={`d${i}`}>
                  <p className="mb-1 text-xs text-gray-500">
                    Trước: {d.cu.ten} ({moTaLoaiLink(d.cu)})
                  </p>
                  <DongTaiLieu m={d.moi} mau="doi" />
                </div>
              ))}
              {ss.linkBo.map((m, i) => (
                <DongTaiLieu key={`b${i}`} m={m} mau="bo" />
              ))}
            </div>

            <details className="rounded-lg border border-gray-200 px-4 py-2 dark:border-gray-800">
              <summary className="cursor-pointer text-sm font-medium text-gray-700 dark:text-gray-300">Xem bản mới đầy đủ (như sẽ hiện công khai)</summary>
              <div className="mt-3">
                <XemTruocTaiLieu nd={moi} />
              </div>
            </details>
          </div>
        )}

        {!laBanSua && (
          <div>
            <div className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Hiển thị khi đăng</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                [true, "Công khai", "Hiện trên trang danh sách + mở được bằng QR"],
                [false, "Không công khai", "Chỉ ai có QR / link mới xem được"],
              ].map(([gt, ten, moTa]) => (
                <button
                  key={String(gt)}
                  type="button"
                  onClick={() => setCongKhai(gt as boolean)}
                  className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
                    congKhai === gt
                      ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                      : "border-gray-300 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                  }`}
                >
                  <div className="font-medium">{ten as string}</div>
                  <div className="text-xs opacity-75">{moTa as string}</div>
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-gray-400">Người gửi đề xuất: {row.congKhai ? "Công khai" : "Không công khai"}.</p>
          </div>
        )}

        {traLai && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Ý kiến trả lại <span className="text-error-500">*</span>
            </label>
            <textarea
              value={yKien}
              maxLength={GIOI_HAN.yKien}
              rows={3}
              autoFocus
              placeholder="VD: Bổ sung chương trình tập huấn; link Giấy mời chưa chia sẻ công khai."
              onChange={(e) => setYKien(e.target.value)}
              className={`${INPUT_GOC} resize-y`}
            />
          </div>
        )}

        {loi && (
          <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            ⚠ {loi}
          </div>
        )}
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
            {laBanSua ? "Trả lại bản sửa" : "Trả lại"}
          </button>
        )}
        <button type="button" onClick={duyet} disabled={!!dangGui} className={NUT_CHINH}>
          {dangGui === "duyet" && <XoayTron trang />}
          {laBanSua ? "Duyệt bản sửa" : "Duyệt & đăng"}
        </button>
      </div>
    </Modal>
  );
}
