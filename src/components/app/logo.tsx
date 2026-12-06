import { getBrand } from "@/lib/brand";

export function Logo({ compact = false, large = false }: { compact?: boolean; large?: boolean }) {
  const brand = getBrand();
  if (compact) {
    return (
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white p-1">
        <img src={brand.iconUrl} alt={brand.name} className="h-full w-full object-contain" />
      </span>
    );
  }

  return (
    <img
      src={brand.logoUrl}
      alt={brand.name}
      className={large
        ? "block h-auto w-full max-w-[560px] object-contain"
        : "block h-12 w-auto max-w-[220px] object-contain"}
    />
  );
}
