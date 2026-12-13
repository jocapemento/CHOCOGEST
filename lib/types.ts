export type TipoItem =
  | 'MateriaPrima'
  | 'ProdutoAcabado'
  | 'Equipamento'
  | 'Energia'
  | 'Agua'
  | 'Embalagem'
  | 'Transporte'
  | 'Outros';

export interface EstoqueItem {
  id: number;
  nome: string;
  tipo: TipoItem;
  quantidade: number;
  unidade: string;
  valorUnit: number;
  data?: string;
}

/** Quantidade mínima de um item. O alerta abre quando o saldo fica neste valor ou abaixo. */
export interface AlertaEstoqueMinimo {
  id: number;
  nome: string;
  tipo: TipoItem;
  unidade: string;
  minimo: number;
}

export interface ItemMovimentacao {
  id: number;
  nome: string;
  tipo: TipoItem;
  quantidade: number;
  unidade: string;
  valorUnit: number;
}

/** Se a mercadoria já entrou no estoque. */
export type RecebimentoCompra = 'a_receber' | 'recebido';

export interface Compra {
  id: number;
  data: string;
  fornecedor: string;
  formaPagamento: string;
  cartao: string | null;
  parcelas: number;
  total: number;
  itens: ItemMovimentacao[];
  /**
   * A receber registra a compra sem lançar estoque.
   * Ausente em compras antigas: já tinham entrado no estoque (recebido).
   */
  recebimento?: RecebimentoCompra;
}

export type StatusVenda = 'em_processamento' | 'concluida';

/** Como o pedido chega ao cliente. */
export type EntregaVenda = 'retirada' | 'a_entregar' | 'entregue';

/** Se o valor da venda já entrou no caixa ou no banco. */
export type SituacaoPagoVenda = 'pago' | 'a_receber';

/** Desconto da venda: percentual sobre o subtotal ou valor em reais. */
export type TipoDescontoVenda = 'percentual' | 'valor';

export interface Venda {
  id: number;
  data: string;
  cliente: string;
  formaPagamento: string;
  status?: StatusVenda;
  /** Retirada, ainda por entregar ou já entregue. */
  entrega?: EntregaVenda;
  /** Pago lança recebimento; a receber fica em aberto. */
  pago?: SituacaoPagoVenda;
  /**
   * true quando os itens desta venda já saíram do estoque.
   * Ausente em vendas antigas: só as concluídas tinham baixado.
   */
  estoqueBaixado?: boolean;
  /** Total líquido (subtotal − desconto). */
  total: number;
  /** Ausente ou indefinido = sem desconto. */
  descontoTipo?: TipoDescontoVenda;
  /** Percentual (0–100) ou valor em R$, conforme `descontoTipo`. */
  desconto?: number;
  itens: ItemMovimentacao[];
}

/** Produto de saída de um lote de produção (pode haver vários no mesmo lote). */
export interface ProdutoGeradoProducao {
  nome: string;
  /**
   * Quantidade que entra no estoque.
   * Se o peso foi fracionado, é o número de unidades (ex.: 66.667 un).
   */
  quantidade: number;
  /** Unidade do estoque. Fracionado: "un". */
  unidade: string;
  /** Custo rateado por massa a partir do custo total (matéria-prima + gás + embalagem). */
  custoAlocado?: number;
  /** Massa total produzida, na mesma unidade da matéria-prima. Usada na perda e no rateio. */
  massa?: number;
  unidadeMassa?: string;
  /** Peso de cada unidade fracionada (ex.: 15). */
  pesoUnidade?: number;
  /** Unidade desse peso: "g" ou "kg". */
  unidadePeso?: string;
}

export interface Producao {
  id: number;
  data: string;
  lote: string;
  /**
   * Campos legados (espelham o 1º item de `produtos`) para backups e telas antigas.
   * Prefira sempre `produtos` para leitura/escrita.
   */
  produto: string;
  quantidade: number;
  unidade: string;
  /** Um ou mais produtos gerados no mesmo lote (ex.: Nibs + Chá de Cacau a partir de Amêndoa Torrada). */
  produtos: ProdutoGeradoProducao[];
  ingredientes: Array<{
    nome: string;
    quantidade: number;
    valorUnit: number;
    unidade?: string;
    /** MateriaPrima (compra), ProdutoAcabado (etapa anterior), Energia (gás) ou Embalagem. */
    tipo?: TipoItem;
  }>;
  custoEstimado: number;
  /** Perda calculada: entrada − soma das saídas (mesma unidade). */
  quantidadePerdida?: number;
  /** Perda percentual calculada a partir da entrada e da saída. */
  percentualPerda?: number;
}

export interface CartaoModel {
  id: number;
  nome: string;
  limite?: number;
}

export type OrigemQuitacaoCartao = 'caixa' | 'banco';

/** Pagamento (quitação) de um empréstimo gerado por compra no cartão. */
export interface QuitacaoCartao {
  id: number;
  data: string;
  cartao: string;
  compraId: number;
  valor: number;
  origem: OrigemQuitacaoCartao;
  banco?: string;
  descricao?: string;
  /**
   * Índice da parcela quitada (0 = a mais antiga).
   * Ausente: o valor abate as parcelas mais antigas ainda em aberto.
   */
  parcelaIndice?: number;
}

export interface BancoModel {
  id: number;
  nome: string;
  agencia?: string;
  conta?: string;
}

export interface PatrimonioItem {
  id: number;
  nome: string;
  categoria: string;
  dataAquisicao: string;
  valorAquisicao: number;
  valorAtual: number;
  depreciacaoAnual: number;
  observacoes?: string;
}

export interface MovimentoFinanceiro {
  id: number;
  data: string;
  descricao: string;
  tipo: 'entrada' | 'saida';
  valor: number;
  categoria: string;
  referencia?: string;
  banco?: string;
}

export interface PrecoGerado {
  id: number;
  data: string;
  produto: string;
  unidade: string;
  custoUnitario: number;
  margemLucro: number;
  precoSugerido: number;
}

export interface AppData {
  estoque: EstoqueItem[];
  alertasEstoque: AlertaEstoqueMinimo[];
  compras: Compra[];
  vendas: Venda[];
  producoes: Producao[];
  cartoes: CartaoModel[];
  bancos: BancoModel[];
  patrimonio: PatrimonioItem[];
  movimentosCaixa: MovimentoFinanceiro[];
  movimentosBanco: MovimentoFinanceiro[];
  precosGerados: PrecoGerado[];
  quitacoesCartao: QuitacaoCartao[];
}

export const TIPOS_ITEM: TipoItem[] = [
  'MateriaPrima',
  'ProdutoAcabado',
  'Equipamento',
  'Energia',
  'Agua',
  'Embalagem',
  'Transporte',
  'Outros',
];

export const TIPOS_ITEM_LABEL: Record<TipoItem, string> = {
  MateriaPrima: 'Matéria-prima',
  ProdutoAcabado: 'Produto acabado',
  Equipamento: 'Equipamento',
  Energia: 'Energia',
  Agua: 'Água',
  Embalagem: 'Embalagem',
  Transporte: 'Transporte',
  Outros: 'Outros',
};

export const STORAGE_KEYS = {
  estoque: 'chocogest_estoque',
  alertasEstoque: 'chocogest_alertas_estoque',
  compras: 'chocogest_compras',
  vendas: 'chocogest_vendas',
  producoes: 'chocogest_producoes',
  cartoes: 'chocogest_cartoes',
  bancos: 'chocogest_bancos',
  patrimonio: 'chocogest_patrimonio',
  caixa: 'chocogest_caixa',
  banco: 'chocogest_banco',
  precos: 'chocogest_precos',
  quitacoesCartao: 'chocogest_quitacoes_cartao',
} as const;

export const EMPTY_DATA: AppData = {
  estoque: [],
  alertasEstoque: [],
  compras: [],
  vendas: [],
  producoes: [],
  cartoes: [{ id: 1, nome: 'Cartão Principal', limite: 5000 }],
  bancos: [{ id: 1, nome: 'Banco Principal' }],
  patrimonio: [],
  movimentosCaixa: [],
  movimentosBanco: [],
  precosGerados: [],
  quitacoesCartao: [],
};