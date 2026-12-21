export type Status = "aberto" | "agendamento" | "deslocamento" | "atendimento" | "ausente" | "aguardando_cliente" | "aguardando_peca" | "aprovacao" | "resolvido" | "fechado" | "cancelado" | "finalizado";
export type Priority = "baixa" | "media" | "alta" | "critica";
export type BillingMode = "diaria" | "hora";
export type PaymentStatus = "pendente" | "faturado" | "pago" | "cancelado";

export interface Material { id: string; name: string; qty: number; unit: number; additionalHourRate?: number; includedHours?: number }
export interface MaterialCatalogItem { id: string; name: string; code?: string; unit: number; marginPct?: number; stock: number }
export interface Expense { id: string; desc: string; value: number }
export interface Technician { id: string; name: string; phone: string; email?: string; avatarUrl?: string }
export interface Company { id: string; name: string; document: string; contact: string; phone: string; email: string; address: string; city: string; notes: string; parentId?: string; active: boolean; createdAt: string }
export interface CustomPrice { id: string; name: string; description?: string; value: number; unit?: string; chargeType?: "fixed" | "hourly"; additionalHourRate?: number; includedHours?: number }
export interface PriceTable { id: string; name: string; items: CustomPrice[] }

export interface PaymentSettings {
  pix_key: string;
  pix_key_type: "cpf" | "cnpj" | "email" | "telefone" | "aleatoria";
  beneficiary_name: string;
  beneficiary_city: string;
  bank_name: string;
  bank_branch: string;
  bank_account: string;
  bank_account_type: "corrente" | "poupanca" | "pagamento";
  document_number: string;
}

export interface Ticket {
  id: string; serverId?: string; client: string; companyId?: string; companyName?: string; subCompanyId?: string; subCompanyName?: string; contact: string; phone: string; address: string;
  lat?: number; lng?: number; description: string; technicianId: string;
  priority: Priority; status: Status; billingMode: BillingMode; noCharge?: boolean; days: number;
  hours: number; hoursAuto: boolean; scheduledAt: string; createdAt: string;
  startTravelAt?: string; arrivedAt?: string; finishedAt?: string;
  materials: Material[]; priceItems?: Material[]; priceTableName?: string; tolls: Expense[]; parkings: Expense[]; paymentStatus: PaymentStatus;
  paymentDueDate?: string | undefined;
  signedBy?: string; signerDocument?: string; closureNotes?: string; signatureDataUrl?: string;
  technicianSignedBy?: string; technicianSignatureDataUrl?: string;
}

export interface Pricing {
  dailyRate: number; hourRate: number; minHours: number; overtimeAfter: number; overtimePct: number;
  priceTables?: PriceTable[];
  /** Compatibilidade com dados antigos; os itens são migrados para uma tabela ao abrir a tela. */
  customItems?: CustomPrice[];
}

export const STATUS_LABEL: Record<Status, string> = {
  aberto: "Aberto", agendamento: "Agendamento", deslocamento: "Em Deslocamento", atendimento: "Em Atendimento", ausente: "Ausente", aguardando_cliente: "Pendente Cliente", aguardando_peca: "Aguardando Peças", aprovacao: "Aguardando Aprovação", resolvido: "Resolvido", fechado: "Fechado", cancelado: "Cancelar Chamado", finalizado: "Finalizado",
};
export const PRIORITY_LABEL: Record<Priority, string> = { baixa: "Baixa", media: "Média", alta: "Alta", critica: "Crítica" };
export const PRIORITY_ORDER: Record<Priority, number> = { critica: 0, alta: 1, media: 2, baixa: 3 };
export const PAYMENT_LABEL: Record<PaymentStatus, string> = { pendente: "Pendente", faturado: "Faturado", pago: "Pago", cancelado: "Cancelado" };
