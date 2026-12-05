import { Wrench } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Wrench className="size-4" />
      </div>
      {!compact && (
        <span className="text-base font-bold tracking-tight">Link Innova</span>
      )}
    </div>
  );
}
