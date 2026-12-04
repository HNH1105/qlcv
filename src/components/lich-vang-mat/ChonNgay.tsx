"use client";

// Ô chọn ngày có lịch bấm chọn (flatpickr — cùng thư viện với ô "Hạn xử lý" của Nhiệm vụ).
// Không dùng <input type="date"> thô vì globals.css của dự án đang ẨN biểu tượng lịch của ô ngày
// trình duyệt → người dùng bấm vào không thấy lịch hiện ra.
// Hiển thị dd/mm/yyyy, giá trị trả ra vẫn là "yyyy-mm-dd". Lịch tiếng Việt, tuần bắt đầu Thứ 2.

import { useEffect, useRef } from "react";
import flatpickr from "flatpickr";
import { Vietnamese } from "flatpickr/dist/l10n/vn";
import "flatpickr/dist/flatpickr.css";
import "./ChonNgay.css";

// Lịch có cột số tuần: globals.css đẩy hàng "T2 … CN" xuống (mt-6 mb-4) nhưng không đẩy cột số tuần
// → số tuần nằm lệch lên 1 hàng so với các ngày (tuần 49 nằm ngang hàng tên thứ, hàng cuối không có
// số). Đo rồi canh lại mỗi lần mở lịch: chữ "Tuần" ngang hàng tên thứ, số tuần ngang hàng ngày.
function canhCotSoTuan(fp: flatpickr.Instance) {
  const nhan = fp.weekWrapper?.querySelector<HTMLElement>(".flatpickr-weekday");
  const so = fp.weekNumbers;
  const thu = fp.weekdayContainer;
  const ngay = fp.daysContainer;
  if (!nhan || !so || !thu || !ngay) return;
  nhan.style.marginTop = "0px";
  so.style.marginTop = "0px";
  const t = thu.getBoundingClientRect();
  const n = nhan.getBoundingClientRect();
  nhan.style.marginTop = `${Math.round(t.top + t.height / 2 - (n.top + n.height / 2))}px`;
  so.style.marginTop = `${Math.round(ngay.getBoundingClientRect().top - so.getBoundingClientRect().top)}px`;
}

export default function ChonNgay({
  value,
  onChange,
  minDate,
  placeholder = "Chọn ngày",
  className = "",
  hienSoTuan = false,
}: {
  value: string; // "" hoặc "yyyy-mm-dd"
  onChange: (value: string) => void;
  minDate?: string; // "yyyy-mm-dd" — các ngày trước đó bị mờ, không chọn được
  placeholder?: string;
  className?: string;
  hienSoTuan?: boolean; // hiện cột số tuần (ISO) bên trái lịch
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const fpRef = useRef<flatpickr.Instance | null>(null);
  // Giữ onChange mới nhất trong ref để không phải huỷ/tạo lại lịch mỗi lần component cha vẽ lại
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (!inputRef.current) return;
    fpRef.current = flatpickr(inputRef.current, {
      dateFormat: "Y-m-d",
      altInput: true,
      altFormat: "d/m/Y",
      allowInput: false,
      locale: { ...Vietnamese, firstDayOfWeek: 1, weekAbbreviation: "Tuần" },
      weekNumbers: hienSoTuan,
      defaultDate: value || undefined,
      minDate: minDate || undefined,
      // Class riêng cho lịch có cột số tuần — ChonNgay.css thu nhỏ lịch này cho vừa màn hình điện thoại
      onReady: (_d, _s, inst) => {
        if (hienSoTuan) inst.calendarContainer.classList.add("lich-co-so-tuan");
      },
      onOpen: (_d, _s, inst) => {
        if (hienSoTuan) canhCotSoTuan(inst);
      },
      // globals.css tô mọi ngày cùng màu đậm (!important) nên ngày không chọn được trông như thường —
      // tô mờ riêng các ngày đó (style inline !important thắng được CSS chung, không sửa CSS chung).
      onDayCreate: (_d, _s, _fp, ngay: HTMLElement) => {
        if (ngay.classList.contains("flatpickr-disabled")) {
          ngay.style.setProperty("color", "#D0D5DD", "important");
          ngay.style.setProperty("cursor", "not-allowed", "important");
        }
      },
      onChange: (_dates, dateStr) => {
        if (!dateStr) return;
        onChangeRef.current(dateStr);
      },
    });
    return () => {
      fpRef.current?.destroy();
      fpRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // value đổi từ BÊN NGOÀI (VD: đổi kiểu Nửa ngày → Nhiều ngày, hoặc ô "Xem ngày" trống lại khi
  // chuyển tuần bằng nút khác) thì cập nhật lại lịch
  useEffect(() => {
    const fp = fpRef.current;
    if (!fp) return;
    if (fp.input.value === value) return;
    if (value) fp.setDate(value, false);
    else fp.clear(false);
  }, [value]);

  useEffect(() => {
    fpRef.current?.set("minDate", minDate || "");
  }, [minDate]);

  // type="hidden": ô gốc chỉ giữ giá trị yyyy-mm-dd, ô người dùng thấy là ô dd/mm/yyyy do flatpickr tạo.
  // Phải khai báo ở đây vì React 19 xoá thuộc tính type (mà flatpickr đã đặt "hidden") mỗi lần vẽ lại
  // nếu không truyền type → ô gốc hiện ra thành 2 ô ngày.
  return <input ref={inputRef} type="hidden" placeholder={placeholder} className={className} />;
}
