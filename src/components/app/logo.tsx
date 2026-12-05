export function Logo({ compact = false, large = false }: { compact?: boolean; large?: boolean }) {
  if (compact) {
    return (
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">
        <img
          src="/link-innova-logo.webp"
          alt="Link Innova"
          className="h-full w-full scale-[1.9] object-contain"
        />
      </span>
    );
  }

  return (
    <img
      src="/link-innova-logo.webp"
      alt="Link Innova — Sistema de Gestão"
      className={large
        ? "block h-auto w-full max-w-[560px] object-contain"
        : "block h-12 w-auto max-w-[220px] object-contain"}
    />
  );
}
