// ==========================================================================================
// MỚI (17/12/2026) – Bản đồ Google Maps cho tài liệu họp / tập huấn / hội nghị.
// Dùng được cả ở server (kiểm tra trước khi ghi) lẫn trình duyệt (xem trước trong form).
// Trang công khai (tai-lieu-syt/src/lib/ban-do.ts) có bản sao các hàm đọc – sửa thì sửa cả 2 nơi.
//
// KHÔNG dùng khoá API Google. Nhận 2 dạng:
//   1. Mã / link "Nhúng bản đồ" của Google Maps (Chia sẻ → Nhúng bản đồ → Sao chép HTML):
//      https://www.google.com/maps/embed?pb=…  → trang công khai hiện khung bản đồ + nút Chỉ đường.
//   2. Link Google Maps thường (google.com/maps/…, maps.app.goo.gl/…) → Google không cho nhúng
//      loại này nên trang chỉ hiện nút "Mở Google Maps" / "Chỉ đường".
// Lưu 1 chuỗi URL (cột ban_do, tối đa 2000 ký tự).
// ==========================================================================================

export const GIOI_HAN_BAN_DO = 2000;
const GOC_NHUNG = "https://www.google.com/maps/embed?";

/**
 * MỚI (17/12/2026) – 5 địa điểm hay dùng, hiện thành nút gợi ý trong ô "Bản đồ" của QLCV (đúng thứ tự ưu tiên).
 *   nhung: link "Nhúng bản đồ" có ghim địa điểm (đã kiểm tra hiển thị đúng 17/12/2026)
 *   mo:    link mở Google Maps (link chia sẻ của Văn phòng; Trụ sở 1 dùng mã địa điểm vì link gốc là trang tìm kiếm)
 * Thêm / sửa địa điểm: sửa mảng này ở CẢ 2 nơi (QLCV src/lib/tai-lieu/ban-do.ts và trang công khai src/lib/ban-do.ts).
 */
export type DiaDiemGoiY = { khoa: string; ngan: string; ten: string; nhung: string; mo: string };
export const DIA_DIEM_GOI_Y: DiaDiemGoiY[] = [
  {
    khoa: "tru-so-1",
    ngan: "Trụ sở 1",
    ten: "Sở Y tế tỉnh Vĩnh Long (Trụ sở 1)",
    nhung: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1962.6!2d105.975518!3d10.2546082!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x310a82d32f8fca27%3A0x251bae41f8bdafaf!2zVmluaCBMb25nIERlcGFydG1lbnQgb2YgSGVhbHRo!5e0!3m2!1svi!2s!4v1766000000000!5m2!1svi!2s",
    mo: "https://www.google.com/maps/search/?api=1&query=S%E1%BB%9F%20Y%20t%E1%BA%BF%20V%C4%A9nh%20Long&query_place_id=ChIJJ8qPL9OCCjERr6-9-EGuGyU",
  },
  {
    khoa: "tru-so-2",
    ngan: "Trụ sở 2",
    ten: "Sở Y tế tỉnh Vĩnh Long (Trụ sở 2)",
    nhung: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1962.6!2d105.9770299!3d10.2534967!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x310a9d001e3a62fb%3A0xb19d3ed94c28cae6!2zU-G7niBZIFThur4gVsSoTkggTE9ORw!5e0!3m2!1svi!2s!4v1766000000000!5m2!1svi!2s",
    mo: "https://maps.app.goo.gl/mULsWRpxCth2sJQa6",
  },
  {
    khoa: "bv-da-khoa",
    ngan: "BV Đa khoa tỉnh",
    ten: "Bệnh viện Đa khoa tỉnh Vĩnh Long",
    nhung: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1962.6!2d105.9884685!3d10.2323013!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x310a9d4397e2ea75%3A0xe7005aadd2b9ad4d!2zQuG7h25oIHZp4buHbiDEkGEga2hvYSBWxKluaCBMb25n!5e0!3m2!1svi!2s!4v1766000000000!5m2!1svi!2s",
    mo: "https://maps.app.goo.gl/ZKLBSSt4m2EmURbZA",
  },
  {
    khoa: "tt-hoi-nghi",
    ngan: "TT Hội nghị tỉnh",
    ten: "Trung tâm Hội nghị tỉnh Vĩnh Long",
    nhung: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1962.6!2d105.9501371!3d10.2524985!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x310a83f88f7f5da7%3A0x12e4de182ab790a9!2zVHJ1bmcgdMOibSBI4buZaSBuZ2jhu4sgdOG7iW5oIFbEqW5oIExvbmc!5e0!3m2!1svi!2s!4v1766000000000!5m2!1svi!2s",
    mo: "https://maps.app.goo.gl/PDtfvFgH63M7RPW29",
  },
  {
    khoa: "ks-sai-gon",
    ngan: "KS Sài Gòn – Vĩnh Long",
    ten: "Khách sạn Sài Gòn – Vĩnh Long",
    nhung: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1962.6!2d105.9688998!3d10.2560957!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x310a82d35b6575a1%3A0xdeeb6326f3e9858e!2zS2jDoWNoIHPhuqFuIFPDoGkgR8OybiAtIFbEqW5oIExvbmc!5e0!3m2!1svi!2s!4v1766000000000!5m2!1svi!2s",
    mo: "https://maps.app.goo.gl/82h9DAg2NEpG8q2L7",
  },
];

/** Địa điểm gợi ý ứng với link bản đồ đã lưu (null = địa điểm khác) */
export function diaDiemGoiY(url: string | null | undefined): DiaDiemGoiY | null {
  return url ? DIA_DIEM_GOI_Y.find((d) => d.nhung === url) ?? null : null;
}

type KetQuaBanDo = { ok: true; url: string | null } | { ok: false; loi: string };

/** Chuẩn hoá ô "Bản đồ" người dùng dán vào. Trống → null. */
export function docBanDo(vao: unknown): KetQuaBanDo {
  if (vao === null || vao === undefined) return { ok: true, url: null };
  if (typeof vao !== "string") return { ok: false, loi: "Bản đồ không hợp lệ." };
  let s = vao.trim();
  if (!s) return { ok: true, url: null };

  // Dán nguyên mã <iframe …> → lấy phần src
  if (/<\s*iframe/i.test(s)) {
    const m = s.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!m) return { ok: false, loi: "Không thấy địa chỉ bản đồ trong mã nhúng. Dán lại nguyên mã \"Nhúng bản đồ\" của Google Maps." };
    s = m[1].replace(/&amp;/g, "&").trim();
  }
  if (s.startsWith("//")) s = `https:${s}`;
  if (s.length > GIOI_HAN_BAN_DO) return { ok: false, loi: `Link bản đồ dài quá ${GIOI_HAN_BAN_DO} ký tự.` };

  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return { ok: false, loi: "Bản đồ: dán link Google Maps (https://…) hoặc mã \"Nhúng bản đồ\"." };
  }
  if (u.protocol === "http:") u.protocol = "https:";
  if (u.protocol !== "https:" || u.username || u.password) return { ok: false, loi: "Bản đồ: link không hợp lệ." };

  const host = u.hostname.toLowerCase();
  const laGoogle = /^(www\.|maps\.)?google\.(com|com\.vn)$/.test(host);
  const laNgan = host === "maps.app.goo.gl" || (host === "goo.gl" && u.pathname.startsWith("/maps"));

  if (laGoogle) {
    if (!u.pathname.startsWith("/maps") && !host.startsWith("maps.")) return { ok: false, loi: "Bản đồ: chỉ nhận link Google Maps." };
    if (u.pathname.startsWith("/maps/embed")) {
      if (u.pathname.startsWith("/maps/embed/v1")) {
        return { ok: false, loi: "Bản đồ: link này cần khoá API riêng. Dùng Google Maps → Chia sẻ → Nhúng bản đồ → Sao chép HTML." };
      }
      // Giữ nguyên chuỗi pb (không giải mã / mã hoá lại để không làm hỏng tên địa điểm có dấu)
      const pb = u.search.slice(1).split("&").find((p) => p.startsWith("pb="));
      if (!pb || !/^pb=[A-Za-z0-9!._:%*~+\-_]+$/.test(pb)) return { ok: false, loi: "Bản đồ: mã nhúng không đúng dạng. Sao chép lại từ Google Maps." };
      const url = GOC_NHUNG + pb;
      if (url.length > GIOI_HAN_BAN_DO) return { ok: false, loi: `Link bản đồ dài quá ${GIOI_HAN_BAN_DO} ký tự.` };
      return { ok: true, url };
    }
    u.hash = "";
    return { ok: true, url: u.toString() };
  }
  if (laNgan) {
    u.hash = "";
    return { ok: true, url: u.toString() };
  }
  return { ok: false, loi: "Bản đồ: chỉ nhận link Google Maps (google.com/maps… hoặc maps.app.goo.gl/…)." };
}

/** Link khung nhúng (chỉ dạng "Nhúng bản đồ"); null = không nhúng được */
export function nhungBanDo(url: string | null | undefined): string | null {
  if (!url || !url.startsWith(`${GOC_NHUNG}pb=`)) return null;
  return url;
}

function soHopLe(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
}

/** Toạ độ của điểm trên bản đồ (nếu đọc được từ link) */
export function toaDoBanDo(url: string | null | undefined): { lat: number; lng: number } | null {
  if (!url) return null;
  const so = "(-?\\d{1,3}(?:\\.\\d+)?)";
  let m: RegExpMatchArray | null;
  if (nhungBanDo(url)) {
    m = url.match(new RegExp(`!2d${so}!3d${so}`)); // !2d<kinh độ>!3d<vĩ độ>
    if (m && soHopLe(Number(m[2]), Number(m[1]))) return { lat: Number(m[2]), lng: Number(m[1]) };
    return null;
  }
  m = url.match(new RegExp(`!3d${so}!4d${so}`)); // link địa điểm: !3d<vĩ độ>!4d<kinh độ> (điểm ghim chính xác)
  if (m && soHopLe(Number(m[1]), Number(m[2]))) return { lat: Number(m[1]), lng: Number(m[2]) };
  m = url.match(new RegExp(`/@${so},${so}`)); // tâm khung nhìn
  if (m && soHopLe(Number(m[1]), Number(m[2]))) return { lat: Number(m[1]), lng: Number(m[2]) };
  try {
    const u = new URL(url);
    for (const k of ["q", "query", "ll", "destination"]) {
      const v = u.searchParams.get(k);
      const t = v?.match(new RegExp(`^${so},\\s*${so}$`));
      if (t && soHopLe(Number(t[1]), Number(t[2]))) return { lat: Number(t[1]), lng: Number(t[2]) };
    }
  } catch {
    /* bỏ qua */
  }
  return null;
}

/** Nút "Chỉ đường" (điện thoại mở thẳng app Google Maps) */
export function linkChiDuong(url: string | null | undefined): string | null {
  if (!url) return null;
  const td = toaDoBanDo(url);
  if (td) return `https://www.google.com/maps/dir/?api=1&destination=${td.lat},${td.lng}`;
  return nhungBanDo(url) ? null : url; // link thường: mở Google Maps, bấm "Đường đi" trong đó
}

/** Nút "Mở Google Maps" */
export function linkMoBanDo(url: string | null | undefined): string | null {
  if (!url) return null;
  const goiY = diaDiemGoiY(url);
  if (goiY) return goiY.mo;
  if (!nhungBanDo(url)) return url;
  const td = toaDoBanDo(url);
  return td ? `https://www.google.com/maps/search/?api=1&query=${td.lat},${td.lng}` : null;
}

/** Mô tả ngắn (dùng trong bảng so sánh bản sửa) */
export function moTaBanDo(url: string | null | undefined): string {
  if (!url) return "(không có)";
  const goiY = diaDiemGoiY(url);
  if (goiY) return `Bản đồ nhúng · ${goiY.ten}`;
  const td = toaDoBanDo(url);
  const viTri = td ? ` · ${td.lat.toFixed(5)}, ${td.lng.toFixed(5)}` : "";
  return (nhungBanDo(url) ? "Bản đồ nhúng" : "Link Google Maps") + viTri;
}
