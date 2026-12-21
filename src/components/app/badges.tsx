import { cn } from "@/lib/utils";
import { PAYMENT_LABEL, PRIORITY_LABEL, STATUS_LABEL, type PaymentStatus, type Priority, type Status } from "@/lib/types";

const pill = "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap";

const statusCls: Record<Status, string> = {
  aberto: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  agendamento: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  deslocamento: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  atendimento: "bg-blue-600 text-white",
  ausente: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  aguardando_cliente: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  aguardando_peca: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300",
  aprovacao: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300",
  resolvido: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  fechado: "bg-slate-700 text-white dark:bg-slate-500 dark:text-white",
  cancelado: "bg-red-600/15 text-red-700 dark:text-red-300",
  finalizado: "bg-green-600/15 text-green-700 dark:text-green-300",
};
const prioCls: Record<Priority, string> = {
  baixa: "bg-success/15 text-success",
  media: "bg-warning/15 text-warning",
  alta: "bg-destructive/15 text-destructive",
  critica: "bg-destructive text-destructive-foreground",
};
const payCls: Record<PaymentStatus, string> = {
  pendente: "bg-warning/15 text-warning",
  faturado: "bg-info/15 text-info",
  pago: "bg-success/15 text-success",
  cancelado: "bg-destructive/15 text-destructive",
};

export const StatusBadge = ({ s }: { s: Status }) => <span className={cn(pill, statusCls[s])}>{STATUS_LABEL[s]}</span>;
export const PriorityBadge = ({ p }: { p: Priority }) => <span className={cn(pill, prioCls[p])}>{PRIORITY_LABEL[p]}</span>;
export const PaymentBadge = ({ p }: { p: PaymentStatus }) => <span className={cn(pill, payCls[p])}>{PAYMENT_LABEL[p]}</span>;
