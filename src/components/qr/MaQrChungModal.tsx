"use client";

// ==========================================================================================
// MỚI (17/12/2026) – Hộp mã QR DÙNG CHUNG (thư viện hướng dẫn, link rút gọn).
// Giống hộp QR của tài liệu họp (components/tai-lieu/MaQrModal.tsx – giữ nguyên, không sửa):
// QR mức sửa lỗi H + logo Sở Y tế, tải PNG / PNG kèm tiêu đề / SVG, in, sao chép link.
// Vẽ ngay trên trình duyệt, không gửi gì lên máy chủ.
// ==========================================================================================

import { useEffect, useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";
import { logoDataUrl, svgQrCoLogo, taiLogo, veQrCoLogo } from "@/lib/tai-lieu/qr-logo";
import { NUT_CHINH, NUT_PHU } from "@/components/tai-lieu/chung-ui";

const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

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

async function veAnhKemTieuDe(url: string, tieuDe: string, dongPhu: string): Promise<string> {
  const W = 1200;
  const QR = 860;
  const qr = document.createElement("canvas");
  await veQrCoLogo(qr, url, QR, await taiLogo());
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  ctx.font = `600 46px ${FONT}`;
  const dong = chiaDong(ctx, tieuDe, W - 120);
  const H = 60 + QR + 30 + dong.length * 60 + (dongPhu ? 56 : 0) + 50 + 50;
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
  if (dongPhu) {
    ctx.fillStyle = "#475467";
    ctx.font = `400 34px ${FONT}`;
    ctx.fillText(dongPhu, W / 2, y + 6);
    y += 56;
  }
  ctx.font = `400 26px ${FONT}`;
  ctx.fillStyle = "#667085";
  ctx.fillText(url.replace(/^https:\/\//, ""), W / 2, y + 6);
  return c.toDataURL("image/png");
}

export default function MaQrChungModal({
  url,
  tieuDe,
  dongPhu = "",
  tenFile,
  tieuDeHop = "Mã QR",
  canhBao,
  ghiChu,
  nutThem,
  onClose,
}: {
  url: string | null; // null = chưa đặt TAI_LIEU_URL
  tieuDe: string;
  dongPhu?: string;
  tenFile: string;
  tieuDeHop?: string;
  canhBao?: ReactNode;
  ghiChu?: string;
  nutThem?: { ten: string; href: string }[];
  onClose: () => void;
}) {
  const [anh, setAnh] = useState<string | null>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [daChep, setDaChep] = useState(false);
  const [loi, setLoi] = useState("");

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
      taiXuong(await veAnhKemTieuDe(url, tieuDe, dongPhu), `${tenFile}-kem-tieu-de.png`);
    } catch {
      setLoi("Không tạo được ảnh, thử lại hoặc dùng nút Tải PNG.");
    }
  }

  function taiSvg() {
    if (!svg) return;
    const href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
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
    w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${escHtml(tieuDe)}</title>
<style>body{font-family:${FONT};text-align:center;margin:40px;color:#101828}img{width:70%;max-width:520px}h1{font-size:22px;margin:16px 0 6px}p{margin:4px 0;color:#475467}</style>
</head><body><img src="${anh}" alt="Mã QR"><h1>${escHtml(tieuDe)}</h1>${dongPhu ? `<p>${escHtml(dongPhu)}</p>` : ""}<p style="font-size:13px">Quét mã để mở · ${escHtml(url)}</p>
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
      <h4 className="mb-4 pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">{tieuDeHop}</h4>
      {!url ? (
        <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          <b>Chưa đặt địa chỉ trang công khai.</b> Admin cần thêm biến môi trường <code>TAI_LIEU_URL</code> (VD <code>https://sytvl.pages.dev</code>) trên
          Vercel của QLCV rồi Redeploy.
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
            <div className="mt-2 line-clamp-3 text-sm font-semibold text-gray-800">{tieuDe}</div>
            {dongPhu && <div className="text-xs text-gray-500">{dongPhu}</div>}
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            {canhBao}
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
              {(nutThem ?? []).map((n) => (
                <a key={n.href} href={n.href} target="_blank" rel="noopener noreferrer" className={NUT_PHU}>
                  {n.ten} ↗
                </a>
              ))}
            </div>
            {ghiChu && <p className="text-xs text-gray-400">{ghiChu}</p>}
            {loi && <p className="text-sm text-error-600">{loi}</p>}
          </div>
        </div>
      )}
    </Modal>
  );
}
