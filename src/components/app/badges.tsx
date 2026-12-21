import { cn } from "@/lib/utils";
import { PAYMENT_LABEL, PRIORITY_LABEL, STATUS_LABEL, type PaymentStatus, type Priority, type Status } from "@/lib/types";

const pill = "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap";

const statusCls: Record<Status, string> = {
  aberto: "bg-info/15 text-info",
  agendamento: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  deslocamento: "bg-warning/15 text-warning",
  atendimento: "bg-primary text-primary-foreground",
  aprovacao: "bg-chart-5/20 text-chart-5",
  finalizado: "bg-success/15 text-success",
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
  sem_cobranca: "bg-muted text-muted-foreground",
};

export const StatusBadge = ({ s }: { s: Status }) => <span className={cn(pill, statusCls[s])}>{STATUS_LABEL[s]}</span>;
export const PriorityBadge = ({ p }: { p: Priority }) => <span className={cn(pill, prioCls[p])}>{PRIORITY_LABEL[p]}</span>;
export const PaymentBadge = ({ p }: { p: PaymentStatus }) => <span className={cn(pill, payCls[p])}>{PAYMENT_LABEL[p]}</span>;
