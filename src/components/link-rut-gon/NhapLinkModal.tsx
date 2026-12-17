"use client";

// ==========================================================================================
// MỚI (17/12/2026) – Form tạo / sửa link rút gọn sytvl.pages.dev/r/<mã>.
//   • Mã: tự sinh 5 ký tự (mặc định) hoặc tự đặt (VD hoi-nghi-2027) – kiểm tra còn trống ngay khi gõ.
//     Link đã chạy thì KHÔNG đổi mã (có thể đã in QR / giấy mời).
//   • Đích: chỉ https://; chặn link rút gọn trỏ vòng; nhắc khi đích là tài liệu đã có link sẵn.
//   • Hạn dùng (không bắt buộc): chọn ngày cuối còn mở được.
//   • Link đang chạy: chuyên viên đổi đích → chờ admin duyệt, link vẫn trỏ đích cũ.
// ==========================================================================================

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import ChonNgay from "@/components/lich-vang-mat/ChonNgay";
import { kiemTraMaLink, suaLink, taoLink, type LinkInput } from "@/lib/actions/link-rut-gon";
import { homNayVN } from "@/lib/tai-lieu/chung";
import { GIOI_HAN_LINK, chuanHoaMa, duongDanLink, kiemTraDich, laMaLink, type HanhDongLink, type LinkRow, type TrangThaiTaiLieuKey } from "@/lib/link-rut-gon/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import { INPUT, INPUT_GOC, NHAN, NUT_CHINH, NUT_PHU, XoayTron } from "@/components/tai-lieu/chung-ui";

export type MoFormLink = { kieu: "moi" } | { kieu: "sua"; row: LinkRow };

export default function NhapLinkModal({
  mo,
  laAdmin,
  goc,
  onClose,
  onDaLuu,
}: {
  mo: MoFormLink;
  laAdmin: boolean;
  goc: string | null;
  onClose: () => void;
  onDaLuu: (kq: { thongBao: string; id: number; trangThai: TrangThaiTaiLieuKey }) => void;
}) {
  const row = mo.kieu === "sua" ? mo.row : null;
  const daChay = row?.trangThai === "DA_DANG";
  const [tieuDe, setTieuDe] = useState(row?.tieuDe ?? "");
  const [dich, setDich] = useState(row ? row.dichChoDuyet ?? row.dich : "");
  const [tuDat, setTuDat] = useState(!!row);
  const [ma, setMa] = useState(row?.ma ?? "");
  const [coHan, setCoHan] = useState(!!row?.ngayHetHan);
  const [ngayHetHan, setNgayHetHan] = useState(row?.ngayHetHan ?? "");
  const [maTrong, setMaTrong] = useState<null | { ma: string; trong: boolean } | { loi: string }>(null);
  const [dangLuu, setDangLuu] = useState<HanhDongLink | null>(null);
  const [loi, setLoi] = useState("");

  const maChuan = tuDat ? chuanHoaMa(ma) : "";
  const ktDich = dich.trim() ? kiemTraDich(dich, goc) : null;
  const hostGoc = goc ? goc.replace(/^https?:\/\//, "") : "sytvl.pages.dev";

  // Kiểm tra mã tự đặt còn trống (chờ ngừng gõ 400ms)
  useEffect(() => {
    setMaTrong(null);
    if (!tuDat || daChay || !maChuan || maChuan === row?.ma) return;
    if (!laMaLink(maChuan)) return;
    let huy = false;
    const t = setTimeout(() => {
      kiemTraMaLink(maChuan)
        .then((kq) => {
          if (!huy) setMaTrong(kq.ok ? { ma: kq.ma, trong: kq.trong } : { loi: kq.loi });
        })
        .catch(() => undefined);
    }, 400);
    return () => {
      huy = true;
      clearTimeout(t);
    };
  }, [maChuan, tuDat, daChay, row?.ma]);

  function input(): LinkInput {
    return {
      tieuDe,
      dich,
      ma: daChay ? null : tuDat ? maChuan : null,
      ngayHetHan: coHan && ngayHetHan ? ngayHetHan : null,
    };
  }

  async function luu(hanhDong: HanhDongLink) {
    setLoi("");
    if (!tieuDe.trim()) return setLoi("Nhập tên gợi nhớ.");
    if (!ktDich) return setLoi("Dán địa chỉ đích.");
    if (!ktDich.ok) return setLoi(ktDich.loi);
    if (tuDat && !daChay && !laMaLink(maChuan)) return setLoi(`Mã tự đặt gồm ${GIOI_HAN_LINK.maMin}–${GIOI_HAN_LINK.maMax} ký tự: chữ thường không dấu, số, dấu "-".`);
    if (coHan && !ngayHetHan) return setLoi("Chọn ngày hết hạn (hoặc bỏ tick \"Có hạn dùng\").");
    setDangLuu(hanhDong);
    try {
      const kq = row ? await suaLink(row.id, input(), hanhDong, row.capNhatLuc) : await taoLink(input(), hanhDong);
      if (!kq.ok) {
        setLoi(kq.loi);
        return;
      }
      onDaLuu({ thongBao: kq.thongBao, id: "id" in kq ? (kq.id as number) : row!.id, trangThai: kq.trangThai });
    } catch (e) {
      setLoi(loiThanThien(e, "Không lưu được, vui lòng thử lại."));
    } finally {
      setDangLuu(null);
    }
  }

  const maHienThi = daChay ? row!.ma : tuDat ? maChuan || "…" : row && !tuDat ? row.ma : "xxxxx";
  const doiDich = daChay && ktDich?.ok && ktDich.url !== row!.dich;

  return (
    <Modal isOpen onClose={dangLuu ? () => {} : onClose} className="m-4 max-w-[680px] p-5 sm:p-7">
      <h4 className="mb-4 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">{row ? "Sửa link rút gọn" : "Tạo link rút gọn"}</h4>
      <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
        {row?.trangThai === "TRA_LAI" && row.yKienDuyet && (
          <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            <b>Admin trả lại:</b> {row.yKienDuyet}
          </div>
        )}
        {daChay && row?.yKienDuyet && !row.dichChoDuyet && (
          <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            <b>Lần đổi đích gần nhất bị trả lại:</b> {row.yKienDuyet}
          </div>
        )}
        {daChay && (
          <div className="rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
            Link đang chạy: đổi tên / hạn dùng áp dụng ngay. {laAdmin ? "Đổi đích áp dụng ngay." : "Đổi đích cần admin duyệt – trong lúc chờ, link vẫn trỏ đích cũ."} Trang
            công khai cập nhật sau tối đa 5 phút.
          </div>
        )}

        <div>
          <label className={NHAN}>
            Tên gợi nhớ <span className="text-error-500">*</span>
          </label>
          <input
            type="text"
            value={tieuDe}
            maxLength={GIOI_HAN_LINK.tieuDe}
            placeholder="VD: Đăng ký dự hội nghị tổng kết 2026"
            onChange={(e) => setTieuDe(e.target.value)}
            className={INPUT}
          />
          <p className="mt-1 text-xs text-gray-400">Chỉ hiện trong QLCV, người mở link không thấy.</p>
        </div>

        <div>
          <label className={NHAN}>
            Địa chỉ đích (link dài) <span className="text-error-500">*</span>
          </label>
          <textarea
            value={dich}
            rows={2}
            maxLength={GIOI_HAN_LINK.dich}
            placeholder="https://docs.google.com/forms/d/e/…/viewform"
            onChange={(e) => setDich(e.target.value)}
            className={`${INPUT_GOC} resize-y break-all font-mono text-xs`}
          />
          {ktDich && !ktDich.ok && <p className="mt-1 text-xs text-error-600">{ktDich.loi}</p>}
          {ktDich?.ok && (
            <p className="mt-1 text-xs text-gray-500">
              Tên miền đích: <b className="text-gray-800 dark:text-white/90">{new URL(ktDich.url).hostname}</b>
            </p>
          )}
          {ktDich?.ok && ktDich.canhBao && (
            <p className="mt-1 rounded bg-warning-50 px-2 py-1 text-xs text-warning-700 dark:bg-warning-500/15 dark:text-warning-400">{ktDich.canhBao}</p>
          )}
          {row?.dichChoDuyet && <p className="mt-1 text-xs text-[#5925DC]">Đích mới đang chờ duyệt. Đích đang chạy: {row.dich}</p>}
          {doiDich && !laAdmin && <p className="mt-1 text-xs text-warning-700 dark:text-warning-400">Đích mới sẽ chờ admin duyệt.</p>}
        </div>

        <div>
          <label className={NHAN}>Mã (phần sau /r/)</label>
          {daChay ? (
            <p className="text-sm text-gray-600 dark:text-gray-400">Link đã chạy – giữ nguyên mã.</p>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-4 text-sm text-gray-700 dark:text-gray-300">
                <label className="flex items-center gap-2">
                  <input type="radio" checked={!tuDat} onChange={() => setTuDat(false)} className="h-4 w-4 text-brand-500" />
                  {row ? "Giữ mã hiện tại" : "Tự sinh 5 ký tự"}
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={tuDat} onChange={() => setTuDat(true)} className="h-4 w-4 text-brand-500" />
                  Tự đặt (dễ đọc, VD hoi-nghi-2027)
                </label>
              </div>
              {tuDat && (
                <>
                  <input type="text" value={ma} maxLength={60} placeholder="hoi-nghi-2027" onChange={(e) => setMa(e.target.value)} className={`${INPUT} font-mono`} />
                  {ma && maChuan !== ma && <p className="text-xs text-gray-500">Sẽ lưu thành: <b className="font-mono">{maChuan || "(trống)"}</b></p>}
                  {maTrong && "loi" in maTrong && <p className="text-xs text-error-600">{maTrong.loi}</p>}
                  {maTrong && "trong" in maTrong && (
                    <p className={`text-xs ${maTrong.trong ? "text-success-600" : "text-error-600"}`}>{maTrong.trong ? "✓ Mã còn trống" : "Mã đã có người dùng – chọn mã khác"}</p>
                  )}
                </>
              )}
            </div>
          )}
          <div className="mt-2 rounded-lg bg-gray-50 px-3 py-2 font-mono text-sm text-gray-800 dark:bg-white/[0.03] dark:text-white/90">
            {goc ? duongDanLink(goc, maHienThi) : `${hostGoc}/r/${maHienThi}`}
          </div>
        </div>

        <div>
          <label className={`${NHAN} flex items-center gap-2`}>
            <input type="checkbox" checked={coHan} onChange={(e) => setCoHan(e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-brand-500" />
            Có hạn dùng
          </label>
          {coHan ? (
            <div className="max-w-xs">
              <ChonNgay value={ngayHetHan} minDate={homNayVN()} onChange={setNgayHetHan} placeholder="Ngày cuối còn mở được" className={INPUT} />
              <p className="mt-1 text-xs text-gray-400">Hết ngày này, mở link sẽ báo &quot;Link đã hết hạn&quot;.</p>
            </div>
          ) : (
            <p className="text-xs text-gray-400">Không hạn: link chạy tới khi tắt / xoá.</p>
          )}
        </div>

        {loi && (
          <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            ⚠ {loi}
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <button type="button" onClick={onClose} disabled={!!dangLuu} className={NUT_PHU}>
          Huỷ
        </button>
        {daChay ? (
          <button type="button" onClick={() => luu("gui")} disabled={!!dangLuu} className={NUT_CHINH}>
            {dangLuu && <XoayTron trang />}
            {doiDich && !laAdmin ? "Gửi đích mới" : "Lưu"}
          </button>
        ) : (
          <>
            <button type="button" onClick={() => luu("nhap")} disabled={!!dangLuu} className={NUT_PHU}>
              {dangLuu === "nhap" && <XoayTron />}
              Lưu nháp
            </button>
            <button type="button" onClick={() => luu(laAdmin ? "dang" : "gui")} disabled={!!dangLuu} className={NUT_CHINH}>
              {dangLuu && dangLuu !== "nhap" && <XoayTron trang />}
              {laAdmin ? "Chạy ngay" : "Gửi duyệt"}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
