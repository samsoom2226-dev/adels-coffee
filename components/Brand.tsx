export function Brand({ size = "md", light = false }: { size?: "sm" | "md" | "lg"; light?: boolean }) {
  const title = size === "lg" ? "text-4xl" : size === "sm" ? "text-xl" : "text-2xl";
  return (
    <div className="flex items-center gap-3">
      <div
        className={`grid shrink-0 place-items-center rounded-2xl ${light ? "bg-white/90" : "bg-brand-100 ring-2 ring-brand-300"} ${
          size === "lg" ? "h-16 w-16 text-4xl" : "h-11 w-11 text-2xl"
        }`}
        aria-hidden
      >
        ☕
      </div>
      <div className="leading-tight">
        <div dir="ltr" className={`font-extrabold tracking-tight ${title} ${light ? "text-white" : "text-brand-900"}`}>
          Adel&apos;s coffee
        </div>
        <div className={`text-sm font-bold ${light ? "text-brand-100" : "text-brand-600"}`}>«مقهى عادل»</div>
      </div>
    </div>
  );
}
