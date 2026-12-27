"use client";

import { DAY_SHORT_AR } from "@/lib/time";

export function DayPicker({ value, onChange }: { value: number[]; onChange: (d: number[]) => void }) {
  const toggle = (d: number) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort());
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5">
        {DAY_SHORT_AR.map((name, d) => {
          const on = value.includes(d);
          return (
            <button
              key={d}
              type="button"
              onClick={() => toggle(d)}
              aria-pressed={on}
              className={`min-h-12 rounded-xl text-sm font-bold ring-2 ${
                on ? "bg-brand-800 text-white ring-brand-800" : "bg-white text-stone-700 ring-brand-200"
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2 text-sm">
        <button type="button" className="font-bold text-brand-700 underline" onClick={() => onChange([0, 1, 2, 3, 4])}>
          الأحد–الخميس
        </button>
        <button type="button" className="font-bold text-brand-700 underline" onClick={() => onChange([0, 1, 2, 3, 4, 5, 6])}>
          كل الأيام
        </button>
      </div>
    </div>
  );
}
