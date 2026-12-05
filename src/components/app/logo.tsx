export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <img
      src={compact ? "/favicon.svg" : "/link-innova-logo.svg"}
      alt="Link Innova — Sistema de Gestão"
      className={compact ? "size-9 shrink-0 object-contain" : "h-auto w-full max-w-[360px] object-contain"}
    />
  );
}
