export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <img
      src="/link-innova-logo.webp"
      alt="Link Innova — Sistema de Gestão"
      className={compact ? "size-9 shrink-0 rounded-md object-contain" : "h-auto w-full max-w-[420px] object-contain"}
    />
  );
}
