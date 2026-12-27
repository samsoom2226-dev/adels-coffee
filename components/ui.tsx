import { STATUS_LABEL, STATUS_STYLE, TYPE_ICON, TYPE_LABEL } from "@/lib/labels";
import type { OrderStatus, OrderType } from "@/lib/types";

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold ring-1 ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function TypeBadge({ type }: { type: OrderType }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-3 py-1 text-sm font-bold text-brand-900">
      <span aria-hidden>{TYPE_ICON[type]}</span>
      {TYPE_LABEL[type]}
    </span>
  );
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div>
      <div
        className="h-3 w-full overflow-hidden rounded-full bg-brand-100"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemax={max}
        aria-label={label}
      >
        <div className="h-full rounded-full bg-accent-400 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 100,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label?: string;
}) {
  return (
    <div className="inline-flex items-center rounded-2xl bg-brand-100 p-1" aria-label={label}>
      <button
        type="button"
        className="grid h-11 w-11 place-items-center rounded-xl bg-white text-2xl font-bold text-brand-900 shadow-sm disabled:opacity-40"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="زيادة"
      >
        +
      </button>
      <span className="min-w-10 text-center text-xl font-extrabold tabular-nums">{value}</span>
      <button
        type="button"
        className="grid h-11 w-11 place-items-center rounded-xl bg-white text-2xl font-bold text-brand-900 shadow-sm disabled:opacity-40"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label="إنقاص"
      >
        −
      </button>
    </div>
  );
}

export function Alert({ kind = "info", children }: { kind?: "info" | "error" | "success" | "warn"; children: React.ReactNode }) {
  const style = {
    info: "bg-sky-50 text-sky-900 ring-sky-200",
    error: "bg-red-50 text-red-900 ring-red-200",
    success: "bg-emerald-50 text-emerald-900 ring-emerald-200",
    warn: "bg-amber-50 text-amber-900 ring-amber-200",
  }[kind];
  return <div className={`rounded-2xl px-4 py-3 text-base font-medium ring-1 ${style}`}>{children}</div>;
}

export function Spinner({ label = "جاري التحميل…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10 text-brand-700">
      <span className="h-6 w-6 animate-spin rounded-full border-4 border-brand-200 border-t-brand-700" />
      <span className="font-bold">{label}</span>
    </div>
  );
}
