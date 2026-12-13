import { normalizeAlertasEstoque } from './alerta-estoque';
import { tipoEstoqueCadeia } from './cadeia-producao';
import { vincularCartaoNasCompras } from './cartoes';
import { corrigirNomeTrocadoDosLotes } from './corrigir-nome-producao';
import { corrigirCustosDevolvidosComoPreco } from './custo-reposicao';
import {
  alocarCustoEntreProdutos,
  baixarEstoqueFifo,
  calcularPerdaProducao,
  espelharCamposLegadoProducao,
  loteConsideraPerda,
  produtosDaProducao,
  resolverTipoIngredienteProducao,
} from './estoque';
import { EMPTY_DATA, STORAGE_KEYS } from './types';
import type {
  AppData,
  BancoModel,
  CartaoModel,
  Compra,
  EstoqueItem,
  MovimentoFinanceiro,
  PatrimonioItem,
  PrecoGerado,
  Producao,
  ProdutoGeradoProducao,
  QuitacaoCartao,
  Venda,
} from './types';
import { arredondarQuantidade, normalizeDateISO, todayISO } from './format';
import { normalizarRecebimentoCompra } from './compras';
import { normalizarEntregaVenda, normalizarPagoVenda, vendaBaixaEstoque } from './vendas';

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeEstoque(items: unknown[]): EstoqueItem[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<EstoqueItem>;
    const nome = item.nome ?? '';
    return {
      id: item.id ?? idx + 1,
      nome,
      tipo: tipoEstoqueCadeia(nome, item.tipo ?? 'MateriaPrima'),
      quantidade: arredondarQuantidade(asNumber(item.quantidade)),
      unidade: item.unidade ?? 'un',
      valorUnit: asNumber(item.valorUnit),
      data: item.data ? normalizeDateISO(item.data, todayISO()) : undefined,
    };
  });
}

function normalizePatrimonio(items: unknown[]): PatrimonioItem[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<PatrimonioItem> & { valor?: number };
    const valorAquisicao = asNumber(item.valorAquisicao ?? item.valor);
    return {
      id: item.id ?? idx + 1,
      nome: item.nome ?? 'Sem nome',
      categoria: item.categoria ?? 'Outros',
      dataAquisicao: normalizeDateISO(item.dataAquisicao, todayISO()),
      valorAquisicao,
      valorAtual: asNumber(item.valorAtual, valorAquisicao),
      depreciacaoAnual: asNumber(item.depreciacaoAnual),
      observacoes: item.observacoes,
    };
  });
}

function normalizeMovimentos(items: unknown[]): MovimentoFinanceiro[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<MovimentoFinanceiro>;
    return {
      id: item.id ?? idx + 1,
      data: normalizeDateISO(item.data, todayISO()),
      descricao: item.descricao ?? '',
      tipo: item.tipo === 'saida' ? 'saida' : 'entrada',
      valor: asNumber(item.valor),
      categoria: item.categoria ?? 'Outros',
      referencia: item.referencia,
      banco: item.banco,
    };
  });
}

function normalizeBancos(items: unknown[]): BancoModel[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<BancoModel>;
    return {
      id: item.id ?? idx + 1,
      nome: item.nome ?? 'Banco',
      agencia: item.agencia,
      conta: item.conta,
    };
  });
}

function normalizeCartoes(items: unknown[]): CartaoModel[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<CartaoModel>;
    return {
      id: item.id ?? idx + 1,
      nome: item.nome ?? 'Cartão',
      limite: item.limite !== undefined ? asNumber(item.limite) : undefined,
    };
  });
}

function normalizeCompras(items: unknown[]): Compra[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<Compra>;
    return {
      id: item.id ?? idx + 1,
      data: normalizeDateISO(item.data, todayISO()),
      fornecedor: item.fornecedor ?? '',
      formaPagamento: item.formaPagamento ?? 'Dinheiro',
      cartao: item.cartao ?? null,
      parcelas: asNumber(item.parcelas, 1),
      total: asNumber(item.total),
      recebimento: normalizarRecebimentoCompra(item.recebimento),
      itens: Array.isArray(item.itens) ? normalizeEstoque(item.itens) : [],
    };
  });
}

function normalizeVendas(items: unknown[]): Venda[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<Venda>;
    const descontoTipo =
      item.descontoTipo === 'percentual' || item.descontoTipo === 'valor'
        ? item.descontoTipo
        : undefined;
    const desconto = descontoTipo ? Math.max(0, asNumber(item.desconto)) : 0;
    const status = item.status === 'em_processamento' ? 'em_processamento' : 'concluida';
    const estoqueBaixado =
      item.estoqueBaixado === true || item.estoqueBaixado === false
        ? item.estoqueBaixado
        : status === 'concluida';
    return {
      id: item.id ?? idx + 1,
      data: normalizeDateISO(item.data, todayISO()),
      cliente: item.cliente ?? '',
      formaPagamento: item.formaPagamento ?? 'Dinheiro',
      status,
      entrega: normalizarEntregaVenda(item.entrega, status),
      pago: normalizarPagoVenda(item.pago, status),
      estoqueBaixado,
      total: asNumber(item.total),
      ...(descontoTipo && desconto > 0 ? { descontoTipo, desconto } : {}),
      itens: Array.isArray(item.itens) ? normalizeEstoque(item.itens) : [],
    };
  });
}

function normalizeProdutosGerados(
  item: Partial<Producao>,
  custoEstimado: number
): ProdutoGeradoProducao[] {
  const base = produtosDaProducao({
    produto: item.produto ?? '',
    quantidade: arredondarQuantidade(asNumber(item.quantidade, 0)),
    unidade: item.unidade ?? 'kg',
    produtos: Array.isArray(item.produtos)
      ? item.produtos.map((p) => ({
          nome: p.nome ?? '',
          quantidade: arredondarQuantidade(asNumber(p.quantidade)),
          unidade: p.unidade ?? item.unidade ?? 'kg',
          custoAlocado:
            p.custoAlocado !== undefined && p.custoAlocado !== null
              ? asNumber(p.custoAlocado)
              : undefined,
          massa: p.massa,
          unidadeMassa: p.unidadeMassa,
          pesoUnidade: p.pesoUnidade,
          unidadePeso: p.unidadePeso,
        }))
      : undefined,
  });

  if (base.length === 0) return [];
  return alocarCustoEntreProdutos(custoEstimado, base, {
    ingredientes: Array.isArray(item.ingredientes) ? item.ingredientes : [],
  });
}

function normalizeProducoes(items: unknown[]): Producao[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<Producao>;
    const custoEstimado = asNumber(item.custoEstimado);
    const produtos = normalizeProdutosGerados(item, custoEstimado);
    const legado = espelharCamposLegadoProducao(produtos);

    return {
      id: item.id ?? idx + 1,
      data: normalizeDateISO(item.data, todayISO()),
      lote: item.lote ?? '',
      produto: legado.produto || (item.produto ?? ''),
      quantidade: legado.produto
        ? legado.quantidade
        : arredondarQuantidade(asNumber(item.quantidade, 0)),
      unidade: legado.produto ? legado.unidade : (item.unidade ?? 'kg'),
      produtos,
      ingredientes: Array.isArray(item.ingredientes)
        ? item.ingredientes.map((ing) => ({
            nome: ing.nome ?? '',
            quantidade: arredondarQuantidade(asNumber(ing.quantidade)),
            valorUnit: asNumber(ing.valorUnit),
            unidade: ing.unidade,
            tipo: ing.tipo,
          }))
        : [],
      custoEstimado,
      quantidadePerdida:
        item.quantidadePerdida !== undefined && item.quantidadePerdida !== null
          ? asNumber(item.quantidadePerdida)
          : undefined,
      percentualPerda:
        item.percentualPerda !== undefined && item.percentualPerda !== null
          ? asNumber(item.percentualPerda)
          : undefined,
    };
  })
    .map((p) => {
      if (!loteConsideraPerda(produtosDaProducao(p))) {
        return { ...p, quantidadePerdida: undefined, percentualPerda: undefined };
      }
      const calculada = calcularPerdaProducao(p);
      if (!calculada) return p;
      return {
        ...p,
        quantidadePerdida: calculada.perdaQuantidade,
        percentualPerda: calculada.perdaPercentual,
      };
    })
    .map((p, _idx, arr) => ({
      ...p,
      ingredientes: p.ingredientes.map((ing) => ({
        ...ing,
        tipo: resolverTipoIngredienteProducao(ing, arr),
      })),
    }));
}

function normalizeQuitacoesCartao(items: unknown[]): QuitacaoCartao[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<QuitacaoCartao>;
    const origem = item.origem === 'caixa' ? 'caixa' : 'banco';
    return {
      id: item.id ?? idx + 1,
      data: normalizeDateISO(item.data, todayISO()),
      cartao: item.cartao ?? '',
      compraId: asNumber(item.compraId),
      valor: asNumber(item.valor),
      origem,
      banco: item.banco,
      descricao: item.descricao,
      parcelaIndice:
        typeof item.parcelaIndice === 'number' &&
        Number.isInteger(item.parcelaIndice) &&
        item.parcelaIndice >= 0
          ? item.parcelaIndice
          : undefined,
    };
  });
}

function normalizePrecosGerados(items: unknown[]): PrecoGerado[] {
  return items.map((raw, idx) => {
    const item = raw as Partial<PrecoGerado>;
    const custoUnitario = asNumber(item.custoUnitario);
    const margemLucro = asNumber(item.margemLucro);
    const precoInformado = asNumber(item.precoSugerido);
    return {
      id: item.id ?? idx + 1,
      data: normalizeDateISO(item.data, todayISO()),
      produto: item.produto ?? '',
      unidade: item.unidade ?? 'un',
      custoUnitario,
      margemLucro,
      precoSugerido:
        precoInformado > 0 ? precoInformado : custoUnitario * (1 + margemLucro / 100),
    };
  });
}

/**
 * Venda já marcada como Retirada ou Entregue, mas gravada antes da baixa na entrega.
 * Tira o produto do estoque uma vez e marca `estoqueBaixado` para não repetir.
 */
function baixarEstoqueDeVendasEntregues(data: AppData): AppData {
  let estoque = data.estoque;
  let mudou = false;
  const vendas = data.vendas.map((venda) => {
    if (!vendaBaixaEstoque(venda) || venda.estoqueBaixado) return venda;
    estoque = baixarEstoqueFifo(estoque, venda.itens);
    mudou = true;
    return { ...venda, estoqueBaixado: true };
  });
  if (!mudou) return data;
  return { ...data, estoque, vendas };
}

export function normalizeAppData(data: AppData): AppData {
  const cartoes = normalizeCartoes(data.cartoes);
  return baixarEstoqueDeVendasEntregues(
    corrigirCustosDevolvidosComoPreco(
      corrigirNomeTrocadoDosLotes({
        estoque: normalizeEstoque(data.estoque),
        alertasEstoque: normalizeAlertasEstoque(data.alertasEstoque),
        compras: vincularCartaoNasCompras(normalizeCompras(data.compras), cartoes),
        vendas: normalizeVendas(data.vendas),
        producoes: normalizeProducoes(data.producoes),
        cartoes,
        bancos: normalizeBancos(data.bancos),
        patrimonio: normalizePatrimonio(data.patrimonio),
        movimentosCaixa: normalizeMovimentos(data.movimentosCaixa),
        movimentosBanco: normalizeMovimentos(data.movimentosBanco),
        precosGerados: normalizePrecosGerados(data.precosGerados ?? []),
        quitacoesCartao: normalizeQuitacoesCartao(data.quitacoesCartao ?? []),
      })
    )
  );
}

export function loadAppData(): AppData {
  const data: AppData = { ...EMPTY_DATA };

  const loaders: Array<{ key: keyof typeof STORAGE_KEYS; field: keyof AppData }> = [
    { key: 'estoque', field: 'estoque' },
    { key: 'alertasEstoque', field: 'alertasEstoque' },
    { key: 'compras', field: 'compras' },
    { key: 'vendas', field: 'vendas' },
    { key: 'producoes', field: 'producoes' },
    { key: 'cartoes', field: 'cartoes' },
    { key: 'bancos', field: 'bancos' },
    { key: 'patrimonio', field: 'patrimonio' },
    { key: 'caixa', field: 'movimentosCaixa' },
    { key: 'banco', field: 'movimentosBanco' },
    { key: 'precos', field: 'precosGerados' },
    { key: 'quitacoesCartao', field: 'quitacoesCartao' },
  ];

  for (const { key, field } of loaders) {
    const saved = localStorage.getItem(STORAGE_KEYS[key]);
    if (!saved) continue;
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (data as any)[field] = parsed;
      }
    } catch {
      console.warn(`ChocoGest: dados corrompidos em ${STORAGE_KEYS[key]}`);
    }
  }

  if (data.cartoes.length === 0) {
    data.cartoes = [...EMPTY_DATA.cartoes];
  }

  if (data.bancos.length === 0) {
    data.bancos = [...EMPTY_DATA.bancos];
  }

  return normalizeAppData(data);
}

export function saveAppData(data: AppData): void {
  const normalized = normalizeAppData(data);
  localStorage.setItem(STORAGE_KEYS.estoque, JSON.stringify(normalized.estoque));
  localStorage.setItem(STORAGE_KEYS.alertasEstoque, JSON.stringify(normalized.alertasEstoque));
  localStorage.setItem(STORAGE_KEYS.compras, JSON.stringify(normalized.compras));
  localStorage.setItem(STORAGE_KEYS.vendas, JSON.stringify(normalized.vendas));
  localStorage.setItem(STORAGE_KEYS.producoes, JSON.stringify(normalized.producoes));
  localStorage.setItem(STORAGE_KEYS.cartoes, JSON.stringify(normalized.cartoes));
  localStorage.setItem(STORAGE_KEYS.bancos, JSON.stringify(normalized.bancos));
  localStorage.setItem(STORAGE_KEYS.patrimonio, JSON.stringify(normalized.patrimonio));
  localStorage.setItem(STORAGE_KEYS.caixa, JSON.stringify(normalized.movimentosCaixa));
  localStorage.setItem(STORAGE_KEYS.banco, JSON.stringify(normalized.movimentosBanco));
  localStorage.setItem(STORAGE_KEYS.precos, JSON.stringify(normalized.precosGerados));
  localStorage.setItem(STORAGE_KEYS.quitacoesCartao, JSON.stringify(normalized.quitacoesCartao));
}

export function serializeBackup(data: AppData): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      app: 'ChocoGest',
      data,
    },
    null,
    2
  );
}

export function exportBackup(data: AppData): void {
  const blob = new Blob([serializeBackup(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `chocogest-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseBackupFile(content: string): AppData | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed?.data && typeof parsed.data === 'object') {
      return normalizeAppData({ ...EMPTY_DATA, ...parsed.data });
    }
    if (parsed?.estoque) {
      return normalizeAppData({ ...EMPTY_DATA, ...parsed });
    }
    return null;
  } catch {
    return null;
  }
}