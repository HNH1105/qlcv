// ==========================================================================================
// TÍNH NĂNG MỚI – Mã QR có logo Sở Y tế ở giữa (dùng cho hộp Mã QR của Tài liệu họp – tập huấn).
// Mức sửa lỗi H (khôi phục được ~30% mã bị che) + logo chỉ chiếm ~24% bề ngang phần mã
// → điện thoại vẫn quét được (đã thử giải mã ở cỡ 160 px, 320 px, 1024 px, cả ảnh bị mờ).
// Chỉ chạy trên trình duyệt (canvas, fetch logo).
// ==========================================================================================
import QRCode from "qrcode";

export const MUC_SUA_LOI = "H" as const;
export const LE_QR = 2; // lề trắng quanh mã (tính theo ô)
const TY_LE_NEN = 0.24; // đường kính nền trắng tròn / bề ngang phần mã (không tính lề)
const TY_LE_LOGO = 0.88; // logo chiếm bao nhiêu trong nền trắng
export const LOGO_QR = "/images/logo/logo-syt-qr.png";

function soO(url: string): number {
  return QRCode.create(url, { errorCorrectionLevel: MUC_SUA_LOI }).modules.size;
}

/** Tải ảnh logo (null nếu lỗi → vẫn vẽ QR, chỉ không có logo) */
export async function taiLogo(src = LOGO_QR): Promise<HTMLImageElement | null> {
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

/** Logo dạng data URL để nhúng vào file SVG tải về (file SVG đứng riêng, không phụ thuộc web) */
export async function logoDataUrl(src = LOGO_QR): Promise<string | null> {
  try {
    const blob = await (await fetch(src)).blob();
    return await new Promise((ok, loi) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = () => loi(r.error);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Vẽ QR (rộng `width` px) lên canvas, chèn logo tròn ở giữa */
export async function veQrCoLogo(canvas: HTMLCanvasElement, url: string, width: number, logo: HTMLImageElement | null): Promise<void> {
  await QRCode.toCanvas(canvas, url, { errorCorrectionLevel: MUC_SUA_LOI, margin: LE_QR, width });
  if (!logo) return;
  const n = soO(url);
  const W = canvas.width;
  const d = TY_LE_NEN * n * (W / (n + 2 * LE_QR));
  const a = d * TY_LE_LOGO;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(W / 2, W / 2, d / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(logo, W / 2 - a / 2, W / 2 - a / 2, a, a);
}

/** Chuỗi SVG của QR; có logoHref thì chèn logo tròn ở giữa */
export async function svgQrCoLogo(url: string, logoHref: string | null): Promise<string> {
  const s = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: MUC_SUA_LOI, margin: LE_QR });
  if (!logoHref) return s;
  const m = s.match(/viewBox="0 0 (\d+) (\d+)"/);
  if (!m) return s;
  const N = Number(m[1]);
  const d = TY_LE_NEN * (N - 2 * LE_QR);
  const a = d * TY_LE_LOGO;
  const c = N / 2;
  const chen =
    `<circle cx="${c}" cy="${c}" r="${d / 2}" fill="#ffffff" shape-rendering="geometricPrecision"/>` +
    `<image x="${c - a / 2}" y="${c - a / 2}" width="${a}" height="${a}" href="${logoHref}" xlink:href="${logoHref}" preserveAspectRatio="xMidYMid meet"/>`;
  return s.replace("<svg ", '<svg xmlns:xlink="http://www.w3.org/1999/xlink" ').replace("</svg>", `${chen}</svg>`);
}
