"use client";

// ==========================================================================================
// TÍNH NĂNG MỚI – Hộp mã QR của 1 tài liệu.
// Nội dung QR = <TAI_LIEU_URL>/tai-lieu/<loại>/<mã>, mức sửa lỗi H + logo Sở Y tế ở giữa
// (xem src/lib/tai-lieu/qr-logo.ts). Vẽ ngay trên trình duyệt (thư viện qrcode), không gửi gì lên
// máy chủ. Chưa đặt TAI_LIEU_URL → không cho tải (tránh in QR trỏ sai chỗ).
// ==========================================================================================

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { LOAI_SU_KIEN, duongDanCongKhai, moTaThoiGian, type TaiLieuRow } from "@/lib/tai-lieu/chung";
import { logoDataUrl, svgQrCoLogo, taiLogo, veQrCoLogo } from "@/lib/tai-lieu/qr-logo";
import { NUT_CHINH, NUT_PHU } from "./chung-ui";

function taiXuong(href: string, tenFile: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = tenFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function escHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Xuống dòng chữ theo bề rộng canvas */
function chiaDong(ctx: CanvasRenderingContext2D, chu: string, rongToiDa: number): string[] {
  const tu = chu.split(/\s+/);
  const dong: string[] = [];
  let cur = "";
  for (const t of tu) {
    const thu = cur ? `${cur} ${t}` : t;
    if (ctx.measureText(thu).width <= rongToiDa || !cur) cur = thu;
    else {
      dong.push(cur);
      cur = t;
    }
  }
  if (cur) dong.push(cur);
  return dong.slice(0, 4);
}

const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** PNG 1200 px: QR + tiêu đề + thời gian + đường dẫn – để dán vào Word / giấy mời */
async function veAnhKemTieuDe(url: string, tieuDe: string, thoiGian: string): Promise<string> {
  const W = 1200;
  const QR = 860;
  const qr = document.createElement("canvas");
  await veQrCoLogo(qr, url, QR, await taiLogo());
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  ctx.font = `600 46px ${FONT}`;
  const dong = chiaDong(ctx, tieuDe, W - 120);
  const H = 60 + QR + 30 + dong.length * 60 + 56 + 50 + 50;
  c.width = W;
  c.height = H;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(qr, (W - QR) / 2, 50, QR, QR);
  ctx.fillStyle = "#101828";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `600 46px ${FONT}`;
  let y = 50 + QR + 30;
  for (const d of dong) {
    ctx.fillText(d, W / 2, y);
    y += 60;
  }
  ctx.fillStyle = "#475467";
  ctx.font = `400 34px ${FONT}`;
  ctx.fillText(thoiGian, W / 2, y + 6);
  ctx.font = `400 26px ${FONT}`;
  ctx.fillStyle = "#667085";
  ctx.fillText(url.replace(/^https:\/\//, ""), W / 2, y + 62);
  return c.toDataURL("image/png");
}

export default function MaQrModal({ row, goc, onClose }: { row: TaiLieuRow; goc: string | null; onClose: () => void }) {
  const url = goc ? duongDanCongKhai(goc, row.loai, row.ma) : null;
  const thoiGian = moTaThoiGian(row.tuNgay, row.denNgay, row.gio) + (row.diaDiem ? ` · ${row.diaDiem}` : "");
  const [anh, setAnh] = useState<string | null>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [daChep, setDaChep] = useState(false);
  const [loi, setLoi] = useState("");
  const tenFile = `QR-${LOAI_SU_KIEN[row.loai].slug}-${row.ma}`;

  useEffect(() => {
    if (!url) return;
    let huy = false;
    (async () => {
      const [logo, logoSvg] = await Promise.all([taiLogo(), logoDataUrl()]);
      const c = document.createElement("canvas");
      await veQrCoLogo(c, url, 1024, logo);
      const s = await svgQrCoLogo(url, logoSvg);
      if (huy) return;
      setAnh(c.toDataURL("image/png"));
      setSvg(s);
    })().catch(() => setLoi("Không tạo được mã QR."));
    return () => {
      huy = true;
    };
  }, [url]);

  async function taiKemTieuDe() {
    if (!url) return;
    try {
      taiXuong(await veAnhKemTieuDe(url, row.tieuDe, thoiGian), `${tenFile}-kem-tieu-de.png`);
    } catch {
      setLoi("Không tạo được ảnh, thử lại hoặc dùng nút Tải PNG.");
    }
  }

  function taiSvg() {
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const href = URL.createObjectURL(blob);
    taiXuong(href, `${tenFile}.svg`);
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  }

  function inQr() {
    if (!anh || !url) return;
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) {
      setLoi("Trình duyệt chặn cửa sổ in. Cho phép cửa sổ bật lên rồi thử lại.");
      return;
    }
    w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${escHtml(row.tieuDe)}</title>
<style>body{font-family:${FONT};text-align:center;margin:40px;color:#101828}img{width:70%;max-width:520px}h1{font-size:22px;margin:16px 0 6px}p{margin:4px 0;color:#475467}</style>
</head><body><img src="${anh}" alt="Mã QR"><h1>${escHtml(row.tieuDe)}</h1><p>${escHtml(thoiGian)}</p><p style="font-size:13px">Quét mã để xem tài liệu · ${escHtml(url)}</p>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
    w.document.close();
  }

  async function chepLink() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setDaChep(true);
      setTimeout(() => setDaChep(false), 2000);
    } catch {
      window.prompt("Sao chép đường dẫn:", url);
    }
  }

  return (
    <Modal isOpen onClose={onClose} className="m-4 max-w-[720px] p-5 sm:p-7">
      <h4 className="mb-4 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">Mã QR tài liệu</h4>

      {!url ? (
        <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          <b>Chưa đặt địa chỉ trang công khai.</b> Admin cần thêm biến môi trường <code>TAI_LIEU_URL</code> (VD{" "}
          <code>https://sytvl.pages.dev</code>) trên Vercel của QLCV rồi Redeploy. Chưa đặt thì không tạo QR để tránh in mã trỏ sai chỗ.
        </div>
      ) : (
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="mx-auto w-full max-w-[240px] shrink-0 rounded-xl border border-gray-200 bg-white p-3 text-center dark:border-gray-800">
            {anh ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={anh} alt="Mã QR" className="mx-auto w-full" />
            ) : (
              <div className="aspect-square w-full animate-pulse rounded bg-gray-100" />
            )}
            <div className="mt-2 line-clamp-3 text-sm font-semibold text-gray-800">{row.tieuDe}</div>
            <div className="text-xs text-gray-500">{thoiGian}</div>
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            {row.trangThai !== "DA_DANG" && (
              <div className="rounded-lg border border-warning-200 bg-warning-50 px-3 py-2 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
                Tài liệu chưa đăng: quét bây giờ sẽ báo &quot;Tài liệu chưa sẵn sàng&quot;. Mã vẫn giữ nguyên sau khi đăng.
              </div>
            )}
            {row.trangThai === "DA_DANG" && !row.congKhai && (
              <div className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600 dark:bg-white/[0.03] dark:text-gray-400">
                Không công khai: không hiện trên trang danh sách, chỉ ai có mã QR / link này mới mở được.
              </div>
            )}
            <div className="break-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs text-gray-700 dark:bg-white/[0.03] dark:text-gray-300">{url}</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={taiKemTieuDe} disabled={!anh} className={NUT_CHINH}>
                Tải PNG kèm tiêu đề
              </button>
              <button type="button" onClick={() => anh && taiXuong(anh, `${tenFile}.png`)} disabled={!anh} className={NUT_PHU}>
                Tải PNG
              </button>
              <button type="button" onClick={taiSvg} disabled={!svg} className={NUT_PHU}>
                Tải SVG
              </button>
              <button type="button" onClick={inQr} disabled={!anh} className={NUT_PHU}>
                In
              </button>
              <button type="button" onClick={chepLink} className={NUT_PHU}>
                {daChep ? "Đã chép ✓" : "Sao chép link"}
              </button>
              <a href={url} target="_blank" rel="noopener noreferrer" className={NUT_PHU}>
                Xem trang ↗
              </a>
              <a href={`${url}/trinh-chieu`} target="_blank" rel="noopener noreferrer" className={NUT_PHU}>
                Trình chiếu ↗
              </a>
            </div>
            <p className="text-xs text-gray-400">
              Mã QR không đổi khi sửa tài liệu. Đổi loại sau khi đã in QR thì mã cũ vẫn mở được (tự chuyển sang đường dẫn mới).
            </p>
            {loi && <p className="text-sm text-error-600">{loi}</p>}
          </div>
        </div>
      )}
    </Modal>
  );
}
