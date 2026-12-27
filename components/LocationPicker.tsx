"use client";

import { useState } from "react";

/** Optional map pin: uses the phone's GPS (no map SDK / API key needed). */
export function LocationPicker({
  value,
  onChange,
}: {
  value: { lat: number; lng: number } | null;
  onChange: (v: { lat: number; lng: number } | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function locate() {
    if (!navigator.geolocation) return setErr("المتصفح لا يدعم تحديد الموقع");
    setBusy(true);
    setErr(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) });
        setBusy(false);
      },
      () => {
        setErr("تعذر تحديد الموقع — تأكد من السماح بالوصول للموقع");
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="rounded-2xl border-2 border-dashed border-brand-200 p-3">
      <div className="mb-2 font-bold text-brand-900">📍 دبوس على الخريطة (اختياري)</div>
      {value ? (
        <div className="flex flex-wrap items-center gap-2">
          <a
            className="font-bold text-brand-800 underline"
            href={`https://maps.google.com/?q=${value.lat},${value.lng}`}
            target="_blank"
            rel="noreferrer"
            dir="ltr"
          >
            {value.lat}, {value.lng}
          </a>
          <button type="button" className="btn-ghost min-h-10 px-3 text-sm" onClick={locate}>تحديث</button>
          <button type="button" className="btn-ghost min-h-10 px-3 text-sm" onClick={() => onChange(null)}>إزالة</button>
        </div>
      ) : (
        <button type="button" className="btn-outline w-full" onClick={locate} disabled={busy}>
          {busy ? "جاري التحديد…" : "استخدم موقعي الحالي"}
        </button>
      )}
      {err && <p className="mt-2 text-sm font-medium text-red-700">{err}</p>}
    </div>
  );
}
