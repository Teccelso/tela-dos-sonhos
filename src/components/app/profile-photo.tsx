import { useEffect, useRef, useState } from "react";
import { Camera, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fetchProfileAvatar, uploadProfilePhoto, removeProfilePhoto } from "@/lib/supabase";

export function ProfilePhoto({ userId, name }: { userId: string; name: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const initials = name.trim().split(/\\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "U";

  useEffect(() => {
    let active = true;
    void fetchProfileAvatar(userId).then((value) => { if (active) setUrl(value); }).catch(() => {});
    return () => { active = false; };
  }, [userId]);

  const choosePhoto = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const nextUrl = await uploadProfilePhoto(file);
      setUrl(nextUrl);
      toast.success("Foto de perfil atualizada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar a foto.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const deletePhoto = async () => {
    setBusy(true);
    try {
      await removeProfilePhoto();
      setUrl(null);
      toast.success("Foto de perfil removida.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível remover a foto.");
    } finally { setBusy(false); }
  };

  return <div className="relative flex shrink-0 items-center">
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => void choosePhoto(event.target.files?.[0])} />
    <Button type="button" variant="ghost" size="icon" disabled={busy} onClick={() => input.current?.click()} title="Alterar foto de perfil" aria-label="Alterar foto de perfil" className="relative size-10 overflow-hidden rounded-full border bg-muted p-0">
      {url ? <img src={url} alt={`Foto de perfil de ${name}`} className="size-full object-cover" /> : <span className="text-xs font-semibold">{initials || <UserRound className="size-4" />}</span>}
      <span className="absolute bottom-0 right-0 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground"><Camera className="size-2.5" /></span>
    </Button>
    {url && <Button type="button" variant="destructive" size="icon" disabled={busy} onClick={() => void deletePhoto()} title="Remover foto" aria-label="Remover foto" className="absolute -right-2 -top-1 size-5 rounded-full"><Trash2 className="size-3" /></Button>}
  </div>;
}
