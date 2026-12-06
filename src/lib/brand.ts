/**
 * Marca exibida no sistema (nome, logo e nome do sistema nos documentos).
 *
 * Hoje só existe a marca padrão (Link Innova), então a tela e os documentos
 * continuam exatamente como antes. Quando a camada de licença existir,
 * `setBrand()` recebe os dados do cliente (tabela `tenants`) logo depois do login.
 */
export interface Brand {
  /** Nome da empresa em títulos, relatórios e documentos. */
  name: string;
  /** Nome do sistema nos rodapés dos documentos. */
  systemName: string;
  /** Logo completo (cabeçalho e impressão). Caminho do app ou URL completa. */
  logoUrl: string;
  /** Ícone quadrado do menu lateral compacto. */
  iconUrl: string;
}

export const defaultBrand: Brand = {
  name: "Link Innova",
  systemName: "TecOS",
  logoUrl: "/link-innova-logo.svg",
  iconUrl: "/favicon.svg",
};

let current: Brand = defaultBrand;

export const getBrand = (): Brand => current;

/** Aplica a marca do cliente; campos ausentes usam o padrão. Sem argumento, volta ao padrão. */
export function setBrand(partial?: Partial<Brand> | null) {
  current = { ...defaultBrand, ...(partial ?? {}) };
}

/** Nome da marca em maiúsculas (ex.: beneficiário padrão do Pix). */
export const brandUpperName = () => getBrand().name.toUpperCase();

/** Escapa texto para uso dentro de HTML montado como string (janelas de impressão). */
export const htmlEscape = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
