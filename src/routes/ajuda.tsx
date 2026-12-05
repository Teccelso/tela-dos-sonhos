import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Headset, Mail, Phone, MessageCircle, Save, RefreshCw, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db, getSession, isMaster } from "@/lib/supabase";
import { useStore } from "@/lib/store";
import { AdminShell } from "@/components/app/admin-shell";
import { TechnicianShell } from "@/components/app/technician-shell";

export const Route = createFileRoute("/ajuda")({ component: HelpPage });
type Contacts = { id: boolean; phone: string; email: string; whatsapp: string };
const empty: Contacts = { id: true, phone: "", email: "", whatsapp: "" };
function HelpPage() {
  const session = useStore((s) => s.session);
  const [contacts, setContacts] = useState<Contacts>(empty);
  const [canEdit, setCanEdit] = useState(false);
  const [exists, setExists] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    try {
      const auth = await getSession();
      setCanEdit(Boolean(auth && await isMaster(auth)));
      const rows = await db<Contacts[]>("support_contacts", "?select=id,phone,email,whatsapp&limit=1");
      if (rows?.[0]) { setContacts(rows[0]); setExists(true); } else { setContacts(empty); setExists(false); }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível carregar os contatos."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const save = async () => {
    try {
      const auth = await getSession();
      if (!auth || !await isMaster(auth)) throw new Error("Somente o administrador pode alterar os contatos.");
      const payload = { phone: contacts.phone.trim(), email: contacts.email.trim(), whatsapp: contacts.whatsapp.trim(), updated_at: new Date().toISOString(), updated_by: auth.user.id };
      if (exists) await db("support_contacts", "?id=eq.true", { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(payload) });
      else await db("support_contacts", "", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ id: true, ...payload }) });
      setExists(true); toast.success("Contatos de suporte atualizados."); await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
  };
  const phone = contacts.phone.replace(/\D/g, "");
  const whatsapp = contacts.whatsapp.replace(/\D/g, "");
  if (!session) return <div className="p-8 text-center">Faça login para acessar a ajuda.</div>;
  const content = <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-muted-foreground">Central de atendimento</p><h1 className="text-2xl font-bold">Ajuda e suporte</h1><p className="text-sm text-muted-foreground">Os contatos configurados aqui ficam disponíveis para administradores e técnicos.</p></div><Button variant="outline" onClick={() => { window.location.href = session?.role === "tecnico" ? "/tecnico" : "/"; }}><ArrowLeft className="mr-2 size-4"/>Voltar à tela inicial</Button></div>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Headset className="size-5"/>Fale com o suporte</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-3">
      <a className="flex items-center gap-3 rounded-xl border p-4 hover:bg-muted/50" href={phone ? "tel:" + phone : undefined}><Phone className="size-5 text-primary"/><span><span className="block text-xs text-muted-foreground">Telefone</span><strong>{contacts.phone || "Não configurado"}</strong></span></a>
      <a className="flex items-center gap-3 rounded-xl border p-4 hover:bg-muted/50" href={contacts.email ? "mailto:" + contacts.email : undefined}><Mail className="size-5 text-primary"/><span><span className="block text-xs text-muted-foreground">E-mail</span><strong className="break-all">{contacts.email || "Não configurado"}</strong></span></a>
      <a className="flex items-center gap-3 rounded-xl border p-4 hover:bg-muted/50" href={whatsapp ? "https://wa.me/" + whatsapp : undefined} target="_blank" rel="noreferrer"><MessageCircle className="size-5 text-primary"/><span><span className="block text-xs text-muted-foreground">WhatsApp</span><strong>{contacts.whatsapp || "Não configurado"}</strong></span></a>
    </CardContent></Card>
    {canEdit && <Card><CardHeader><CardTitle>Configurar contatos (administrador)</CardTitle></CardHeader><CardContent className="space-y-3"><div className="grid gap-3 sm:grid-cols-3"><div className="space-y-1.5"><Label>Telefone</Label><Input value={contacts.phone} onChange={(e) => setContacts((p) => ({ ...p, phone: e.target.value }))} placeholder="(11) 0000-0000"/></div><div className="space-y-1.5"><Label>E-mail</Label><Input type="email" value={contacts.email} onChange={(e) => setContacts((p) => ({ ...p, email: e.target.value }))} placeholder="suporte@empresa.com"/></div><div className="space-y-1.5"><Label>WhatsApp</Label><Input value={contacts.whatsapp} onChange={(e) => setContacts((p) => ({ ...p, whatsapp: e.target.value }))} placeholder="5511999999999"/></div></div><Button onClick={() => void save()}><Save className="mr-2 size-4"/>Salvar contatos</Button></CardContent></Card>}
    {!canEdit && <p className="text-xs text-muted-foreground">Os contatos são gerenciados pelo administrador.</p>}
    <div className="flex justify-end"><Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 size-4"/>Atualizar contatos</Button></div>
  </main>;
  return session?.role === "adm" ? <AdminShell title="Ajuda e suporte">{content}</AdminShell> : <TechnicianShell title="Ajuda e suporte">{content}</TechnicianShell>;
}
