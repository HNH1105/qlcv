"use client";

// ==========================================================================================
// MỚI (17/12/2026) – Trang "Link rút gọn" (/link-rut-gon) trong QLCV.
//   • Mọi cán bộ: tab "Của tôi" – tạo link, gửi duyệt, sao chép, mã QR, bật / tắt link đang chạy.
//   • Admin: tab "Chờ duyệt (n)" (link mới + đổi đích), "Tất cả", "Đã xoá".
// Link chạy ở trang công khai: sytvl.pages.dev/r/<mã> (worker chuyển 302 sang đích, đếm lượt mở).
// ==========================================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import ToastProvider, { useToast } from "@/components/ca-nhan/ToastProvider";
import ConfirmDialog from "@/components/ca-nhan/ConfirmDialog";
import { batTatLink, getLink, getLinkDanhSach, khoiPhucLink, xoaLink, type DanhSachLink } from "@/lib/actions/link-rut-gon";
import { SO_NGAY_GIU_BAN_XOA, thoiDiemVN } from "@/lib/tai-lieu/chung";
import { TINH_TRANG_LINK, duongDanLink, quyenLink, tinhTrangLink, type LinkRow, type TabLink } from "@/lib/link-rut-gon/chung";
import { loiThanThien } from "@/lib/giao-ban/loi-than-thien";
import { INPUT, NUT_CHINH, NUT_NHO, XoayTron } from "@/components/tai-lieu/chung-ui";
import MaQrChungModal from "@/components/qr/MaQrChungModal";
import NhapLinkModal, { type MoFormLink } from "./NhapLinkModal";
import DuyetLinkModal from "./DuyetLinkModal";

type XacNhan = { tieuDe: string; moTa: string; ghiChu?: string; nut: string; chay: () => Promise<{ ok: true } | { ok: false; loi: string }>; thongBao: string };

const TEN_TAB: Record<TabLink, string> = { "cua-toi": "Của tôi", "cho-duyet": "Chờ duyệt", "tat-ca": "Tất cả", "da-xoa": "Đã xoá" };
const TAB_HOP_LE: TabLink[] = ["cua-toi", "cho-duyet", "tat-ca", "da-xoa"];

function tenMien(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function ngayVN(s: string | null): string {
  return s ? s.split("-").reverse().join("/") : "";
}

export default function LinkRutGonBoard({ tabDau }: { tabDau?: string }) {
  return (
    <ToastProvider>
      <BoardContent tabDau={tabDau} />
    </ToastProvider>
  );
}

function BoardContent({ tabDau }: { tabDau?: string }) {
  const { show } = useToast();
  const [tab, setTab] = useState<TabLink>(TAB_HOP_LE.includes(tabDau as TabLink) ? (tabDau as TabLink) : "cua-toi");
  const [tuKhoa, setTuKhoa] = useState("");
  const [tuKhoaTre, setTuKhoaTre] = useState("");
  const [data, setData] = useState<DanhSachLink | null>(null);
  const [dangTai, setDangTai] = useState(true);
  const [moForm, setMoForm] = useState<MoFormLink | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [duyet, setDuyet] = useState<LinkRow | null>(null);
  const [qr, setQr] = useState<LinkRow | null>(null);
  const [xacNhan, setXacNhan] = useState<XacNhan | null>(null);
  const [dangXacNhan, setDangXacNhan] = useState(false);
  const [dangMo, setDangMo] = useState<number | null>(null);
  const lanTai = useRef(0);

  useEffect(() => {
    if (TAB_HOP_LE.includes(tabDau as TabLink)) setTab(tabDau as TabLink);
  }, [tabDau]);

  useEffect(() => {
    const t = setTimeout(() => setTuKhoaTre(tuKhoa), 300);
    return () => clearTimeout(t);
  }, [tuKhoa]);

  const taiLai = useCallback(() => {
    const lan = ++lanTai.current;
    setDangTai(true);
    getLinkDanhSach({ tab, tuKhoa: tuKhoaTre })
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
  }, [tab, tuKhoaTre]);

  useEffect(() => {
    taiLai();
  }, [taiLai]);

  const laAdmin = !!data?.laAdmin;
  const goc = data?.goc ?? null;
  const u = { maNV: data?.maNV ?? "", isAdmin: laAdmin };
  const tabs: TabLink[] = laAdmin ? TAB_HOP_LE : ["cua-toi"];

  async function moVoiBanMoi(id: number, lam: (r: LinkRow) => void) {
    setDangMo(id);
    try {
      const kq = await getLink(id);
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

  async function chep(r: LinkRow) {
    if (!goc) return show("error", "Chưa đặt TAI_LIEU_URL", "Admin cần đặt biến môi trường TAI_LIEU_URL trên Vercel.");
    const url = duongDanLink(goc, r.ma);
    try {
      await navigator.clipboard.writeText(url);
      show("success", "Đã sao chép", url);
    } catch {
      window.prompt("Sao chép đường dẫn:", url);
    }
  }

  function nutThaoTac(r: LinkRow) {
    const q = quyenLink(u, { ...r, nguoiTao: r.nguoiTao.maNV });
    const daChay = r.trangThai === "DA_DANG";
    return (
      <div className="flex flex-wrap gap-1.5">
        {q.duyet && (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md bg-brand-500 px-2 py-1 text-xs font-medium text-white hover:bg-brand-600"
            onClick={() => moVoiBanMoi(r.id, setDuyet)}
          >
            {daChay ? "Duyệt đích mới" : "Duyệt"}
          </button>
        )}
        {daChay && (
          <button type="button" className={NUT_NHO} onClick={() => chep(r)}>
            Sao chép
          </button>
        )}
        {q.maQr && (
          <button type="button" className={NUT_NHO} onClick={() => setQr(r)}>
            Mã QR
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
            Sửa
          </button>
        )}
        {q.batTat && (
          <button
            type="button"
            className={NUT_NHO}
            onClick={() =>
              setXacNhan({
                tieuDe: r.dangBat ? "Tạm tắt link?" : "Bật lại link?",
                moTa: r.dangBat ? `Mở ${r.ma} sẽ báo "Link đang tạm tắt" (sau tối đa 5 phút).` : `Link ${r.ma} chạy lại (sau tối đa 5 phút).`,
                nut: r.dangBat ? "Tắt" : "Bật",
                chay: () => batTatLink(r.id, !r.dangBat, r.capNhatLuc),
                thongBao: r.dangBat ? "Đã tắt link." : "Đã bật lại link.",
              })
            }
          >
            {r.dangBat ? "Tắt" : "Bật lại"}
          </button>
        )}
        {q.xoa && (
          <button
            type="button"
            className={`${NUT_NHO} text-error-600`}
            onClick={() =>
              setXacNhan({
                tieuDe: "Xoá link?",
                moTa: `"${r.tieuDe}" sẽ bị xoá${daChay ? ", mở link sẽ báo \"Không tìm thấy\"" : ""}.`,
                ghiChu: `Admin khôi phục được trong ${SO_NGAY_GIU_BAN_XOA} ngày. Mã chưa dùng lại được trong thời gian này.`,
                nut: "Xoá",
                chay: () => xoaLink(r.id, r.capNhatLuc),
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
                tieuDe: "Khôi phục link?",
                moTa: `"${r.tieuDe}" trở lại đúng trạng thái trước khi xoá.`,
                nut: "Khôi phục",
                chay: () => khoiPhucLink(r.id),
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

  function nhanTinhTrang(r: LinkRow) {
    const t = tinhTrangLink(r);
    return (
      <div className="flex flex-wrap gap-1">
        <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TINH_TRANG_LINK[t].nhan}`}>{TINH_TRANG_LINK[t].ten}</span>
        {r.dichChoDuyet && <span className="rounded-full bg-[#F4F3FF] px-2 py-0.5 text-xs font-medium text-[#5925DC] dark:bg-[#7A5AF8]/15 dark:text-[#BDB4FE]">Đích mới chờ duyệt</span>}
      </div>
    );
  }

  function yKien(r: LinkRow) {
    // Trả lại link mới (TRA_LAI) hoặc trả lại yêu cầu đổi đích của link đang chạy
    if (!r.yKienDuyet) return null;
    if (r.trangThai !== "TRA_LAI" && !(r.trangThai === "DA_DANG" && !r.dichChoDuyet)) return null;
    return (
      <div className="mt-1 rounded bg-error-50 px-2 py-1 text-xs text-error-700 dark:bg-error-500/10 dark:text-error-400">
        <b>{r.trangThai === "TRA_LAI" ? "Ý kiến admin:" : "Đổi đích bị trả lại:"}</b> {r.yKienDuyet}
      </div>
    );
  }

  const rows = data?.rows ?? [];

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
          Tạo link rút gọn <span className="text-lg leading-none">+</span>
        </button>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {data && !goc && (
          <div className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
            Chưa đặt biến môi trường <code>TAI_LIEU_URL</code> trên Vercel → chưa sao chép / tạo QR được.
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <input type="search" value={tuKhoa} onChange={(e) => setTuKhoa(e.target.value)} placeholder="Tìm theo tên, mã hoặc đích…" className={`${INPUT} max-w-xs`} />
          {dangTai ? <XoayTron /> : <span className="text-sm text-gray-500">{rows.length} link</span>}
        </div>
        <p className="text-xs text-gray-500">
          Dùng cho giấy mời, khảo sát, đăng ký… có đường dẫn dài. Tài liệu họp / hướng dẫn đã có link ngắn + QR riêng, không cần tạo ở đây.
        </p>

        {rows.length > 0 && (
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800">
                  <th className="py-2 pr-3 font-medium">Link</th>
                  <th className="py-2 pr-3 font-medium">Đích</th>
                  <th className="py-2 pr-3 font-medium" title="Mỗi máy tối đa 1 lượt / 12 giờ, không tính máy quét tự động">
                    Lượt mở
                  </th>
                  <th className="py-2 pr-3 font-medium">Hạn dùng</th>
                  <th className="py-2 pr-3 font-medium">Trạng thái</th>
                  <th className="py-2 pr-3 font-medium">Người tạo</th>
                  <th className="py-2 font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={`border-b border-gray-100 align-top dark:border-gray-800 ${r.trangThai === "TRA_LAI" ? "bg-error-25 dark:bg-error-500/5" : ""}`}>
                    <td className="py-3 pr-3">
                      <div className="font-medium text-gray-800 dark:text-white/90">{r.tieuDe}</div>
                      <div className="font-mono text-xs text-brand-600">/r/{r.ma}</div>
                      {yKien(r)}
                    </td>
                    <td className="max-w-[260px] py-3 pr-3">
                      <a href={r.dich} target="_blank" rel="noopener noreferrer nofollow" className="text-gray-700 hover:text-brand-600 dark:text-gray-300" title={r.dich}>
                        <b>{tenMien(r.dich)}</b>
                        <span className="block truncate text-xs text-gray-400">{r.dich}</span>
                      </a>
                    </td>
                    <td className="py-3 pr-3 tabular-nums text-gray-600 dark:text-gray-400">
                      {r.soLanMo.toLocaleString("vi-VN")}
                      {r.moLanCuoi && <div className="text-xs text-gray-400">{thoiDiemVN(r.moLanCuoi)}</div>}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-gray-600 dark:text-gray-400">{r.ngayHetHan ? ngayVN(r.ngayHetHan) : "Không hạn"}</td>
                    <td className="py-3 pr-3">
                      {nhanTinhTrang(r)}
                      {r.xoaLuc && <div className="mt-1 text-xs text-error-600">Xoá lúc {thoiDiemVN(r.xoaLuc)}</div>}
                    </td>
                    <td className="py-3 pr-3 text-gray-600 dark:text-gray-400">
                      {r.nguoiTao.hoTen}
                      <div className="text-xs text-gray-400">{thoiDiemVN(r.taoLuc)}</div>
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
              <div key={r.id} className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
                <div className="mb-1">{nhanTinhTrang(r)}</div>
                <div className="font-medium text-gray-800 dark:text-white/90">{r.tieuDe}</div>
                <div className="font-mono text-xs text-brand-600">/r/{r.ma}</div>
                <div className="text-xs text-gray-500">
                  → {tenMien(r.dich)} · {r.soLanMo.toLocaleString("vi-VN")} lượt mở · {r.ngayHetHan ? `hạn ${ngayVN(r.ngayHetHan)}` : "không hạn"}
                </div>
                {yKien(r)}
                <div className="mt-3">{nutThaoTac(r)}</div>
              </div>
            ))}
          </div>
        )}

        {!dangTai && rows.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 px-4 py-10 text-center dark:border-gray-700">
            <p className="text-sm text-gray-500">
              {tab === "cho-duyet" ? "Không có link nào chờ duyệt." : tab === "da-xoa" ? "Không có link đã xoá." : tuKhoaTre ? "Không có link khớp." : 'Chưa có link nào. Bấm "Tạo link rút gọn".'}
            </p>
          </div>
        )}
      </div>

      {moForm && data && (
        <NhapLinkModal
          key={formKey}
          mo={moForm}
          laAdmin={laAdmin}
          goc={goc}
          onClose={() => setMoForm(null)}
          onDaLuu={(kq) => {
            // MỚI (28/12/2026) – link VỪA chạy (tạo mới / nháp → chạy) thì mở luôn hộp mã QR có logo để tải; sửa link đang chạy thì không mở
            const vuaChay = kq.trangThai === "DA_DANG" && !(moForm.kieu === "sua" && moForm.row.trangThai === "DA_DANG");
            setMoForm(null);
            show("success", "Đã lưu", kq.thongBao);
            taiLai();
            if (vuaChay) moVoiBanMoi(kq.id, setQr);
          }}
        />
      )}

      {duyet && (
        <DuyetLinkModal
          key={`d${duyet.id}-${duyet.capNhatLuc}`}
          row={duyet}
          goc={goc}
          onClose={() => setDuyet(null)}
          onXong={(tb, moQr) => {
            const id = duyet.id;
            setDuyet(null);
            show("success", "Xong", tb);
            taiLai();
            if (moQr) moVoiBanMoi(id, setQr); // MỚI (28/12/2026) – duyệt link mới xong → mở luôn hộp mã QR
          }}
        />
      )}

      {qr && (
        <MaQrChungModal
          url={goc ? duongDanLink(goc, qr.ma) : null}
          tieuDe={qr.tieuDe}
          tenFile={`QR-link-${qr.ma}`}
          tieuDeHop="Mã QR link rút gọn"
          canhBao={
            qr.trangThai !== "DA_DANG" ? (
              <div className="rounded-lg border border-warning-200 bg-warning-50 px-3 py-2 text-sm text-warning-700">Link chưa chạy: quét bây giờ sẽ báo &quot;Link chưa được kích hoạt&quot;.</div>
            ) : undefined
          }
          ghiChu="Mã QR không đổi khi đổi đích – in 1 lần, sau này chỉ cần đổi đích trong QLCV."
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
