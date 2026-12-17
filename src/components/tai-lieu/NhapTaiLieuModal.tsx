"use client";

// ==========================================================================================
// TÍNH NĂNG MỚI – Form thêm / sửa tài liệu họp – tập huấn.
//   • Thêm mới: chuyên viên [Lưu nháp] [Gửi duyệt]; admin [Lưu nháp] [Đăng ngay].
//   • Sửa bài chưa đăng: như trên.
//   • Sửa bài ĐÃ ĐĂNG: admin [Lưu] (áp dụng ngay); chuyên viên [Gửi bản sửa] → bản công khai giữ
//     nguyên tới khi admin duyệt bản sửa.
// Dán link → tự nhận loại (Drive – xem nhúng / Video ghi hình / Link). Server kiểm tra lại toàn bộ.
// Component được mount lại mỗi lần mở (parent đặt key) nên state khởi tạo thẳng từ props.
// ==========================================================================================

import { useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import ChonNgay from "@/components/lich-vang-mat/ChonNgay";
import { suaTaiLieu, taoTaiLieu, type TaiLieuInput } from "@/lib/actions/tai-lieu";
import {
  GIOI_HAN,
  KIEU_LINK,
  LOAI_SU_KIEN,
  LOAI_SU_KIEN_KEYS,
  goiYLoaiLink,
  homNayVN,
  kiemTraNoiDung,
  loaiHopLe,
  phanTichLink,
  type HanhDongLuu,
  type LoaiLink,
  type LoaiSuKienKey,
  type TaiLieuRow,
  type TrangThaiTaiLieuKey,
} from "@/lib/tai-lieu/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import { BieuTuongLink, INPUT, INPUT_GOC, NHAN, NUT_CHINH, NUT_NHO, NUT_PHU, XoayTron } from "./chung-ui";
import { DIA_DIEM_GOI_Y, diaDiemGoiY, docBanDo } from "@/lib/tai-lieu/ban-do"; // MỚI 17/12/2026 – bản đồ Google Maps
import KhungBanDo from "./BanDo"; // MỚI 17/12/2026

export type MoFormTaiLieu = { kieu: "moi" } | { kieu: "sua"; row: TaiLieuRow };

type DongLink = { khoa: number; ten: string; url: string; loai: LoaiLink; tuChon: boolean };

let demKhoa = 0;
const khoaMoi = () => ++demKhoa;

const TEN_LOAI_LINK: Record<LoaiLink, string> = {
  drive: "Drive – xem nhúng",
  video: "Video ghi hình",
  link: "Link (mở tab mới)",
};

export default function NhapTaiLieuModal({
  mo,
  laAdmin,
  onClose,
  onDaLuu,
}: {
  mo: MoFormTaiLieu;
  laAdmin: boolean;
  onClose: () => void;
  onDaLuu: (kq: { thongBao: string; id: number; trangThai: TrangThaiTaiLieuKey; laBanSua: boolean }) => void;
}) {
  const row = mo.kieu === "sua" ? mo.row : null;
  const daDang = row?.trangThai === "DA_DANG";
  const suaBanSua = !!row && daDang && !laAdmin; // chuyên viên sửa bài đã đăng → gửi bản sửa
  // Chuyên viên đang có bản sửa (chờ duyệt / bị trả lại) → mở form với nội dung bản sửa để sửa tiếp
  const nguon = suaBanSua && row?.banSua ? row.banSua.noiDung : row;

  const [loai, setLoai] = useState<LoaiSuKienKey>(nguon?.loai ?? "TAP_HUAN");
  const [tieuDe, setTieuDe] = useState(nguon?.tieuDe ?? "");
  const [tuNgay, setTuNgay] = useState(nguon?.tuNgay ?? homNayVN());
  const [nhieuNgay, setNhieuNgay] = useState(!!nguon?.denNgay);
  const [denNgay, setDenNgay] = useState(nguon?.denNgay ?? "");
  const [gio, setGio] = useState(nguon?.gio ?? "");
  const [diaDiem, setDiaDiem] = useState(nguon?.diaDiem ?? "");
  const [noiDung, setNoiDung] = useState(nguon?.noiDung ?? "");
  const [congKhai, setCongKhai] = useState(row ? row.congKhai : true);
  const [banDo, setBanDo] = useState(nguon?.banDo ?? ""); // MỚI 17/12/2026
  const [links, setLinks] = useState<DongLink[]>(() =>
    nguon && nguon.taiLieu.length > 0
      ? nguon.taiLieu.map((m) => ({ khoa: khoaMoi(), ten: m.ten, url: m.url, loai: m.loai, tuChon: true }))
      : [{ khoa: khoaMoi(), ten: "", url: "", loai: "drive", tuChon: false }]
  );
  const [dangLuu, setDangLuu] = useState<HanhDongLuu | null>(null);
  const [loiServer, setLoiServer] = useState("");
  const [daBamLuu, setDaBamLuu] = useState(false);

  function input(): TaiLieuInput {
    return {
      loai,
      tieuDe,
      tuNgay,
      denNgay: nhieuNgay && denNgay ? denNgay : null,
      gio: gio || null,
      diaDiem: diaDiem || null,
      noiDung: noiDung || null,
      // Bỏ các dòng trống hoàn toàn (người dùng bấm "+ Thêm" nhưng không nhập gì)
      taiLieu: links.filter((l) => l.ten.trim() || l.url.trim()).map((l) => ({ ten: l.ten, url: l.url, loai: l.loai })),
      congKhai,
      banDo: banDo.trim() || null, // MỚI 17/12/2026 – server chuẩn hoá lại (lấy src trong mã <iframe>)
    };
  }

  const loiNhap = useMemo(() => {
    const kt = kiemTraNoiDung(input(), false);
    if (!kt.ok) return kt.loi;
    if (nhieuNgay && !denNgay) return "Chọn Đến ngày (hoặc bỏ chọn \"Nhiều ngày\").";
    return "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loai, tieuDe, tuNgay, nhieuNgay, denNgay, gio, diaDiem, noiDung, links, banDo]);

  function doiLink(khoa: number, sua: Partial<DongLink>) {
    setLinks((ds) =>
      ds.map((l) => {
        if (l.khoa !== khoa) return l;
        const moi = { ...l, ...sua };
        // Dán link mà người dùng chưa tự chọn loại → tự nhận loại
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
    const kt = kiemTraNoiDung(vao, hanhDong !== "nhap" || daDang);
    if (!kt.ok) {
      setLoiServer(kt.loi);
      return;
    }
    if (nhieuNgay && !denNgay) {
      setLoiServer('Chọn Đến ngày (hoặc bỏ chọn "Nhiều ngày").');
      return;
    }
    setDangLuu(hanhDong);
    try {
      const kq = row ? await suaTaiLieu(row.id, vao, hanhDong, row.capNhatLuc) : await taoTaiLieu(vao, hanhDong);
      if (!kq.ok) {
        setLoiServer(kq.loi);
        return;
      }
      onDaLuu({
        thongBao: kq.thongBao,
        id: "id" in kq ? kq.id : row!.id,
        trangThai: kq.trangThai,
        laBanSua: "laBanSua" in kq ? kq.laBanSua : false,
      });
    } catch (e) {
      setLoiServer(loiThanThien(e, "Không lưu được, vui lòng thử lại."));
    } finally {
      setDangLuu(null);
    }
  }

  const tieuDeForm = !row
    ? "Thêm tài liệu họp – tập huấn"
    : suaBanSua
      ? "Sửa tài liệu đã đăng (gửi bản sửa)"
      : "Sửa tài liệu";

  return (
    <Modal isOpen onClose={dangLuu ? () => {} : onClose} className="m-4 max-w-[760px] p-5 sm:p-7">
      <h4 className="mb-4 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">{tieuDeForm}</h4>

      <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
        {/* ----- Thông báo theo tình trạng ----- */}
        {row?.trangThai === "TRA_LAI" && row.yKienDuyet && (
          <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            <b>Admin trả lại:</b> {row.yKienDuyet}
          </div>
        )}
        {suaBanSua && (
          <div className="rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
            Bản đang hiện công khai <b>giữ nguyên</b> cho tới khi admin duyệt bản sửa. Mã QR không đổi.
            {row?.banSua?.trangThai === "CHO_DUYET" && <div className="mt-1">Bạn đang sửa tiếp bản sửa đang chờ duyệt.</div>}
            {row?.banSua?.trangThai === "TRA_LAI" && (
              <div className="mt-1 text-error-700 dark:text-error-400">
                <b>Bản sửa bị trả lại:</b> {row.banSua.yKien}
              </div>
            )}
          </div>
        )}
        {laAdmin && daDang && (
          <div className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
            Tài liệu đang công khai: lưu xong trang công khai đổi sau tối đa khoảng 1 phút. Mã QR giữ nguyên.
          </div>
        )}

        {/* ----- Loại ----- */}
        <div>
          <label className={NHAN}>
            Loại <span className="text-error-500">*</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {LOAI_SU_KIEN_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setLoai(k)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  loai === k
                    ? LOAI_SU_KIEN[k].chip
                    : "border-gray-300 bg-white text-gray-700 hover:border-gray-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                }`}
              >
                {LOAI_SU_KIEN[k].ten}
              </button>
            ))}
          </div>
        </div>

        {/* ----- Tiêu đề ----- */}
        <div>
          <label className={NHAN}>
            Tiêu đề <span className="text-error-500">*</span>
          </label>
          <input
            type="text"
            value={tieuDe}
            maxLength={GIOI_HAN.tieuDe}
            placeholder="VD: Tập huấn phần mềm quản lý văn bản và điều hành"
            onChange={(e) => setTieuDe(e.target.value)}
            className={INPUT}
          />
        </div>

        {/* ----- Thời gian ----- */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={NHAN}>
              {nhieuNgay ? "Từ ngày" : "Ngày"} <span className="text-error-500">*</span>
            </label>
            <ChonNgay value={tuNgay} onChange={setTuNgay} className={INPUT} />
          </div>
          <div>
            <label className={`${NHAN} flex items-center gap-2`}>
              <input
                type="checkbox"
                checked={nhieuNgay}
                onChange={(e) => setNhieuNgay(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-brand-500"
              />
              Nhiều ngày
            </label>
            {nhieuNgay ? (
              <ChonNgay value={denNgay} minDate={tuNgay || undefined} onChange={setDenNgay} placeholder="Đến ngày" className={INPUT} />
            ) : (
              <div className="flex h-11 items-center text-xs text-gray-400">Tích nếu diễn ra nhiều ngày</div>
            )}
          </div>
          <div>
            <label className={NHAN}>Giờ bắt đầu</label>
            <input type="time" value={gio} onChange={(e) => setGio(e.target.value)} className={INPUT} />
          </div>
        </div>

        <div>
          <label className={NHAN}>Địa điểm</label>
          <input
            type="text"
            value={diaDiem}
            maxLength={GIOI_HAN.diaDiem}
            placeholder="VD: Hội trường Sở Y tế"
            onChange={(e) => setDiaDiem(e.target.value)}
            className={INPUT}
          />
        </div>

        {/* ----- MỚI 17/12/2026 – Bản đồ Google Maps ----- */}
        <OBanDo giaTri={banDo} onDoi={setBanDo} diaDiem={diaDiem} onDiaDiem={setDiaDiem} />

        <div>
          <label className={NHAN}>Nội dung / chương trình</label>
          <textarea
            value={noiDung}
            maxLength={GIOI_HAN.noiDung}
            rows={3}
            placeholder="Không bắt buộc. Xuống dòng được."
            onChange={(e) => setNoiDung(e.target.value)}
            className={`${INPUT_GOC} resize-y`}
          />
        </div>

        {/* ----- Link tài liệu ----- */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Tài liệu (link) <span className="text-error-500">*</span>
            </label>
            <span className="text-xs text-gray-400">
              {links.length}/{GIOI_HAN.soLink}
            </span>
          </div>
          <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
            Dán link Google Drive / Docs / Sheets / Slides / thư mục Drive, YouTube hoặc link khác. File Drive cần chia sẻ
            &quot;Bất kỳ ai có đường liên kết – Người xem&quot;. Nhanh nhất: gom file vào 1 thư mục Drive rồi dán 1 link.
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
                      maxLength={GIOI_HAN.tenLink}
                      placeholder={`Tên tài liệu ${i + 1}, VD: Giấy mời`}
                      onChange={(e) => doiLink(l.khoa, { ten: e.target.value })}
                      className={INPUT}
                    />
                    <input
                      type="url"
                      value={l.url}
                      maxLength={GIOI_HAN.url}
                      placeholder="https://drive.google.com/..."
                      onChange={(e) => doiLink(l.khoa, { url: e.target.value })}
                      className={INPUT}
                    />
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
                    {!khongHttps && saiLoai && (
                      <span className="text-xs text-warning-700 dark:text-warning-400">
                        Link này không nhúng được kiểu &quot;{TEN_LOAI_LINK[l.loai]}&quot; → khi lưu sẽ tự đổi loại
                      </span>
                    )}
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
                        title="Xoá dòng"
                      >
                        Xoá
                      </button>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          {links.length < GIOI_HAN.soLink && (
            <button
              type="button"
              onClick={() => setLinks((ds) => [...ds, { khoa: khoaMoi(), ten: "", url: "", loai: "drive", tuChon: false }])}
              className={`${NUT_NHO} mt-2`}
            >
              + Thêm tài liệu
            </button>
          )}
        </div>

        {/* ----- Hiển thị (chuyên viên sửa bài đã đăng: admin quyết, không hiện ô này) ----- */}
        {!suaBanSua && (
          <div>
            <label className={NHAN}>Hiển thị trên trang công khai</label>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                [true, "Công khai", "Hiện trên trang danh sách + mở được bằng QR"],
                [false, "Không công khai", "Không hiện trên danh sách, chỉ ai có QR / link mới xem"],
              ].map(([gt, ten, moTa]) => (
                <button
                  key={String(gt)}
                  type="button"
                  onClick={() => setCongKhai(gt as boolean)}
                  className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
                    congKhai === gt
                      ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                      : "border-gray-300 bg-white text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                  }`}
                >
                  <div className="font-medium">{ten as string}</div>
                  <div className="text-xs opacity-75">{moTa as string}</div>
                </button>
              ))}
            </div>
            {!laAdmin && <p className="mt-1 text-xs text-gray-400">Đây là đề xuất của bạn; admin quyết khi duyệt.</p>}
          </div>
        )}

        {(loiServer || (daBamLuu && loiNhap)) && (
          <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            ⚠ {loiServer || loiNhap}
          </div>
        )}
      </div>

      {/* ----- Nút ----- */}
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

// ==========================================================================================
// MỚI 17/12/2026 – Ô "Bản đồ (Google Maps)": dán mã "Nhúng bản đồ" hoặc link Google Maps.
// Xem trước ngay; kiểm tra bằng cùng hàm docBanDo mà server dùng.
// ==========================================================================================
function OBanDo({
  giaTri,
  onDoi,
  diaDiem,
  onDiaDiem,
}: {
  giaTri: string;
  onDoi: (s: string) => void;
  diaDiem: string;
  onDiaDiem: (s: string) => void;
}) {
  const [moHuongDan, setMoHuongDan] = useState(false);
  const kq = docBanDo(giaTri);
  const dangChon = kq.ok ? diaDiemGoiY(kq.url) : null;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Bản đồ (Google Maps)</label>
        <button type="button" onClick={() => setMoHuongDan((x) => !x)} className="text-xs font-medium text-brand-600 hover:text-brand-700">
          {moHuongDan ? "Ẩn hướng dẫn" : "Cách lấy mã bản đồ?"}
        </button>
      </div>
      {moHuongDan && (
        <ol className="mb-2 list-decimal space-y-0.5 rounded-lg bg-gray-50 py-2 pl-8 pr-3 text-xs text-gray-600 dark:bg-white/[0.03] dark:text-gray-400">
          <li>Mở Google Maps trên máy tính, tìm đúng địa điểm (VD: Hội trường Sở Y tế Vĩnh Long).</li>
          <li>
            Bấm <b>Chia sẻ</b> → thẻ <b>Nhúng bản đồ</b> → <b>Sao chép HTML</b>.
          </li>
          <li>Dán nguyên đoạn vừa chép vào ô dưới (QLCV tự lấy phần cần thiết).</li>
          <li>Dán link thường (maps.app.goo.gl/…) cũng được nhưng trang chỉ hiện nút mở bản đồ, không hiện khung.</li>
        </ol>
      )}
      {/* 5 địa điểm hay dùng (theo thứ tự ưu tiên) – bấm là gắn bản đồ có ghim; ô Địa điểm đang trống thì điền luôn tên */}
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-gray-500">Gợi ý:</span>
        {DIA_DIEM_GOI_Y.map((d) => (
          <button
            key={d.khoa}
            type="button"
            title={d.ten}
            onClick={() => {
              onDoi(d.nhung);
              if (!diaDiem.trim()) onDiaDiem(d.ten);
            }}
            className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition ${
              dangChon?.khoa === d.khoa
                ? "bg-brand-500 text-white ring-brand-500"
                : "bg-white text-gray-700 ring-gray-300 hover:ring-brand-300 dark:bg-gray-900 dark:text-gray-300 dark:ring-gray-700"
            }`}
          >
            {d.ngan}
          </button>
        ))}
      </div>
      <textarea
        value={giaTri}
        rows={2}
        placeholder='Không bắt buộc. Bấm 1 gợi ý ở trên, hoặc dán mã "Nhúng bản đồ" (<iframe src="https://www.google.com/maps/embed?pb=…">) / link Google Maps khác'
        onChange={(e) => onDoi(e.target.value)}
        className={`${INPUT_GOC} resize-y font-mono text-xs`}
      />
      {giaTri.trim() && !kq.ok && <p className="mt-1 text-xs text-error-600">{kq.loi}</p>}
      {dangChon && <p className="mt-1 text-xs text-gray-500">Đang chọn: {dangChon.ten}. Muốn địa điểm khác: bấm “Bỏ bản đồ” rồi dán link Google Maps khác.</p>}
      {kq.ok && kq.url && (
        <div className="mt-2 space-y-1">
          <KhungBanDo url={kq.url} cao="h-48" />
          <div className="flex justify-end">
            <button type="button" onClick={() => onDoi("")} className={`${NUT_NHO} text-error-600`}>
              Bỏ bản đồ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
