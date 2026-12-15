'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type {
  AppData,
  BancoModel,
  CartaoModel,
  Compra,
  EstoqueItem,
  ItemMovimentacao,
  MovimentoFinanceiro,
  PatrimonioItem,
  OrigemQuitacaoCartao,
  PrecoGerado,
  Producao,
  ProdutoGeradoProducao,
  QuitacaoCartao,
  TipoItem,
  EntregaVenda,
  RecebimentoCompra,
  SituacaoPagoVenda,
  StatusVenda,
  TipoDescontoVenda,
  Venda,
} from '@/lib/types';
import { EMPTY_DATA, TIPOS_ITEM, TIPOS_ITEM_LABEL } from '@/lib/types';
import {
  assinaturaItensBaixos,
  avaliarAlertasEstoque,
  type SituacaoEstoqueMinimo,
} from '@/lib/alerta-estoque';
import {
  compraAguardandoRecebimento,
  compraAposConfirmarRecebimento,
  compraLancaEstoque,
  listarComprasAguardandoRecebimento,
  listarComprasRecebidas,
  RECEBIMENTO_COMPRA_LABEL,
  RECEBIMENTO_COMPRA_OPCOES,
  recebimentoDaCompra,
  resumoComprasAguardandoRecebimento,
} from '@/lib/compras';
import { custoParaReporEstoque } from '@/lib/custo-reposicao';
import { loadAppData, saveAppData, exportBackup, parseBackupFile } from '@/lib/storage';
import { DriveBackup } from '@/components/DriveBackup';
import {
  arredondarDinheiro,
  calcularParcelasEmAberto,
  cartoesParaExibicao,
  detalharParcelasEmprestimo,
  isPagamentoCartao,
  listarEmprestimosCartao,
  type EmprestimoCartao,
  type ParcelaEmprestimoDetalhe,
  mesesComParcelas,
  nomesCartaoIguais,
  referenciaQuitacao,
  resolverCartaoPorId,
  saldoDevedorCartao,
  saldoDevedorTotal,
  totalEmprestadoCartao,
  totalEmprestadoGeral,
  totalQuitadoCartao,
  totalQuitadoCompra,
  totalParcelasCartao,
  totalParcelasMes,
  valorParcelaNoMes,
} from '@/lib/cartoes';
import {
  coprodutosSugeridosParaIngredientes,
  ingredientesSugeridosPara,
  preencherProdutosComCoprodutos,
  produtoMantemCustoSemPerda,
  produtosDaCadeia,
  tipoCadeiaFixo,
  tipoEstoqueCadeia,
} from '@/lib/cadeia-producao';
import { divergenciaPercentualProduto, sugestoesNomeProduto } from '@/lib/nome-produto';
import {
  agruparEstoque,
  alocarCustoEntreProdutos,
  loteRateiaCusto,
  baixarEstoqueFifo,
  calcularPerdaProducao,
  catalogoItensLancados,
  catalogoNomesProdutos,
  catalogoProdutosProduzidos,
  custoEmbalagemProducao,
  custoEnergiaProducao,
  custoMassaProducao,
  custoUnitarioMassaProducao,
  loteConsideraPerda,
  filtrarLancamentosEmbalagem,
  filtrarLancamentosEnergia,
  filtrarLancamentosMateriaPrima,
  filtrarLancamentosProdutosGerados,
  filtrarSaldoEmbalagem,
  filtrarSaldoEnergia,
  filtrarSaldoMateriaPrima,
  filtrarSaldoProdutosGerados,
  ingredientesMassaProducao,
  ingredientesProducaoDisponiveis,
  insumosEmbalagemProducao,
  insumosEnergiaProducao,
  montarProducaoComProdutos,
  produtosDaProducao,
  quantidadeDisponivel,
  resolverTipoIngredienteProducao,
  rotuloProdutosProducao,
  saldoIngrediente,
  saldoIngredienteProducao,
  totalEntradaIngredientes,
  totalizarPerdasPorProduto,
  type TotalPerdaProduto,
  totalVendidoProduto,
  validarIngredientesProducao,
  vendasDoProduto,
} from '@/lib/estoque';
import {
  calcularPrecoSugerido,
  catalogoProdutosPrecificacao,
  historicoPrecosDoProduto,
  historicoPrecosOrdenado,
  nomeProdutoIgual,
  precoUnitarioParaVenda,
  totalizarProdutosPrecificados,
} from '@/lib/precificacao';
import { demonstrarLucroVendas, formatarMargemLucro } from '@/lib/lucro-vendas';
import {
  ENTREGA_VENDA_LABEL,
  ENTREGA_VENDA_OPCOES,
  entregaAguardandoConfirmacao,
  entregaDaVenda,
  formatarDescontoVenda,
  isVendaConcluida,
  isVendaFinalizada,
  isVendaPaga,
  listarVendasConcluidas,
  listarVendasPendentes,
  motivoImpedeConclusao,
  PAGO_VENDA_LABEL,
  PAGO_VENDA_OPCOES,
  pagoDaVenda,
  produtosReservadosPendentes,
  rankingMelhoresClientes,
  rankingProdutosMaisVendidos,
  type ResumoClienteVenda,
  type ResumoProdutoVendido,
  sugestoesCliente,
  resumoAEntregar,
  resumoAReceber,
  resumoVendasPendentes,
  saldoLivreParaVenda,
  STATUS_VENDA_LABEL,
  statusPermitidoVenda,
  subtotalItensVenda,
  totalLiquidoVenda,
  validarEstoqueVenda,
  validarReservaVendaPendente,
  valorDescontoAplicado,
  vendaBaixaEstoque,
  vendaTemDesconto,
  vendaTemPendenciaConfirmacao,
} from '@/lib/vendas';
import {
  arredondarQuantidade,
  brlParaUsd,
  formatCurrency,
  formatDate,
  formatMesAno,
  formatQuantidade,
  formatQuantidadeUnidade,
  formatUsd,
  mesAtualISO,
  nextId,
  normalizeDateISO,
  sumBy,
  todayISO,
} from '@/lib/format';
import {
  UNIDADE_FRACIONADA,
  descreverQuantidadeFracionada,
  ehUnidadeContagem,
  produtoFoiFracionado,
} from '@/lib/fracionar-massa';
import {
  gerarPdfCompras,
  gerarPdfDashboard,
  gerarPdfEstoque,
  gerarPdfFinanceiro,
  gerarPdfPatrimonio,
  gerarPdfVendas,
} from '@/lib/pdf-reports';

const TABS = [
  { id: 'dashboard', label: '📊 Dashboard' },
  { id: 'estoque', label: '📦 Estoque' },
  { id: 'compras', label: '🚚 Compras' },
  { id: 'vendas', label: '🛒 Vendas' },
  { id: 'producao', label: '🏭 Produção' },
  { id: 'precificacao', label: '📈 Precificação' },
  { id: 'cartoes', label: '💳 Cartões' },
  { id: 'caixa', label: '💰 Caixa' },
  { id: 'banco', label: '🏦 Banco' },
  { id: 'patrimonio', label: '🏛️ Patrimônio' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function calcSaldo(movimentos: MovimentoFinanceiro[]) {
  const entradas = sumBy(movimentos.filter((m) => m.tipo === 'entrada'), (m) => m.valor);
  const saidas = sumBy(movimentos.filter((m) => m.tipo === 'saida'), (m) => m.valor);
  return entradas - saidas;
}

function calcSaldoBanco(movimentos: MovimentoFinanceiro[], bancoNome: string) {
  const doBanco = movimentos.filter((m) => m.banco === bancoNome);
  return calcSaldo(doBanco);
}

function registrarMovimento(
  movimentos: MovimentoFinanceiro[],
  mov: Omit<MovimentoFinanceiro, 'id'>
): MovimentoFinanceiro[] {
  return [...movimentos, { ...mov, id: nextId(movimentos) }];
}

function compraItensParaPatrimonio(
  itens: ItemMovimentacao[],
  patrimonio: PatrimonioItem[],
  dataAquisicao: string,
  fornecedor: string,
  compraId: number
): PatrimonioItem[] {
  const equipamentos = itens.filter((i) => i.tipo === 'Equipamento');
  if (equipamentos.length === 0) return [];

  let nextPatrimonioId = nextId(patrimonio);
  const novos: PatrimonioItem[] = [];

  for (const item of equipamentos) {
    const valorTotal = item.quantidade * item.valorUnit;
    if (!item.nome.trim() || valorTotal <= 0) continue;

    const nome =
      item.quantidade > 1
        ? `${item.nome} (${formatQuantidadeUnidade(item.quantidade, item.unidade)})`
        : item.nome;

    novos.push({
      id: nextPatrimonioId++,
      nome,
      categoria: 'Equipamento',
      dataAquisicao,
      valorAquisicao: valorTotal,
      valorAtual: valorTotal,
      depreciacaoAnual: 10,
      observacoes: `Compra #${compraId} — ${fornecedor}`,
    });
  }

  return novos;
}

function atualizarEstoqueCompra(
  estoque: EstoqueItem[],
  itens: ItemMovimentacao[],
  dataOperacao?: string
): EstoqueItem[] {
  const updated = [...estoque];
  const data = dataOperacao ?? todayISO();

  for (const item of itens) {
    updated.push({
      id: nextId(updated),
      nome: item.nome,
      tipo: tipoEstoqueCadeia(item.nome, item.tipo),
      quantidade: arredondarQuantidade(item.quantidade),
      unidade: item.unidade,
      valorUnit: item.valorUnit,
      data,
    });
  }

  return updated;
}

function reverterEstoqueCompra(estoque: EstoqueItem[], itens: ItemMovimentacao[]): EstoqueItem[] {
  return baixarEstoqueFifo(estoque, itens);
}

function removerPatrimonioCompra(patrimonio: PatrimonioItem[], compraId: number): PatrimonioItem[] {
  const marker = `Compra #${compraId}`;
  return patrimonio.filter((p) => !p.observacoes?.includes(marker));
}

function removerMovimentosCompra(
  movCaixa: MovimentoFinanceiro[],
  movBanco: MovimentoFinanceiro[],
  compraId: number
) {
  const ref = `compra-${compraId}`;
  return {
    movCaixa: movCaixa.filter((m) => m.referencia !== ref),
    movBanco: movBanco.filter((m) => m.referencia !== ref),
  };
}

function reverterEfeitosQuitacao(prev: AppData, quitacaoId: number): AppData {
  const ref = referenciaQuitacao(quitacaoId);
  return {
    ...prev,
    movimentosCaixa: prev.movimentosCaixa.filter((m) => m.referencia !== ref),
    movimentosBanco: prev.movimentosBanco.filter((m) => m.referencia !== ref),
  };
}

function aplicarEfeitosQuitacao(prev: AppData, quitacao: QuitacaoCartao): AppData {
  const descricao =
    quitacao.descricao?.trim() || `Quitação cartão ${quitacao.cartao}`;
  const mov = {
    data: quitacao.data,
    descricao,
    tipo: 'saida' as const,
    valor: quitacao.valor,
    categoria: 'Quitação cartão',
    referencia: referenciaQuitacao(quitacao.id),
    banco: quitacao.origem === 'banco' ? quitacao.banco : undefined,
  };
  if (quitacao.origem === 'caixa') {
    return { ...prev, movimentosCaixa: registrarMovimento(prev.movimentosCaixa, mov) };
  }
  return { ...prev, movimentosBanco: registrarMovimento(prev.movimentosBanco, mov) };
}

function removerQuitacoesDaCompra(prev: AppData, compraId: number): AppData {
  const quits = prev.quitacoesCartao.filter((q) => q.compraId === compraId);
  let state = prev;
  for (const q of quits) {
    state = reverterEfeitosQuitacao(state, q.id);
  }
  return {
    ...state,
    quitacoesCartao: state.quitacoesCartao.filter((q) => q.compraId !== compraId),
  };
}

function aplicarMovimentoCompra(
  movCaixa: MovimentoFinanceiro[],
  movBanco: MovimentoFinanceiro[],
  compra: Compra,
  total: number,
  dataOperacao: string,
  bancoPadrao?: string
) {
  const desc = `Compra: ${compra.fornecedor}`;
  let caixa = movCaixa;
  let banco = movBanco;

  if (compra.formaPagamento === 'Dinheiro') {
    caixa = registrarMovimento(caixa, {
      data: dataOperacao,
      descricao: desc,
      tipo: 'saida',
      valor: total,
      categoria: 'Compras',
      referencia: `compra-${compra.id}`,
    });
  } else if (compra.formaPagamento === 'Pix' || compra.formaPagamento === 'Transferencia') {
    banco = registrarMovimento(banco, {
      data: dataOperacao,
      descricao: desc,
      tipo: 'saida',
      valor: total,
      categoria: 'Compras',
      referencia: `compra-${compra.id}`,
      banco: bancoPadrao,
    });
  }

  return { movCaixa: caixa, movBanco: banco };
}

/** Tira do estoque e do patrimônio só o que a confirmação de recebimento tinha lançado. */
function reverterLancamentoFisicoCompra(prev: AppData, compra: Compra): AppData {
  if (!compraLancaEstoque(compra)) return prev;
  const itensEstoque = compra.itens.filter((i) => i.tipo !== 'Equipamento');
  return {
    ...prev,
    estoque: reverterEstoqueCompra(prev.estoque, itensEstoque),
    patrimonio: removerPatrimonioCompra(prev.patrimonio, compra.id),
  };
}

/** Lança estoque e patrimônio quando o recebimento está confirmado. */
function aplicarLancamentoFisicoCompra(prev: AppData, compra: Compra, dataOperacao: string): AppData {
  if (!compraLancaEstoque(compra)) return prev;
  const itensEstoque = compra.itens.filter((i) => i.tipo !== 'Equipamento');
  const novosPatrimonio = compraItensParaPatrimonio(
    compra.itens,
    prev.patrimonio,
    dataOperacao,
    compra.fornecedor,
    compra.id
  );
  return {
    ...prev,
    estoque: atualizarEstoqueCompra(prev.estoque, itensEstoque, dataOperacao),
    patrimonio: [...prev.patrimonio, ...novosPatrimonio],
  };
}

function reverterEfeitosCompra(prev: AppData, compra: Compra): AppData {
  const { movCaixa, movBanco } = removerMovimentosCompra(
    prev.movimentosCaixa,
    prev.movimentosBanco,
    compra.id
  );

  return {
    ...reverterLancamentoFisicoCompra(prev, compra),
    movimentosCaixa: movCaixa,
    movimentosBanco: movBanco,
  };
}

const COMPRA_FORM_INICIAL = {
  data: todayISO(),
  fornecedor: '',
  formaPagamento: 'Cartao',
  cartaoId: 1,
  parcelas: 1,
  recebimento: 'a_receber' as RecebimentoCompra,
  itens: [] as ItemMovimentacao[],
};

const QUITACAO_FORM_INICIAL = {
  data: todayISO(),
  compraId: 0,
  valor: 0,
  origem: 'banco' as OrigemQuitacaoCartao,
  banco: '',
  descricao: '',
};

function removerMovimentosVenda(
  movCaixa: MovimentoFinanceiro[],
  movBanco: MovimentoFinanceiro[],
  vendaId: number
) {
  const ref = `venda-${vendaId}`;
  return {
    movCaixa: movCaixa.filter((m) => m.referencia !== ref),
    movBanco: movBanco.filter((m) => m.referencia !== ref),
  };
}

function aplicarMovimentoVenda(
  movCaixa: MovimentoFinanceiro[],
  movBanco: MovimentoFinanceiro[],
  venda: Venda,
  total: number,
  dataOperacao: string,
  bancoPadrao?: string
) {
  const desc = vendaTemDesconto(venda)
    ? `Venda: ${venda.cliente} (desconto ${formatarDescontoVenda(venda)})`
    : `Venda: ${venda.cliente}`;
  let caixa = movCaixa;
  let banco = movBanco;

  if (venda.formaPagamento === 'Dinheiro') {
    caixa = registrarMovimento(caixa, {
      data: dataOperacao,
      descricao: desc,
      tipo: 'entrada',
      valor: total,
      categoria: 'Vendas',
      referencia: `venda-${venda.id}`,
    });
  } else {
    banco = registrarMovimento(banco, {
      data: dataOperacao,
      descricao: desc,
      tipo: 'entrada',
      valor: total,
      categoria: 'Vendas',
      referencia: `venda-${venda.id}`,
      banco: bancoPadrao,
    });
  }

  return { movCaixa: caixa, movBanco: banco };
}

function removerRecebimentoVenda(prev: AppData, vendaId: number): AppData {
  const { movCaixa, movBanco } = removerMovimentosVenda(
    prev.movimentosCaixa,
    prev.movimentosBanco,
    vendaId
  );
  return { ...prev, movimentosCaixa: movCaixa, movimentosBanco: movBanco };
}

function recebimentoJaLancado(prev: AppData, vendaId: number): boolean {
  const ref = `venda-${vendaId}`;
  return (
    prev.movimentosCaixa.some((m) => m.referencia === ref) ||
    prev.movimentosBanco.some((m) => m.referencia === ref)
  );
}

function mensagemVendaRegistrada(venda: Venda): string {
  if (isVendaFinalizada(venda)) return 'Venda concluída e registrada!';
  const paga = isVendaPaga(venda);
  const estoqueTxt = vendaBaixaEstoque(venda) ? 'estoque baixado' : 'estoque reservado';
  const dinheiroTxt = paga ? 'recebimento lançado' : 'sem baixa financeira';
  const motivo = motivoImpedeConclusao(venda);
  return `Venda pendente registrada (${estoqueTxt}; ${dinheiroTxt}).${motivo ? ` ${motivo}` : ''} A venda permanece na Relação de vendas pendentes.`;
}

/** Inclui o recebimento se está Pago e ainda não há lançamento. Não mexe no estoque. */
function lancarRecebimentoVenda(prev: AppData, venda: Venda, dataOperacao: string): AppData {
  if (!isVendaPaga(venda) || recebimentoJaLancado(prev, venda.id)) return prev;
  const { movCaixa, movBanco } = aplicarMovimentoVenda(
    prev.movimentosCaixa,
    prev.movimentosBanco,
    venda,
    venda.total,
    dataOperacao,
    prev.bancos[0]?.nome
  );
  return { ...prev, movimentosCaixa: movCaixa, movimentosBanco: movBanco };
}

/** Repõe estoque só se a venda tinha baixado; tira o recebimento se tinha lançado. */
function reverterEfeitosVenda(prev: AppData, venda: Venda): AppData {
  const semEstoque =
    venda.estoqueBaixado === true
      ? {
          ...prev,
          estoque: atualizarEstoqueCompra(
            prev.estoque,
            venda.itens.map((item) => ({
              ...item,
              valorUnit: custoParaReporEstoque(item, prev),
            }))
          ),
        }
      : prev;
  return removerRecebimentoVenda(semEstoque, venda.id);
}

/** Atualiza a venda. Baixa o estoque quando o produto passa a ter saído (Retirada ou Entregue). */
function aplicarAtualizacaoVenda(prev: AppData, atual: Venda, atualizada: Venda): AppData {
  const jaBaixou = atual.estoqueBaixado === true;
  const deveBaixar = vendaBaixaEstoque(atualizada);
  const vendaSalva: Venda = { ...atualizada, estoqueBaixado: jaBaixou || deveBaixar };
  const state: AppData = {
    ...prev,
    vendas: prev.vendas.map((v) => (v.id === atual.id ? vendaSalva : v)),
    estoque:
      deveBaixar && !jaBaixou ? baixarEstoqueFifo(prev.estoque, atualizada.itens) : prev.estoque,
  };
  return lancarRecebimentoVenda(state, vendaSalva, vendaSalva.data);
}

function vendaAposConfirmarEntrega(venda: Venda): Venda {
  const confirmada: Venda = { ...venda, entrega: 'entregue' };
  if (isVendaConcluida(venda) || vendaTemPendenciaConfirmacao(confirmada)) return confirmada;
  return { ...confirmada, status: 'concluida' };
}

function vendaAposReceber(venda: Venda): Venda {
  const paga: Venda = { ...venda, pago: 'pago' };
  if (isVendaConcluida(venda) || vendaTemPendenciaConfirmacao(paga)) return paga;
  return { ...paga, status: 'concluida' };
}

/** Baixa estoque na Retirada ou Entregue e lança recebimento só quando está Pago. */
function aplicarEfeitosVenda(prev: AppData, venda: Venda, dataOperacao: string): AppData {
  const deveBaixar = vendaBaixaEstoque(venda);
  const vendaSalva: Venda = { ...venda, estoqueBaixado: deveBaixar };
  const comVenda: AppData = {
    ...prev,
    vendas: prev.vendas.map((v) => (v.id === venda.id ? vendaSalva : v)),
  };
  const comEstoque = deveBaixar
    ? { ...comVenda, estoque: baixarEstoqueFifo(comVenda.estoque, venda.itens) }
    : comVenda;
  const semRecebimento = removerRecebimentoVenda(comEstoque, venda.id);
  if (!isVendaPaga(venda)) return semRecebimento;
  const { movCaixa, movBanco } = aplicarMovimentoVenda(
    semRecebimento.movimentosCaixa,
    semRecebimento.movimentosBanco,
    venda,
    venda.total,
    dataOperacao,
    semRecebimento.bancos[0]?.nome
  );
  return { ...semRecebimento, movimentosCaixa: movCaixa, movimentosBanco: movBanco };
}

function ingredientesProducaoParaItens(
  estoque: EstoqueItem[],
  ingredientes: Producao['ingredientes'],
  producoes: Producao[]
): ItemMovimentacao[] {
  return ingredientes.map((ing) => {
    const tipo = resolverTipoIngredienteProducao(ing, producoes);
    const saldo = saldoIngredienteProducao(estoque, ing.nome, producoes, tipo);
    return {
      id: 0,
      nome: ing.nome,
      tipo,
      quantidade: arredondarQuantidade(ing.quantidade),
      unidade: ing.unidade ?? saldo?.unidade ?? 'kg',
      valorUnit: ing.valorUnit,
    };
  });
}

function produtosProducaoParaItens(producao: Producao): ItemMovimentacao[] {
  const produtos = alocarCustoEntreProdutos(producao.custoEstimado, produtosDaProducao(producao), {
    ingredientes: producao.ingredientes,
  });
  return produtos.map((p) => ({
    id: 0,
    nome: p.nome,
    tipo: tipoEstoqueCadeia(p.nome),
    quantidade: arredondarQuantidade(p.quantidade),
    unidade: p.unidade,
    valorUnit: p.quantidade > 0 ? (p.custoAlocado ?? 0) / p.quantidade : 0,
  }));
}

function aplicarEfeitosProducao(
  estoque: EstoqueItem[],
  producao: Producao,
  producoes: Producao[]
): EstoqueItem[] {
  let updated = estoque;
  for (const item of ingredientesProducaoParaItens(updated, producao.ingredientes, producoes)) {
    updated = baixarEstoqueFifo(updated, [item]);
  }
  return atualizarEstoqueCompra(updated, produtosProducaoParaItens(producao), producao.data);
}

function reverterEfeitosProducao(
  estoque: EstoqueItem[],
  producao: Producao,
  producoes: Producao[]
): EstoqueItem[] {
  let updated = estoque;
  for (const item of produtosProducaoParaItens(producao)) {
    updated = baixarEstoqueFifo(updated, [item]);
  }
  return atualizarEstoqueCompra(
    updated,
    ingredientesProducaoParaItens(updated, producao.ingredientes, producoes),
    producao.data
  );
}

function podeReverterProducao(estoque: EstoqueItem[], producao: Producao): boolean {
  return produtosDaProducao(producao).every(
    (p) => quantidadeDisponivel(estoque, p.nome) >= p.quantidade
  );
}

function formatarMensagemBloqueioProducao(
  producao: Producao,
  estoque: EstoqueItem[],
  vendas: Venda[],
  acao: 'excluir' | 'editar'
): string {
  const produtos = produtosDaProducao(producao);
  const linhas = [
    `Não é possível ${acao} esta produção: o estoque não cobre a reversão.`,
    '',
  ];

  let temVenda = false;
  for (const prod of produtos) {
    const disponivel = quantidadeDisponivel(estoque, prod.nome);
    const faltam = Math.max(0, prod.quantidade - disponivel);
    linhas.push(
      `• ${prod.nome}: nesta produção ${formatQuantidadeUnidade(prod.quantidade, prod.unidade)} · disponível ${formatQuantidade(disponivel)}` +
        (faltam > 0 ? ` · faltam ${formatQuantidade(faltam)}` : '')
    );

    const totalVendido = totalVendidoProduto(vendas, prod.nome);
    if (totalVendido > 0) {
      linhas.push(`  vendido: ${totalVendido}`);
      temVenda = true;
    }
  }

  const vendasRelacionadas = produtos.flatMap((prod) => vendasDoProduto(vendas, prod.nome));
  if (vendasRelacionadas.length > 0) {
    linhas.push('', 'Vendas que consumiram estes produtos:');
    for (const v of vendasRelacionadas.slice(0, 6)) {
      linhas.push(
        `  — Venda #${v.vendaId} (${formatDate(v.data)}): ${formatQuantidade(v.quantidade)} un. — ${v.cliente}`
      );
    }
    if (vendasRelacionadas.length > 6) {
      linhas.push(`  … e mais ${vendasRelacionadas.length - 6} venda(s).`);
    }
    linhas.push('', 'Para desfazer completamente, exclua ou edite essas vendas em Vendas primeiro.');
  } else if (!temVenda) {
    linhas.push(
      '',
      'Não há vendas registradas destes produtos. Verifique outras produções do mesmo nome ou lançamentos no estoque.'
    );
  }

  if (acao === 'excluir') {
    linhas.push(
      '',
      'Na próxima confirmação você pode excluir apenas o registro (sem alterar estoque nem vendas).'
    );
  }

  return linhas.join('\n');
}

const VENDA_FORM_INICIAL = {
  data: todayISO(),
  cliente: '',
  formaPagamento: 'Dinheiro',
  status: 'concluida' as StatusVenda,
  entrega: 'retirada' as EntregaVenda,
  pago: 'pago' as SituacaoPagoVenda,
  descontoTipo: '' as TipoDescontoVenda | '',
  desconto: 0,
  itens: [] as ItemMovimentacao[],
};

const ITEM_ESTOQUE_FORM_INICIAL = {
  nome: '',
  tipo: 'MateriaPrima' as TipoItem,
  quantidade: 0,
  unidade: 'kg',
  valorUnit: 0,
  data: todayISO(),
};

const ALERTA_ESTOQUE_FORM_INICIAL = {
  nome: '',
  tipo: 'MateriaPrima' as TipoItem,
  unidade: 'kg',
  minimo: 0,
};

type ProdutoSaidaForm = {
  nome: string;
  /** Peso, ou número de unidades quando `fracionar` está marcado. */
  quantidade: number;
  unidade: string;
  fracionar: boolean;
};

const PRODUTO_SAIDA_INICIAL: ProdutoSaidaForm = {
  nome: '',
  quantidade: 0,
  unidade: 'kg',
  fracionar: false,
};

const PRODUCAO_FORM_INICIAL = {
  data: todayISO(),
  lote: '',
  produtos: [{ ...PRODUTO_SAIDA_INICIAL }] as ProdutoSaidaForm[],
  ingredientes: [] as Array<{
    nome: string;
    quantidade: number;
    valorUnit: number;
    unidade?: string;
    tipo?: TipoItem;
  }>,
};

/** Último lote desse nome. Produto em unidades volta como unidades, sem peso. */
function sugestaoProdutoSaida(
  producoes: Producao[],
  nome: string
): Partial<ProdutoSaidaForm> | undefined {
  const key = nome.trim().toLowerCase();
  if (!key) return undefined;
  for (const p of [...producoes].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id)) {
    const prod = produtosDaProducao(p).find((x) => x.nome.toLowerCase() === key);
    if (!prod) continue;
    if (ehUnidadeContagem(prod.unidade) || produtoFoiFracionado(prod)) {
      return { unidade: UNIDADE_FRACIONADA, fracionar: true };
    }
    if (prod.unidade) {
      return { unidade: prod.unidade, fracionar: false };
    }
  }
  return undefined;
}

function produtoFormEmUnidade(produto: Pick<ProdutoSaidaForm, 'fracionar' | 'unidade'>): boolean {
  return produto.fracionar || ehUnidadeContagem(produto.unidade);
}

/** A perda fica na unidade da matéria-prima. Depois do fracionamento, `p.unidade` é "un". */
function unidadePerdaDaProducao(producao: Producao): string {
  return (
    totalEntradaIngredientes(producao.ingredientes)?.unidade ||
    produtosDaProducao(producao).find((p) => (p.unidadeMassa ?? '').trim())?.unidadeMassa ||
    producao.unidade ||
    'kg'
  );
}

const MOV_CAIXA_FORM_INICIAL = {
  data: todayISO(),
  descricao: '',
  tipo: 'entrada' as 'entrada' | 'saida',
  valor: 0,
  categoria: 'Operacional',
};

const MOV_BANCO_FORM_INICIAL = {
  data: todayISO(),
  descricao: '',
  tipo: 'entrada' as 'entrada' | 'saida',
  valor: 0,
  categoria: 'Operacional',
  bancoId: 1,
};

// Shared UI — alvos de toque e tipografia pensados para smartphone (ver globals.css)
function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
      <h2 className="text-xl sm:text-2xl font-bold text-amber-100">{children}</h2>
      {action ? <div className="flex flex-wrap gap-2 shrink-0">{action}</div> : null}
    </div>
  );
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`bg-[#4a3828]/80 backdrop-blur rounded-2xl p-4 sm:p-6 border border-amber-800/50 ${className}`}
    >
      {children}
    </div>
  );
}

function Btn({
  children,
  onClick,
  variant = 'primary',
  className = '',
  type = 'button',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  className?: string;
  type?: 'button' | 'submit' | 'reset';
}) {
  const styles = {
    primary: 'bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-white',
    secondary:
      'bg-amber-900/60 hover:bg-amber-800 active:bg-amber-950 text-amber-100 border border-amber-700',
    danger: 'bg-red-800 hover:bg-red-700 active:bg-red-900 text-white',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      className={`touch-target inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

function NomeComAlerta({ nome, baixo }: { nome: string; baixo: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span>{nome}</span>
      {baixo && (
        <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-red-900/70 text-red-100">
          Baixo
        </span>
      )}
    </span>
  );
}

function PopupEstoqueBaixo({
  itens,
  onFechar,
}: {
  itens: SituacaoEstoqueMinimo[];
  onFechar: () => void;
}) {
  const fecharRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    fecharRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onFechar]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4 safe-bottom"
      onClick={onFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="alerta-estoque-titulo"
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-red-400/50 bg-[#3a2c22] p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="alerta-estoque-titulo" className="text-xl font-bold text-red-100">
          Estoque baixo
        </h3>
        <p className="text-amber-100/90 text-sm mt-2 mb-4">
          O saldo destes itens está no mínimo que você definiu, ou abaixo dele.
        </p>
        <ul className="space-y-2">
          {itens.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-red-400/30 bg-red-950/40 px-3 py-2"
            >
              <span className="font-medium text-amber-50">{item.nome}</span>
              <span className="text-sm text-red-100">
                Saldo {formatQuantidadeUnidade(item.quantidade, item.unidade)}
                {' · '}
                mínimo {formatQuantidadeUnidade(item.minimo, item.unidade)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex justify-end">
          <button
            ref={fecharRef}
            type="button"
            onClick={onFechar}
            className="touch-target inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium transition-colors bg-red-800 hover:bg-red-700 active:bg-red-900 text-white"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}

function Selo({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: 'ok' | 'wait' | 'neutral';
}) {
  const styles = {
    ok: 'bg-emerald-900/50 text-emerald-200',
    wait: 'bg-amber-900/60 text-amber-100',
    neutral: 'bg-amber-800/40 text-amber-100',
  };
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${styles[tone]}`}>
      {children}
    </span>
  );
}

function CelulasEntregaPago({ venda }: { venda: Venda }) {
  const entrega = entregaDaVenda(venda);
  const pago = pagoDaVenda(venda);
  return (
    <>
      <td className="py-2" data-label="Entrega">
        <Selo tone={entrega === 'a_entregar' ? 'wait' : entrega === 'entregue' ? 'ok' : 'neutral'}>
          {ENTREGA_VENDA_LABEL[entrega]}
        </Selo>
      </td>
      <td className="py-2" data-label="Pago">
        <Selo tone={pago === 'pago' ? 'ok' : 'wait'}>{PAGO_VENDA_LABEL[pago]}</Selo>
      </td>
    </>
  );
}

function PopupPainel({
  tituloId,
  titulo,
  descricao,
  onFechar,
  children,
}: {
  tituloId: string;
  titulo: string;
  descricao: string;
  onFechar: () => void;
  children: React.ReactNode;
}) {
  const fecharRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    fecharRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onFechar]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4 safe-bottom"
      onClick={onFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="flex w-full max-w-6xl max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-amber-600/50 bg-[#3a2c22] p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id={tituloId} className="text-xl font-bold text-amber-50">
              {titulo}
            </h3>
            <p className="text-amber-400/70 text-xs mt-1">{descricao}</p>
          </div>
          <button
            ref={fecharRef}
            type="button"
            onClick={onFechar}
            className="touch-target inline-flex shrink-0 items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium transition-colors bg-amber-900/60 hover:bg-amber-800 active:bg-amber-950 text-amber-100 border border-amber-700"
          >
            Fechar
          </button>
        </div>
        <div className="mt-4 min-h-0 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function PopupHistoricoVendas({
  vendas,
  destaqueId,
  onEditar,
  onExcluir,
  onReceber,
  onConfirmarEntrega,
  onFechar,
}: {
  vendas: Venda[];
  destaqueId: number | null;
  onEditar: (venda: Venda) => void;
  onExcluir: (id: number) => void;
  onReceber: (id: number) => void;
  onConfirmarEntrega: (id: number) => void;
  onFechar: () => void;
}) {
  return (
    <PopupPainel
      tituloId="historico-vendas-titulo"
      titulo="Histórico de vendas concluídas"
      descricao="Vendas com entrega confirmada e pagamento recebido. O estoque já foi baixado na entrega."
      onFechar={onFechar}
    >
          <div className="quadro-fit">
            <div className="quadro-fit-corpo">
              <table className="w-full text-sm">
                <colgroup>
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '13%' }} />
                </colgroup>
                <thead>
                  <tr className="text-amber-300 border-b border-amber-700">
                    <th className="text-left py-2">Data</th>
                    <th className="text-left py-2">Cliente</th>
                    <th className="text-left py-2">Itens</th>
                    <th className="text-left py-2">Status</th>
                    <th className="text-left py-2">Pagamento</th>
                    <th className="text-left py-2">Entrega</th>
                    <th className="text-left py-2">Pago</th>
                    <th className="text-right py-2">Total</th>
                    <th className="text-right py-2">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {vendas.map((v) => (
                    <tr
                      key={v.id}
                      className={`border-b border-amber-800/30 ${destaqueId === v.id ? 'bg-amber-900/30' : ''}`}
                    >
                      <td className="py-2 quadro-titulo" data-label="Data">{formatDate(v.data)}</td>
                      <td className="py-2" data-label="Cliente">{v.cliente}</td>
                      <td className="py-2 text-amber-200/90 quadro-texto" data-label="Itens">
                        {v.itens.length > 0 ? (
                          <div className="space-y-1">
                            {v.itens.map((i) => (
                              <div key={i.id}>
                                {i.nome} — {formatQuantidadeUnidade(i.quantidade, i.unidade)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2" data-label="Status">
                        <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-emerald-900/50 text-emerald-200">
                          {STATUS_VENDA_LABEL.concluida}
                        </span>
                      </td>
                      <td className="py-2" data-label="Pagamento">{v.formaPagamento}</td>
                      <CelulasEntregaPago venda={v} />
                      <td className="py-2 text-right tabular-nums" data-label="Total">
                        {formatCurrency(v.total)}
                        {vendaTemDesconto(v) && (
                          <div className="text-xs text-amber-400/70">
                            desc. {formatarDescontoVenda(v)}
                          </div>
                        )}
                      </td>
                      <td className="py-2 text-right quadro-acoes" data-label="Ações">
                        <div className="flex flex-wrap justify-end gap-1">
                          {entregaAguardandoConfirmacao(v) && (
                            <Btn variant="primary" className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight" onClick={() => onConfirmarEntrega(v.id)}>
                              Confirmar entrega
                            </Btn>
                          )}
                          {!isVendaPaga(v) && (
                            <Btn variant="primary" className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight" onClick={() => onReceber(v.id)}>
                              Receber
                            </Btn>
                          )}
                          <Btn variant="secondary" className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight" onClick={() => onEditar(v)}>
                            Editar
                          </Btn>
                          <Btn variant="danger" className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight" onClick={() => onExcluir(v.id)}>
                            Excluir
                          </Btn>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {vendas.length === 0 && (
            <p className="text-amber-400/60 py-4">Nenhuma venda concluída ainda.</p>
          )}
    </PopupPainel>
  );
}

function PopupProdutosMaisVendidos({
  produtos,
  onFechar,
}: {
  produtos: ResumoProdutoVendido[];
  onFechar: () => void;
}) {
  return (
    <PopupPainel
      tituloId="produtos-mais-vendidos-titulo"
      titulo="Produtos mais vendidos"
      descricao="Ranking por quantidade vendida nas vendas concluídas (valor já considera desconto). Pedidos pendentes aparecem como contagem extra."
      onFechar={onFechar}
    >
      {produtos.length > 0 ? (
        <div className="quadro-fit">
          <div className="quadro-fit-corpo">
            <table className="w-full text-sm">
              <colgroup>
                <col style={{ width: '6%' }} />
                <col style={{ width: '24%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '16%' }} />
              </colgroup>
              <thead>
                <tr className="text-amber-300 border-b border-amber-700">
                  <th className="text-left py-2">#</th>
                  <th className="text-left py-2">Produto</th>
                  <th className="text-left py-2">Última venda</th>
                  <th className="text-right py-2">Vendas</th>
                  <th className="text-right py-2">Clientes</th>
                  <th className="text-right py-2">Qtd vendida</th>
                  <th className="text-right py-2">Valor total</th>
                </tr>
              </thead>
              <tbody>
                {produtos.map((p, idx) => (
                  <tr key={p.nome} className="border-b border-amber-800/30">
                    <td className="py-2 text-amber-400/80" data-label="#">{idx + 1}</td>
                    <td className="py-2 font-medium quadro-titulo" data-label="Produto">{p.nome}</td>
                    <td className="py-2 text-amber-200" data-label="Última venda">
                      {p.ultimaVenda ? formatDate(p.ultimaVenda) : '—'}
                    </td>
                    <td className="py-2 text-right" data-label="Vendas">
                      {p.vendasConcluidas}
                      {p.vendasEmProcessamento > 0 && (
                        <span className="block text-xs text-amber-400/70">
                          +{p.vendasEmProcessamento} pendente{p.vendasEmProcessamento > 1 ? 's' : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right" data-label="Clientes">{p.clientes}</td>
                    <td className="py-2 text-right tabular-nums" data-label="Qtd vendida">
                      {formatQuantidadeUnidade(p.quantidadeTotal, p.unidade)}
                    </td>
                    <td className="py-2 text-right font-semibold text-amber-100 tabular-nums" data-label="Valor total">
                      {p.vendasConcluidas > 0 ? formatCurrency(p.valorTotal) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold text-amber-100 border-t border-amber-700">
                  <td colSpan={6} className="py-3 text-right quadro-titulo" data-label="Total">
                    Total vendas concluídas
                  </td>
                  <td className="py-3 text-right tabular-nums" data-label="Valor">
                    {formatCurrency(sumBy(produtos, (p) => p.valorTotal))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-amber-400/60 py-2">Nenhuma venda ainda para montar o ranking de produtos.</p>
      )}
    </PopupPainel>
  );
}

function PopupMelhoresClientes({
  clientes,
  totalConcluidas,
  onFechar,
}: {
  clientes: ResumoClienteVenda[];
  totalConcluidas: number;
  onFechar: () => void;
}) {
  return (
    <PopupPainel
      tituloId="melhores-clientes-titulo"
      titulo="Melhores clientes"
      descricao="Ranking por valor total de vendas concluídas (quantidade e produtos comprados). Pedidos pendentes aparecem como contagem extra. A última compra é a data mais recente do cliente."
      onFechar={onFechar}
    >
      {clientes.length > 0 ? (
        <div className="quadro-fit">
          <div className="quadro-fit-corpo">
            <table className="w-full text-sm">
              <colgroup>
                <col style={{ width: '6%' }} />
                <col style={{ width: '24%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '24%' }} />
              </colgroup>
              <thead>
                <tr className="text-amber-300 border-b border-amber-700">
                  <th className="text-left py-2">#</th>
                  <th className="text-left py-2">Cliente</th>
                  <th className="text-left py-2">Última compra</th>
                  <th className="text-right py-2">Vendas</th>
                  <th className="text-right py-2">Qtd total</th>
                  <th className="text-right py-2">Valor total</th>
                </tr>
              </thead>
              <tbody>
                {clientes.map((c, idx) => (
                  <React.Fragment key={c.cliente}>
                    <tr className="border-b border-amber-800/30">
                      <td className="py-2 text-amber-400/80" data-label="#">{idx + 1}</td>
                      <td className="py-2 font-medium quadro-titulo" data-label="Cliente">{c.cliente}</td>
                      <td className="py-2 text-amber-200" data-label="Última compra">
                        {c.ultimaDataCompra ? formatDate(c.ultimaDataCompra) : '—'}
                      </td>
                      <td className="py-2 text-right" data-label="Vendas">
                        {c.vendasConcluidas}
                        {c.vendasEmProcessamento > 0 && (
                          <span className="block text-xs text-amber-400/70">
                            +{c.vendasEmProcessamento} pendente{c.vendasEmProcessamento > 1 ? 's' : ''}
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-right tabular-nums" data-label="Qtd total">{c.quantidadeTotal}</td>
                      <td className="py-2 text-right font-semibold text-amber-100 tabular-nums" data-label="Valor total">
                        {formatCurrency(c.valorTotal)}
                      </td>
                    </tr>
                    <tr className="border-b border-amber-800/30">
                      <td colSpan={6} className="py-2 text-amber-200/90 quadro-texto" data-label="Produtos comprados">
                        <div className="space-y-1">
                          {c.produtos.map((p) => (
                            <div key={p.nome}>
                              {p.nome} — {formatQuantidadeUnidade(p.quantidade, p.unidade)} ({formatCurrency(p.valorTotal)})
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold text-amber-100 border-t border-amber-700">
                  <td colSpan={5} className="py-3 text-right quadro-titulo" data-label="Total">
                    Total vendas concluídas
                  </td>
                  <td className="py-3 text-right tabular-nums" data-label="Valor">
                    {formatCurrency(totalConcluidas)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-amber-400/60 py-2">
          Nenhuma venda concluída ainda para montar o ranking de clientes.
        </p>
      )}
    </PopupPainel>
  );
}

function TabelaCompras({
  compras,
  destaqueId,
  confirmar,
  onEditar,
  onExcluir,
  onConfirmar,
}: {
  compras: Compra[];
  destaqueId: number | null;
  confirmar: boolean;
  onEditar: (compra: Compra) => void;
  onExcluir: (id: number) => void;
  onConfirmar: (id: number) => void;
}) {
  return (
    <div className="quadro-fit">
      <div className="quadro-fit-corpo">
        <table className="w-full text-sm">
          <colgroup>
            <col style={{ width: '11%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: confirmar ? '20%' : '24%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: confirmar ? '19%' : '15%' }} />
          </colgroup>
          <thead>
            <tr className="text-amber-300 border-b border-amber-700">
              <th className="text-left py-2">Data</th>
              <th className="text-left py-2">Fornecedor</th>
              <th className="text-left py-2">Itens</th>
              <th className="text-left py-2">Pagamento</th>
              <th className="text-left py-2">Recebimento</th>
              <th className="text-right py-2">Total</th>
              <th className="text-right py-2">Ações</th>
            </tr>
          </thead>
          <tbody>
            {compras.map((c) => {
              const recebimento = recebimentoDaCompra(c);
              return (
                <tr
                  key={c.id}
                  className={`border-b border-amber-800/30 ${destaqueId === c.id ? 'bg-amber-900/30' : ''}`}
                >
                  <td className="py-2 quadro-titulo" data-label="Data">{formatDate(c.data)}</td>
                  <td className="py-2 font-medium" data-label="Fornecedor">{c.fornecedor}</td>
                  <td className="py-2 text-amber-200/90 quadro-texto" data-label="Itens">
                    {c.itens.length > 0 ? (
                      <div className="space-y-1">
                        {c.itens.map((i) => (
                          <div key={i.id}>
                            {i.nome} — {formatQuantidadeUnidade(i.quantidade, i.unidade)}
                          </div>
                        ))}
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-2" data-label="Pagamento">
                    {c.formaPagamento}{c.cartao ? ` (${c.cartao})` : ''}
                  </td>
                  <td className="py-2" data-label="Recebimento">
                    <Selo tone={recebimento === 'recebido' ? 'ok' : 'wait'}>
                      {RECEBIMENTO_COMPRA_LABEL[recebimento]}
                    </Selo>
                  </td>
                  <td className="py-2 text-right tabular-nums" data-label="Total">{formatCurrency(c.total)}</td>
                  <td className="py-2 text-right quadro-acoes" data-label="Ações">
                    <div className="flex flex-wrap justify-end gap-1">
                      {confirmar && compraAguardandoRecebimento(c) && (
                        <Btn
                          variant="primary"
                          className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight"
                          onClick={() => onConfirmar(c.id)}
                        >
                          Confirmar recebimento
                        </Btn>
                      )}
                      <Btn
                        variant="secondary"
                        className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight"
                        onClick={() => onEditar(c)}
                      >
                        Editar
                      </Btn>
                      <Btn
                        variant="danger"
                        className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight"
                        onClick={() => onExcluir(c.id)}
                      >
                        Excluir
                      </Btn>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PopupHistoricoCompras({
  compras,
  destaqueId,
  onEditar,
  onExcluir,
  onConfirmar,
  onFechar,
}: {
  compras: Compra[];
  destaqueId: number | null;
  onEditar: (compra: Compra) => void;
  onExcluir: (id: number) => void;
  onConfirmar: (id: number) => void;
  onFechar: () => void;
}) {
  return (
    <PopupPainel
      tituloId="historico-compras-titulo"
      titulo="Histórico de compras recebidas"
      descricao="Recebimento confirmado. Os itens já entraram no estoque ou no patrimônio."
      onFechar={onFechar}
    >
      {compras.length > 0 ? (
        <TabelaCompras
          compras={compras}
          destaqueId={destaqueId}
          confirmar={false}
          onEditar={onEditar}
          onExcluir={onExcluir}
          onConfirmar={onConfirmar}
        />
      ) : (
        <p className="text-amber-400/60 py-2">Nenhuma compra recebida.</p>
      )}
    </PopupPainel>
  );
}

function PopupHistoricoProducoes({
  producoes,
  destaqueId,
  onEditar,
  onExcluir,
  onFechar,
}: {
  producoes: Producao[];
  destaqueId: number | null;
  onEditar: (producao: Producao) => void;
  onExcluir: (id: number) => void;
  onFechar: () => void;
}) {
  const lista = producoes.slice().reverse();
  return (
    <PopupPainel
      tituloId="historico-producoes-titulo"
      titulo="Histórico de produções"
      descricao="Lotes já registrados. Editar ou excluir ajusta o estoque."
      onFechar={onFechar}
    >
      {lista.length > 0 ? (
        <div className="quadro-fit">
          <div className="quadro-fit-corpo">
            <table className="w-full text-sm">
              <colgroup>
                <col style={{ width: '12%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '22%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '10%' }} />
              </colgroup>
              <thead>
                <tr className="text-amber-300 border-b border-amber-700">
                  <th className="text-left py-2">Data</th>
                  <th className="text-left py-2">Lote</th>
                  <th className="text-left py-2">Produtos</th>
                  <th className="text-right py-2">Qtd</th>
                  <th className="text-right py-2">Perda</th>
                  <th className="text-right py-2">Custo</th>
                  <th className="text-right py-2">Ações</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => (
                  <tr
                    key={p.id}
                    className={`border-b border-amber-800/30 ${destaqueId === p.id ? 'bg-amber-900/30' : ''}`}
                  >
                    <td className="py-2 quadro-titulo" data-label="Data">{formatDate(p.data)}</td>
                    <td className="py-2" data-label="Lote">{p.lote}</td>
                    <td className="py-2 quadro-texto" data-label="Produtos">{rotuloProdutosProducao(p)}</td>
                    <td className="py-2 text-right" data-label="Qtd">
                      {produtosDaProducao(p)
                        .map((prod) => descreverQuantidadeFracionada(prod))
                        .join(' + ')}
                    </td>
                    <td className="py-2 text-right text-amber-300/80" data-label="Perda">
                      {p.quantidadePerdida &&
                      p.quantidadePerdida > 0 &&
                      !produtosDaProducao(p).every((prod) => ehUnidadeContagem(prod.unidade)) ? (
                        <>
                          {p.percentualPerda ?? 0}%
                          <span className="block text-xs text-amber-400/60">
                            −{formatQuantidadeUnidade(p.quantidadePerdida, unidadePerdaDaProducao(p))}
                          </span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2 text-right" data-label="Custo">
                      {formatCurrency(p.custoEstimado)}
                      {produtosDaProducao(p).length > 1 && (
                        <span className="block text-xs text-amber-400/70 font-normal">
                          {produtosDaProducao(p)
                            .map((prod) => {
                              const unitario =
                                prod.quantidade > 0 ? (prod.custoAlocado ?? 0) / prod.quantidade : 0;
                              return `${prod.nome} ${formatCurrency(unitario)}`;
                            })
                            .join(' · ')}
                        </span>
                      )}
                      {custoEnergiaProducao(p.ingredientes) > 0 && (
                        <span className="block text-xs text-amber-400/60">
                          incl. {formatCurrency(custoEnergiaProducao(p.ingredientes))} de gás
                        </span>
                      )}
                      {custoEmbalagemProducao(p.ingredientes) > 0 && (
                        <span className="block text-xs text-amber-400/60">
                          incl. {formatCurrency(custoEmbalagemProducao(p.ingredientes))} de embalagem
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right quadro-acoes" data-label="Ações">
                      <div className="flex flex-wrap justify-end gap-1">
                        <Btn variant="secondary" className="!px-2.5 !py-1.5 text-xs" onClick={() => onEditar(p)}>
                          Editar
                        </Btn>
                        <Btn variant="danger" className="!px-2.5 !py-1.5 text-xs" onClick={() => onExcluir(p.id)}>
                          Excluir
                        </Btn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-amber-400/60 py-4">Nenhuma produção registrada.</p>
      )}
    </PopupPainel>
  );
}

function PopupTotalPerdas({
  perdas,
  onFechar,
}: {
  perdas: TotalPerdaProduto[];
  onFechar: () => void;
}) {
  return (
    <PopupPainel
      tituloId="total-perdas-titulo"
      titulo="Totalização de perdas por produto"
      descricao="Soma das perdas de peso por produto, nos lotes que registram perda."
      onFechar={onFechar}
    >
      {perdas.length > 0 ? (
        <div className="quadro-fit">
          <div className="quadro-fit-corpo">
            <table className="w-full text-sm">
              <colgroup>
                <col style={{ width: '22%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '16%' }} />
              </colgroup>
              <thead>
                <tr className="text-amber-300 border-b border-amber-700">
                  <th className="text-left py-2">Produto</th>
                  <th className="text-right py-2">Lançamentos</th>
                  <th className="text-right py-2">Entrada total</th>
                  <th className="text-right py-2">Saída total</th>
                  <th className="text-right py-2">Perda total</th>
                  <th className="text-right py-2">Perda média</th>
                </tr>
              </thead>
              <tbody>
                {perdas.map((item) => (
                  <tr key={`${item.produto}-${item.unidade}`} className="border-b border-amber-800/30">
                    <td className="py-2 font-medium quadro-titulo" data-label="Produto">{item.produto}</td>
                    <td className="py-2 text-right" data-label="Lançamentos">{item.lancamentos}</td>
                    <td className="py-2 text-right tabular-nums" data-label="Entrada total">
                      {formatQuantidadeUnidade(item.entradaTotal, item.unidade)}
                    </td>
                    <td className="py-2 text-right tabular-nums" data-label="Saída total">
                      {formatQuantidadeUnidade(item.saidaTotal, item.unidade)}
                    </td>
                    <td className="py-2 text-right text-amber-300/80 tabular-nums" data-label="Perda total">
                      −{formatQuantidadeUnidade(item.perdaTotal, item.unidade)}
                    </td>
                    <td className="py-2 text-right tabular-nums" data-label="Perda média">
                      {item.perdaPercentualMedia}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-amber-400/60 py-2">
          Nenhuma perda registrada ainda. Lance matéria-prima e produto gerado para o sistema calcular.
        </p>
      )}
    </PopupPainel>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="text-amber-200/80 text-sm mb-1 block">{label}</span>
      {children}
    </label>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label}>
      <input type="date" className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

const inputCls =
  'w-full min-h-[44px] bg-[#2c2118] border border-amber-700/60 rounded-xl px-3 py-2.5 text-base sm:text-sm text-white focus:outline-none focus:border-amber-500';

function PopupEmprestimoCompra({
  emprestimo,
  parcelas,
  dataPagamento,
  origem,
  banco,
  bancos,
  onDataPagamento,
  onOrigem,
  onBanco,
  onQuitar,
  onFechar,
}: {
  emprestimo: EmprestimoCartao;
  parcelas: ParcelaEmprestimoDetalhe[];
  dataPagamento: string;
  origem: OrigemQuitacaoCartao;
  banco: string;
  bancos: BancoModel[];
  onDataPagamento: (data: string) => void;
  onOrigem: (origem: OrigemQuitacaoCartao) => void;
  onBanco: (banco: string) => void;
  onQuitar: (indice: number) => void;
  onFechar: () => void;
}) {
  const fecharRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    fecharRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onFechar]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4 safe-bottom"
      onClick={onFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="emprestimo-compra-titulo"
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-amber-600/50 bg-[#3a2c22] p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="emprestimo-compra-titulo" className="text-xl font-bold text-amber-50">
          {emprestimo.fornecedor}
        </h3>
        <p className="text-amber-300 text-sm mt-1">{emprestimo.cartao}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-amber-400/80">Data</dt>
            <dd className="text-amber-50 font-medium">{formatDate(emprestimo.data)}</dd>
          </div>
          <div>
            <dt className="text-amber-400/80">Valor</dt>
            <dd className="text-amber-50 font-medium">{formatCurrency(emprestimo.total)}</dd>
          </div>
          <div>
            <dt className="text-amber-400/80">Parcelas</dt>
            <dd className="text-amber-50 font-medium">{emprestimo.parcelas}</dd>
          </div>
          <div>
            <dt className="text-amber-400/80">Valor pendente</dt>
            <dd className="text-amber-50 font-medium">{formatCurrency(emprestimo.saldo)}</dd>
          </div>
        </dl>
        <ul className="mt-4 space-y-2">
          {parcelas.map((parcela) => (
            <li
              key={parcela.indice}
              className="rounded-xl border border-amber-700/40 bg-amber-950/40 px-3 py-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-amber-50 font-medium">
                    {parcela.mes ? formatMesAno(parcela.mes) : `Parcela ${parcela.indice + 1}`}
                  </p>
                  <p className="text-sm text-amber-200/80">
                    Parcela {formatCurrency(parcela.valor)}
                    {parcela.pendente > 0
                      ? ` · pendente ${formatCurrency(parcela.pendente)}`
                      : ' · paga'}
                  </p>
                </div>
                {parcela.pendente > 0 ? (
                  <Btn variant="secondary" onClick={() => onQuitar(parcela.indice)}>
                    Quitar
                  </Btn>
                ) : (
                  <Selo tone="ok">Paga</Selo>
                )}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <DateField label="Data do pagamento" value={dataPagamento} onChange={onDataPagamento} />
          <Field label="Pagar de">
            <select
              className={inputCls}
              value={origem}
              onChange={(e) => onOrigem(e.target.value as OrigemQuitacaoCartao)}
            >
              <option value="banco">Banco</option>
              <option value="caixa">Caixa</option>
            </select>
          </Field>
          {origem === 'banco' && (
            <Field label="Banco">
              <select
                className={inputCls}
                value={banco || bancos[0]?.nome || ''}
                onChange={(e) => onBanco(e.target.value)}
              >
                {bancos.map((b) => (
                  <option key={b.id} value={b.nome}>
                    {b.nome}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        <div className="mt-5 flex justify-end">
          <button
            ref={fecharRef}
            type="button"
            onClick={onFechar}
            className="touch-target inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium transition-colors bg-amber-900/60 hover:bg-amber-800 text-amber-100 border border-amber-700"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const chocolateBgStyle: React.CSSProperties = {
  backgroundImage: `linear-gradient(rgba(44, 33, 24, 0.55), rgba(44, 33, 24, 0.65)), url('${basePath}/chocolate-bg.jpeg')`,
};

export default function ChocoGest() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [hydrated, setHydrated] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Forms
  const [novoItem, setNovoItem] = useState({ ...ITEM_ESTOQUE_FORM_INICIAL });
  const [estoqueEditandoId, setEstoqueEditandoId] = useState<number | null>(null);
  const [alertaEstoqueForm, setAlertaEstoqueForm] = useState({ ...ALERTA_ESTOQUE_FORM_INICIAL });
  const [alertaEditandoId, setAlertaEditandoId] = useState<number | null>(null);
  const [alertaOcultoAssinatura, setAlertaOcultoAssinatura] = useState<string | null>(null);
  const [novaCompra, setNovaCompra] = useState({ ...COMPRA_FORM_INICIAL });
  const [compraEditandoId, setCompraEditandoId] = useState<number | null>(null);
  const [itemCompra, setItemCompra] = useState({
    nome: '',
    tipo: 'MateriaPrima' as TipoItem,
    quantidade: 1,
    unidade: 'kg',
    valorUnit: 0,
  });
  const [novaVenda, setNovaVenda] = useState({ ...VENDA_FORM_INICIAL });
  const [vendaEditandoId, setVendaEditandoId] = useState<number | null>(null);
  const [painelVendas, setPainelVendas] = useState<null | 'historico' | 'produtos' | 'clientes'>(null);
  const fecharPainelVendas = useCallback(() => setPainelVendas(null), []);
  const [historicoComprasAberto, setHistoricoComprasAberto] = useState(false);
  const fecharHistoricoCompras = useCallback(() => setHistoricoComprasAberto(false), []);
  const [painelProducao, setPainelProducao] = useState<null | 'historico' | 'perdas'>(null);
  const fecharPainelProducao = useCallback(() => setPainelProducao(null), []);
  const [clienteFoco, setClienteFoco] = useState(false);
  const clienteCampoRef = useRef<HTMLDivElement>(null);
  const [itemVenda, setItemVenda] = useState({
    nome: '',
    quantidade: 1,
    valorUnit: 0,
  });
  const [novaProducao, setNovaProducao] = useState({ ...PRODUCAO_FORM_INICIAL });
  const [producaoEditandoId, setProducaoEditandoId] = useState<number | null>(null);
  const [produtoSaidaFoco, setProdutoSaidaFoco] = useState<number | null>(null);
  const [ingredienteForm, setIngredienteForm] = useState({ nome: '', quantidade: 0, valorUnit: 0 });
  const [novoCartao, setNovoCartao] = useState({ nome: '', limite: 0 });
  const [cotacaoDolar, setCotacaoDolar] = useState(0);
  const [novaQuitacao, setNovaQuitacao] = useState({ ...QUITACAO_FORM_INICIAL });
  const [emprestimoAbertoId, setEmprestimoAbertoId] = useState<number | null>(null);
  const [novoPatrimonio, setNovoPatrimonio] = useState({
    nome: '',
    categoria: 'Equipamento',
    dataAquisicao: todayISO(),
    valorAquisicao: 0,
    valorAtual: 0,
    depreciacaoAnual: 10,
    observacoes: '',
  });
  const [movCaixa, setMovCaixa] = useState({ ...MOV_CAIXA_FORM_INICIAL });
  const [movCaixaEditandoId, setMovCaixaEditandoId] = useState<number | null>(null);
  const [movBanco, setMovBanco] = useState({ ...MOV_BANCO_FORM_INICIAL });
  const [movBancoEditandoId, setMovBancoEditandoId] = useState<number | null>(null);
  const [novoBanco, setNovoBanco] = useState({ nome: '', agencia: '', conta: '' });
  const [margemLucro, setMargemLucro] = useState(40);
  const [produtoPreco, setProdutoPreco] = useState('');
  const [dataPreco, setDataPreco] = useState(todayISO());

  useEffect(() => {
    const loaded = loadAppData();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hidratação única do localStorage no mount
    setData(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAppData(data);
  }, [data, hydrated]);

  useEffect(() => {
    if (!clienteFoco) return;
    const fechar = (event: PointerEvent) => {
      const alvo = event.target;
      if (alvo instanceof Node && clienteCampoRef.current?.contains(alvo)) return;
      setClienteFoco(false);
    };
    document.addEventListener('pointerdown', fechar);
    return () => document.removeEventListener('pointerdown', fechar);
  }, [clienteFoco]);

  const update = useCallback((fn: (prev: AppData) => AppData) => setData(fn), []);

  const resumoPerdaProducao = useMemo(
    () =>
      calcularPerdaProducao({
        ingredientes: novaProducao.ingredientes,
        produtos: novaProducao.produtos,
      }),
    [novaProducao.ingredientes, novaProducao.produtos]
  );

  const catalogoProdutosProducao = useMemo(() => {
    const map = new Map<string, string>();
    for (const nome of produtosDaCadeia()) {
      map.set(nome.toLowerCase(), nome);
    }
    for (const nome of catalogoNomesProdutos(data.producoes)) {
      const key = nome.toLowerCase();
      if (!map.has(key)) map.set(key, nome);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [data.producoes]);

  const totalPerdasPorProduto = useMemo(
    () => totalizarPerdasPorProduto(data.producoes),
    [data.producoes]
  );

  const produtosParaVenda = useMemo(
    () => catalogoProdutosProduzidos(data.producoes, data.estoque),
    [data.producoes, data.estoque]
  );

  const catalogoItensCompra = useMemo(
    () => catalogoItensLancados(data.compras, data.estoque),
    [data.compras, data.estoque]
  );
  const emprestimosCartao = useMemo(
    () => listarEmprestimosCartao(data.compras, data.quitacoesCartao, data.cartoes),
    [data.compras, data.quitacoesCartao, data.cartoes]
  );
  const emprestimoAberto = emprestimosCartao.find((e) => e.compraId === emprestimoAbertoId) ?? null;
  const parcelasEmprestimoAberto = useMemo(() => {
    if (emprestimoAbertoId == null) return [];
    const compra = data.compras.find((c) => c.id === emprestimoAbertoId);
    if (!compra) return [];
    return detalharParcelasEmprestimo(
      compra.data,
      compra.total,
      compra.parcelas,
      data.quitacoesCartao,
      compra.id
    );
  }, [emprestimoAbertoId, data.compras, data.quitacoesCartao]);
  const parcelasMensais = useMemo(
    () => calcularParcelasEmAberto(data.compras, data.quitacoesCartao, data.cartoes),
    [data.compras, data.quitacoesCartao, data.cartoes]
  );
  const mesesParcelas = useMemo(() => mesesComParcelas(parcelasMensais), [parcelasMensais]);
  const cartoesExibicao = useMemo(
    () => cartoesParaExibicao(data.cartoes, parcelasMensais),
    [data.cartoes, parcelasMensais]
  );
  const emprestimosAbertos = useMemo(
    () => emprestimosCartao.filter((e) => e.status !== 'quitado'),
    [emprestimosCartao]
  );
  const quitacoesOrdenadas = useMemo(
    () =>
      [...data.quitacoesCartao].sort(
        (a, b) => b.data.localeCompare(a.data) || b.id - a.id
      ),
    [data.quitacoesCartao]
  );
  const mesAtual = mesAtualISO();
  const ingredientesDisponiveis = useMemo(
    () => ingredientesProducaoDisponiveis(data.estoque, data.producoes),
    [data.estoque, data.producoes]
  );
  const primeiroProdutoNome =
    novaProducao.produtos.find((p) => p.nome.trim())?.nome.trim() ?? '';
  const ingredientesSugeridos = useMemo(
    () => ingredientesSugeridosPara(primeiroProdutoNome),
    [primeiroProdutoNome]
  );
  const coprodutosDoLote = useMemo(
    () =>
      coprodutosSugeridosParaIngredientes(
        ingredientesMassaProducao(novaProducao.ingredientes).map((i) => i.nome)
      ),
    [novaProducao.ingredientes]
  );
  const custoMassaForm = useMemo(
    () => custoMassaProducao(novaProducao.ingredientes),
    [novaProducao.ingredientes]
  );
  const custoGasForm = useMemo(
    () => custoEnergiaProducao(novaProducao.ingredientes),
    [novaProducao.ingredientes]
  );
  const custoEmbalagemForm = useMemo(
    () => custoEmbalagemProducao(novaProducao.ingredientes),
    [novaProducao.ingredientes]
  );
  const custosSaidaForm = useMemo(() => {
    const produtos = novaProducao.produtos
      .filter((p) => p.nome.trim() && p.quantidade > 0)
      .map((p) => ({
        nome: p.nome.trim(),
        quantidade: p.quantidade,
        unidade: produtoFormEmUnidade(p) ? UNIDADE_FRACIONADA : (p.unidade || 'kg').trim() || 'kg',
      }));
    if (!produtos.some((p) => produtoMantemCustoSemPerda(p.nome))) return [];
    const custo = custoMassaForm + custoGasForm + custoEmbalagemForm;
    return alocarCustoEntreProdutos(custo, produtos, { ingredientes: novaProducao.ingredientes });
  }, [novaProducao.produtos, novaProducao.ingredientes, custoMassaForm, custoGasForm, custoEmbalagemForm]);
  const custoMassaUnitarioForm = useMemo(
    () => custoUnitarioMassaProducao(novaProducao.ingredientes),
    [novaProducao.ingredientes]
  );

  // --- Handlers ---
  const resetFormEstoque = () => {
    setNovoItem({ ...ITEM_ESTOQUE_FORM_INICIAL, data: todayISO() });
    setEstoqueEditandoId(null);
  };

  const editarItemEstoque = (item: EstoqueItem) => {
    setNovoItem({
      nome: item.nome,
      tipo: item.tipo,
      quantidade: item.quantidade,
      unidade: item.unidade,
      valorUnit: item.valorUnit,
      data: normalizeDateISO(item.data ?? todayISO()),
    });
    setEstoqueEditandoId(item.id);
  };

  const cancelarEdicaoEstoque = () => {
    resetFormEstoque();
  };

  const salvarItemEstoque = () => {
    if (!novoItem.nome.trim()) return alert('Informe o nome do item.');
    if (novoItem.quantidade <= 0) return alert('Informe uma quantidade maior que zero.');
    if (novoItem.valorUnit < 0) return alert('O valor unitário não pode ser negativo.');

    const dataOperacao = normalizeDateISO(novoItem.data);
    const editando = estoqueEditandoId !== null;
    const nome = novoItem.nome.trim();
    const tipo = tipoEstoqueCadeia(nome, novoItem.tipo);

    update((prev) => {
      if (editando) {
        return {
          ...prev,
          estoque: prev.estoque.map((e) =>
            e.id === estoqueEditandoId
              ? {
                  ...e,
                  nome,
                  tipo,
                  quantidade: arredondarQuantidade(novoItem.quantidade),
                  unidade: novoItem.unidade,
                  valorUnit: novoItem.valorUnit,
                  data: dataOperacao,
                }
              : e
          ),
        };
      }

      return {
        ...prev,
        estoque: [
          ...prev.estoque,
          {
            id: nextId(prev.estoque),
            ...novoItem,
            nome,
            tipo,
            quantidade: arredondarQuantidade(novoItem.quantidade),
            data: dataOperacao,
          },
        ],
      };
    });

    resetFormEstoque();
    alert(editando ? 'Lançamento atualizado com sucesso!' : 'Item adicionado ao estoque!');
  };

  const removerItemEstoque = (id: number) => {
    if (!confirm('Remover este item do estoque?')) return;
    update((prev) => ({ ...prev, estoque: prev.estoque.filter((e) => e.id !== id) }));
    if (estoqueEditandoId === id) {
      resetFormEstoque();
    }
  };

  const resetFormAlertaEstoque = () => {
    setAlertaEstoqueForm({ ...ALERTA_ESTOQUE_FORM_INICIAL });
    setAlertaEditandoId(null);
  };

  const preencherAlertaEstoque = (
    nome: string,
    conhecido?: { tipo: TipoItem; unidade: string }
  ) => {
    setAlertaEstoqueForm((prev) => ({
      ...prev,
      nome,
      tipo: tipoEstoqueCadeia(nome, conhecido?.tipo ?? prev.tipo),
      unidade: conhecido?.unidade ?? prev.unidade,
    }));
  };

  const editarAlertaEstoque = (item: SituacaoEstoqueMinimo) => {
    setAlertaEstoqueForm({
      nome: item.nome,
      tipo: item.tipo,
      unidade: item.unidade,
      minimo: item.minimo,
    });
    setAlertaEditandoId(item.id);
  };

  const salvarAlertaEstoque = () => {
    const nome = alertaEstoqueForm.nome.trim();
    if (!nome) return alert('Informe o item do estoque mínimo.');
    const minimo = arredondarQuantidade(alertaEstoqueForm.minimo);
    if (!(minimo > 0)) return alert('Informe uma quantidade mínima maior que zero.');

    const tipo = tipoEstoqueCadeia(nome, alertaEstoqueForm.tipo);
    const unidade = alertaEstoqueForm.unidade.trim() || 'un';
    const chave = nome.toLowerCase();

    update((prev) => {
      const lista = prev.alertasEstoque ?? [];
      const atual = lista.find((alerta) => alerta.nome.toLowerCase() === chave);
      const id = alertaEditandoId ?? atual?.id ?? nextId(lista);
      const restantes = lista.filter(
        (alerta) => alerta.id !== id && alerta.nome.toLowerCase() !== chave
      );
      return {
        ...prev,
        alertasEstoque: [...restantes, { id, nome, tipo, unidade, minimo }],
      };
    });
    resetFormAlertaEstoque();
  };

  const removerAlertaEstoque = (id: number) => {
    if (!confirm('Remover este estoque mínimo?')) return;
    update((prev) => ({
      ...prev,
      alertasEstoque: (prev.alertasEstoque ?? []).filter((alerta) => alerta.id !== id),
    }));
    if (alertaEditandoId === id) resetFormAlertaEstoque();
  };

  const preencherItemCompra = (nome: string) => {
    const item = catalogoItensCompra.find((i) => i.nome.toLowerCase() === nome.toLowerCase());
    if (item) {
      setItemCompra({
        nome: item.nome,
        tipo: tipoEstoqueCadeia(item.nome, item.tipo),
        quantidade: itemCompra.quantidade || 1,
        unidade: item.unidade,
        valorUnit: item.valorUnit,
      });
      return;
    }
    setItemCompra({
      ...itemCompra,
      nome,
      tipo: tipoEstoqueCadeia(nome, itemCompra.tipo),
    });
  };

  const adicionarItemCompra = () => {
    if (!itemCompra.nome.trim()) {
      return alert('Informe o nome do item antes de adicionar.');
    }
    setNovaCompra((p) => {
      const nome = itemCompra.nome.trim();
      const item: ItemMovimentacao = {
        id: nextId(p.itens),
        ...itemCompra,
        nome,
        tipo: tipoEstoqueCadeia(nome, itemCompra.tipo),
        quantidade: arredondarQuantidade(itemCompra.quantidade),
      };
      return { ...p, itens: [...p.itens, item] };
    });
    setItemCompra({ nome: '', tipo: 'MateriaPrima', quantidade: 1, unidade: 'kg', valorUnit: 0 });
  };

  const removerItemCompraLista = (id: number) => {
    setNovaCompra((p) => ({ ...p, itens: p.itens.filter((i) => i.id !== id) }));
  };

  const resetFormCompra = () => {
    setNovaCompra({
      ...COMPRA_FORM_INICIAL,
      data: todayISO(),
      cartaoId: data.cartoes[0]?.id ?? COMPRA_FORM_INICIAL.cartaoId,
    });
    setItemCompra({ nome: '', tipo: 'MateriaPrima', quantidade: 1, unidade: 'kg', valorUnit: 0 });
    setCompraEditandoId(null);
  };

  const cancelarEdicaoCompra = () => {
    resetFormCompra();
  };

  const editarCompra = (compra: Compra) => {
    const cartao =
      data.cartoes.find((c) => nomesCartaoIguais(c.nome, compra.cartao)) ??
      resolverCartaoPorId(data.cartoes, novaCompra.cartaoId);
    setNovaCompra({
      data: normalizeDateISO(compra.data),
      fornecedor: compra.fornecedor,
      formaPagamento: compra.formaPagamento,
      cartaoId: cartao?.id ?? data.cartoes[0]?.id ?? 1,
      parcelas: compra.parcelas,
      recebimento: recebimentoDaCompra(compra),
      itens: compra.itens.map((i) => ({ ...i })),
    });
    setCompraEditandoId(compra.id);
    setItemCompra({ nome: '', tipo: 'MateriaPrima', quantidade: 1, unidade: 'kg', valorUnit: 0 });
  };

  const removerCompra = (id: number) => {
    const compraAtual = data.compras.find((c) => c.id === id);
    const lancouEstoque = compraAtual ? compraLancaEstoque(compraAtual) : true;
    const aviso = lancouEstoque
      ? 'Remover este lançamento de compra? O estoque, patrimônio, quitações do cartão e movimentos financeiros serão ajustados.'
      : 'Remover esta compra ainda não recebida? Os movimentos financeiros e as quitações do cartão serão ajustados. O estoque não foi lançado.';
    if (!confirm(aviso)) {
      return;
    }

    update((prev) => {
      const compra = prev.compras.find((c) => c.id === id);
      if (!compra) return prev;
      let reverted = reverterEfeitosCompra(prev, compra);
      reverted = removerQuitacoesDaCompra(reverted, compra.id);
      return { ...reverted, compras: reverted.compras.filter((c) => c.id !== id) };
    });

    if (compraEditandoId === id) {
      resetFormCompra();
    }
  };

  const aplicarEfeitosCompra = (prev: AppData, compra: Compra, dataOperacao: string) => {
    const { movCaixa, movBanco } = aplicarMovimentoCompra(
      prev.movimentosCaixa,
      prev.movimentosBanco,
      compra,
      compra.total,
      dataOperacao,
      prev.bancos[0]?.nome
    );

    return aplicarLancamentoFisicoCompra(
      { ...prev, movimentosCaixa: movCaixa, movimentosBanco: movBanco },
      compra,
      dataOperacao
    );
  };

  const registrarCompra = () => {
    const fornecedor = novaCompra.fornecedor.trim();
    const itens: ItemMovimentacao[] = novaCompra.itens.map((i) => ({
      ...i,
      tipo: tipoEstoqueCadeia(i.nome, i.tipo),
    }));

    if (itemCompra.nome.trim()) {
      const nome = itemCompra.nome.trim();
      itens.push({
        id: nextId(itens),
        ...itemCompra,
        nome,
        tipo: tipoEstoqueCadeia(nome, itemCompra.tipo),
      });
    }

    if (!fornecedor) {
      return alert('Informe o nome do fornecedor.');
    }
    if (itens.length === 0) {
      return alert(
        'Adicione pelo menos um item à compra.\n\nPreencha Nome, Qtd e Valor abaixo — o item será incluído ao clicar em "Registrar Compra" ou em "+ Item".'
      );
    }

    const total = sumBy(itens, (i) => i.quantidade * i.valorUnit);
    const pagamentoCartao = isPagamentoCartao(novaCompra.formaPagamento);
    if (pagamentoCartao && data.cartoes.length === 0) {
      return alert('Cadastre um cartão na aba Cartões antes de registrar a compra no cartão.');
    }
    const cartao = pagamentoCartao ? resolverCartaoPorId(data.cartoes, novaCompra.cartaoId) : undefined;
    if (pagamentoCartao && !cartao) {
      return alert('Selecione o cartão usado nesta compra.');
    }
    const dataOperacao = normalizeDateISO(novaCompra.data);
    const editando = compraEditandoId !== null;
    const parcelas = pagamentoCartao ? Math.max(1, Math.floor(Number(novaCompra.parcelas)) || 1) : 1;

    const compra: Compra = {
      id: editando ? compraEditandoId : nextId(data.compras),
      data: dataOperacao,
      fornecedor,
      formaPagamento: novaCompra.formaPagamento,
      cartao: pagamentoCartao ? (cartao?.nome ?? null) : null,
      parcelas,
      total,
      recebimento: novaCompra.recebimento,
      itens,
    };

    if (editando && pagamentoCartao) {
      const jaQuitado = totalQuitadoCompra(data.quitacoesCartao, compra.id);
      if (jaQuitado > arredondarDinheiro(total) + 0.009) {
        return alert(
          `Não é possível reduzir o total abaixo do já quitado (${formatCurrency(jaQuitado)}). Estorne quitações na aba Cartões.`
        );
      }
    }

    const antigaEdicao = editando ? data.compras.find((c) => c.id === compraEditandoId) : undefined;
    if (
      antigaEdicao &&
      compraLancaEstoque(antigaEdicao) &&
      !compraLancaEstoque(compra) &&
      !confirm(
        'Esta compra já lançou estoque. Voltar para A receber retira esses itens do estoque. Continuar?'
      )
    ) {
      return;
    }

    update((prev) => {
      if (editando) {
        const antiga = prev.compras.find((c) => c.id === compraEditandoId);
        if (!antiga) return prev;

        let state = reverterEfeitosCompra(prev, antiga);
        if (isPagamentoCartao(antiga.formaPagamento) && !pagamentoCartao) {
          state = removerQuitacoesDaCompra(state, antiga.id);
        }
        state = aplicarEfeitosCompra(state, compra, dataOperacao);

        return {
          ...state,
          compras: state.compras.map((c) => (c.id === compraEditandoId ? compra : c)),
        };
      }

      const state = aplicarEfeitosCompra(prev, compra, dataOperacao);
      return { ...state, compras: [...state.compras, compra] };
    });

    const qtdEquipamento = itens.filter((i) => i.tipo === 'Equipamento').length;
    const aguardando = !compraLancaEstoque(compra);

    resetFormCompra();
    if (editando) {
      alert(
        aguardando
          ? 'Compra atualizada. O estoque entra quando você confirmar o recebimento.'
          : 'Compra atualizada com sucesso!'
      );
      return;
    }
    if (aguardando) {
      alert(
        pagamentoCartao
          ? 'Compra lançada como empréstimo no cartão. O estoque entra quando você confirmar o recebimento.'
          : 'Compra registrada. O pagamento foi lançado. O estoque entra quando você confirmar o recebimento.'
      );
      return;
    }
    alert(
      pagamentoCartao
        ? 'Compra lançada como empréstimo no cartão e recebida no estoque. Registre a quitação na aba Cartões quando pagar a fatura.'
        : qtdEquipamento > 0
          ? `Compra registrada! ${qtdEquipamento} equipamento(s) adicionado(s) ao Patrimônio.`
          : 'Compra registrada e lançada no estoque.'
    );
  };

  const confirmarRecebimentoCompra = (id: number) => {
    const compra = data.compras.find((c) => c.id === id);
    if (!compra || !compraAguardandoRecebimento(compra)) return;

    const temEstoque = compra.itens.some((i) => i.tipo !== 'Equipamento');
    const temEquipamento = compra.itens.some((i) => i.tipo === 'Equipamento');
    const destino =
      temEstoque && temEquipamento
        ? 'Os itens entram no estoque e o equipamento no patrimônio.'
        : temEquipamento
          ? 'O equipamento entra no patrimônio.'
          : 'Os itens entram no estoque.';
    if (!confirm(`Confirmar recebimento de ${compra.fornecedor}? ${destino}`)) return;

    if (compraEditandoId === id) {
      setNovaCompra((p) => ({ ...p, recebimento: 'recebido' }));
    }

    update((prev) => {
      const atual = prev.compras.find((c) => c.id === id);
      if (!atual || !compraAguardandoRecebimento(atual)) return prev;
      const confirmada = compraAposConfirmarRecebimento(atual);
      return aplicarLancamentoFisicoCompra(
        {
          ...prev,
          compras: prev.compras.map((c) => (c.id === id ? confirmada : c)),
        },
        confirmada,
        confirmada.data
      );
    });

    alert(
      temEquipamento && !temEstoque
        ? 'Recebimento confirmado. Equipamento lançado no patrimônio.'
        : 'Recebimento confirmado. Lançamento feito no estoque.'
    );
  };

  const resolverValorUnitarioVenda = (nome: string, precoInformado: number, custoUnitario: number) => {
    if (precoInformado > 0) return precoInformado;
    return precoUnitarioParaVenda(data.precosGerados, nome, custoUnitario).valor;
  };

  const adicionarItemVenda = () => {
    const saldo = catalogoProdutosProduzidos(data.producoes, data.estoque).find(
      (e) => e.nome.toLowerCase() === itemVenda.nome.toLowerCase()
    );
    if (!saldo) return alert('Selecione um produto produzido com saldo disponível.');
    if (itemVenda.quantidade <= 0) return alert('Informe uma quantidade válida.');

    // Já no formulário + reservas de outras vendas pendentes
    const qtdJaNoForm = novaVenda.itens
      .filter((i) => i.nome.toLowerCase() === saldo.nome.toLowerCase())
      .reduce((acc, i) => acc + i.quantidade, 0);
    const livre = saldoLivreParaVenda(data.estoque, data.vendas, saldo.nome, vendaEditandoId);
    const disponivel = Math.max(0, livre - qtdJaNoForm);

    if (itemVenda.quantidade > disponivel) {
      return alert(
        `Quantidade indisponível para "${saldo.nome}". ` +
          `Saldo livre: ${formatQuantidadeUnidade(disponivel, saldo.unidade)} ` +
          `(estoque ${formatQuantidade(saldo.quantidade)}${qtdJaNoForm > 0 ? `, já no pedido ${formatQuantidade(qtdJaNoForm)}` : ''}). ` +
          `Considere as reservas de vendas pendentes.`
      );
    }
    const valorUnit = resolverValorUnitarioVenda(saldo.nome, itemVenda.valorUnit, saldo.valorUnit);
    if (valorUnit <= 0) {
      return alert(
        `Informe o preço de venda ou registre "${saldo.nome}" na aba Precificação antes de vender.`
      );
    }
    const item: ItemMovimentacao = {
      id: nextId(novaVenda.itens),
      nome: saldo.nome,
      tipo: saldo.tipo,
      quantidade: arredondarQuantidade(itemVenda.quantidade),
      unidade: saldo.unidade,
      valorUnit,
    };
    setNovaVenda((p) => ({ ...p, itens: [...p.itens, item] }));
    setItemVenda({ nome: '', quantidade: 1, valorUnit: 0 });
  };

  const removerItemVendaLista = (id: number) => {
    setNovaVenda((p) => ({ ...p, itens: p.itens.filter((i) => i.id !== id) }));
  };

  const resetFormVenda = () => {
    setNovaVenda({ ...VENDA_FORM_INICIAL, data: todayISO() });
    setItemVenda({ nome: '', quantidade: 1, valorUnit: 0 });
    setVendaEditandoId(null);
  };

  const cancelarEdicaoVenda = () => {
    resetFormVenda();
  };

  const editarVenda = (venda: Venda) => {
    setNovaVenda({
      data: normalizeDateISO(venda.data),
      cliente: venda.cliente,
      formaPagamento: venda.formaPagamento,
      status: venda.status ?? 'concluida',
      entrega: entregaDaVenda(venda),
      pago: pagoDaVenda(venda),
      descontoTipo: venda.descontoTipo ?? '',
      desconto: venda.desconto ?? 0,
      itens: venda.itens.map((i) => ({ ...i })),
    });
    setVendaEditandoId(venda.id);
    setItemVenda({ nome: '', quantidade: 1, valorUnit: 0 });
  };

  const removerVenda = (id: number) => {
    if (
      !confirm(
        'Remover este lançamento de venda? O estoque e os movimentos financeiros serão ajustados.'
      )
    ) {
      return;
    }

    update((prev) => {
      const venda = prev.vendas.find((v) => v.id === id);
      if (!venda) return prev;
      const reverted = reverterEfeitosVenda(prev, venda);
      return { ...reverted, vendas: reverted.vendas.filter((v) => v.id !== id) };
    });

    if (vendaEditandoId === id) {
      resetFormVenda();
    }
  };

  const registrarVenda = () => {
    if (!novaVenda.cliente.trim() || novaVenda.itens.length === 0) {
      return alert('Preencha cliente e adicione itens.');
    }
    const descontoTipo = novaVenda.descontoTipo || undefined;
    const descontoInformado = descontoTipo ? Math.max(0, Number(novaVenda.desconto) || 0) : 0;
    const subtotal = subtotalItensVenda(novaVenda.itens);
    if (descontoTipo === 'percentual' && descontoInformado > 100) {
      return alert('O desconto percentual não pode ser maior que 100%.');
    }
    if (descontoTipo === 'valor' && descontoInformado > subtotal) {
      return alert('O desconto em valor não pode ser maior que o subtotal dos itens.');
    }
    const temDesconto = Boolean(descontoTipo && descontoInformado > 0);
    const total = totalLiquidoVenda(novaVenda.itens, descontoTipo, descontoInformado);
    const dataOperacao = normalizeDateISO(novaVenda.data);
    const editando = vendaEditandoId !== null;
    const antiga = editando ? data.vendas.find((v) => v.id === vendaEditandoId) : undefined;
    const status = statusPermitidoVenda(
      { entrega: novaVenda.entrega, pago: novaVenda.pago, status: novaVenda.status },
      novaVenda.status,
      Boolean(antiga && isVendaConcluida(antiga))
    );
    const forcouPendente = novaVenda.status === 'concluida' && status !== 'concluida';

    const venda: Venda = {
      id: editando ? vendaEditandoId : nextId(data.vendas),
      data: dataOperacao,
      cliente: novaVenda.cliente.trim(),
      formaPagamento: novaVenda.formaPagamento,
      status,
      entrega: novaVenda.entrega,
      pago: novaVenda.pago,
      total,
      ...(temDesconto ? { descontoTipo, desconto: descontoInformado } : {}),
      itens: novaVenda.itens,
    };

    let estoqueBase = data.estoque;
    if (antiga?.estoqueBaixado) {
      estoqueBase = reverterEfeitosVenda(data, antiga).estoque;
    }
    if (vendaBaixaEstoque(venda)) {
      const erro = validarEstoqueVenda(estoqueBase, venda);
      if (erro) return alert(erro);
    } else {
      const erroReserva = validarReservaVendaPendente(
        estoqueBase,
        data.vendas,
        venda,
        editando ? vendaEditandoId : null
      );
      if (erroReserva) return alert(erroReserva);
    }

    update((prev) => {
      if (editando) {
        const antiga = prev.vendas.find((v) => v.id === vendaEditandoId);
        if (!antiga) return prev;

        let state = reverterEfeitosVenda(prev, antiga);
        state = {
          ...state,
          vendas: state.vendas.map((v) => (v.id === vendaEditandoId ? venda : v)),
        };
        return aplicarEfeitosVenda(state, venda, dataOperacao);
      }

      return aplicarEfeitosVenda({ ...prev, vendas: [...prev.vendas, venda] }, venda, dataOperacao);
    });

    resetFormVenda();
    const motivo = forcouPendente ? motivoImpedeConclusao(venda) : null;
    const extra =
      motivo && editando
        ? ` ${motivo} A venda permanece na Relação de vendas pendentes.`
        : '';
    alert((editando ? 'Venda atualizada com sucesso!' : mensagemVendaRegistrada(venda)) + extra);
  };

  const concluirVenda = (id: number) => {
    const venda = data.vendas.find((v) => v.id === id);
    if (!venda || isVendaConcluida(venda)) return;

    const motivo = motivoImpedeConclusao(venda);
    if (motivo) {
      return alert(
        `Não é possível concluir esta venda. ${motivo} Ela permanece na Relação de vendas pendentes.`
      );
    }

    const vendaConcluida: Venda = { ...venda, status: 'concluida' };
    const vaiBaixar = vendaBaixaEstoque(vendaConcluida) && venda.estoqueBaixado !== true;
    if (vaiBaixar) {
      const erro = validarEstoqueVenda(data.estoque, vendaConcluida);
      if (erro) return alert(erro);
    }

    if (
      !confirm(
        vaiBaixar
          ? `Concluir venda para ${venda.cliente}? O estoque será baixado.`
          : `Concluir venda para ${venda.cliente}?`
      )
    ) {
      return;
    }

    update((prev) => {
      const atual = prev.vendas.find((v) => v.id === id);
      if (!atual || isVendaConcluida(atual) || motivoImpedeConclusao(atual)) return prev;
      return aplicarAtualizacaoVenda(prev, atual, { ...atual, status: 'concluida' });
    });
  };

  const receberVenda = (id: number) => {
    const venda = data.vendas.find((v) => v.id === id);
    if (!venda || isVendaPaga(venda)) return;

    const pagaPrevista = vendaAposReceber(venda);
    const vaiConcluir = !isVendaConcluida(venda) && isVendaConcluida(pagaPrevista);
    const vaiBaixar = vendaBaixaEstoque(pagaPrevista) && venda.estoqueBaixado !== true;
    if (vaiBaixar) {
      const erro = validarEstoqueVenda(data.estoque, pagaPrevista);
      if (erro) return alert(erro);
    }

    const confirmMsg = vaiConcluir
      ? vaiBaixar
        ? `Lançar recebimento de ${formatCurrency(venda.total)} (${venda.formaPagamento}) de ${venda.cliente}? A venda será concluída e o estoque será baixado.`
        : `Lançar recebimento de ${formatCurrency(venda.total)} (${venda.formaPagamento}) de ${venda.cliente}? A venda será concluída.`
      : `Lançar recebimento de ${formatCurrency(venda.total)} (${venda.formaPagamento}) de ${venda.cliente}?`;
    if (!confirm(confirmMsg)) return;

    if (vendaEditandoId === id) {
      setNovaVenda((p) => ({
        ...p,
        pago: 'pago',
        status: vaiConcluir ? 'concluida' : p.status,
      }));
    }
    update((prev) => {
      const atual = prev.vendas.find((v) => v.id === id);
      if (!atual || isVendaPaga(atual)) return prev;
      return aplicarAtualizacaoVenda(prev, atual, vendaAposReceber(atual));
    });
    alert(
      vaiConcluir
        ? 'Recebimento lançado. Venda concluída.'
        : entregaAguardandoConfirmacao(venda)
          ? 'Recebimento lançado. A venda permanece pendente até confirmar a entrega.'
          : 'Recebimento lançado.'
    );
  };

  const confirmarEntregaVenda = (id: number) => {
    const venda = data.vendas.find((v) => v.id === id);
    if (!venda || !entregaAguardandoConfirmacao(venda)) return;

    const confirmadaPrevista = vendaAposConfirmarEntrega(venda);
    const vaiConcluir = !isVendaConcluida(venda) && isVendaConcluida(confirmadaPrevista);
    const vaiBaixar = vendaBaixaEstoque(confirmadaPrevista) && venda.estoqueBaixado !== true;
    if (vaiBaixar) {
      const erro = validarEstoqueVenda(data.estoque, confirmadaPrevista);
      if (erro) return alert(erro);
    }

    const msg = vaiBaixar
      ? vaiConcluir
        ? `Confirmar entrega para ${venda.cliente}? A venda será concluída e o estoque será baixado.`
        : `Confirmar entrega para ${venda.cliente}? O estoque será baixado. A venda permanece pendente até o recebimento do pagamento.`
      : `Confirmar entrega para ${venda.cliente}?`;
    if (!confirm(msg)) return;

    if (vendaEditandoId === id) {
      setNovaVenda((p) => ({
        ...p,
        entrega: 'entregue',
        status: vaiConcluir ? 'concluida' : p.status,
      }));
    }

    update((prev) => {
      const atual = prev.vendas.find((v) => v.id === id);
      if (!atual || !entregaAguardandoConfirmacao(atual)) return prev;
      return aplicarAtualizacaoVenda(prev, atual, vendaAposConfirmarEntrega(atual));
    });
    alert(
      vaiConcluir
        ? 'Entrega confirmada. Venda concluída e estoque baixado.'
        : vaiBaixar
          ? 'Entrega confirmada. Estoque baixado. A venda permanece pendente até o recebimento do pagamento.'
          : 'Entrega confirmada.'
    );
  };

  const adicionarIngrediente = () => {
    if (!ingredienteForm.nome.trim()) {
      return alert('Selecione um ingrediente do estoque.');
    }
    const item = ingredientesDisponiveis.find((i) => i.nome === ingredienteForm.nome);
    if (!item) {
      return alert(
        'Ingrediente inválido. Selecione uma matéria-prima, produto intermediário, gás de cozinha ou embalagem com saldo no estoque.'
      );
    }
    if (ingredienteForm.quantidade <= 0) {
      return alert('Informe uma quantidade válida.');
    }
    if (ingredienteForm.quantidade > item.quantidade) {
      return alert(
        `Quantidade indisponível. Saldo de "${item.nome}": ${formatQuantidadeUnidade(item.quantidade, item.unidade)}.`
      );
    }
    setNovaProducao((p) => {
      const ingredientes = [
        ...p.ingredientes,
        {
          ...ingredienteForm,
          quantidade: arredondarQuantidade(ingredienteForm.quantidade),
          unidade: item.unidade,
          tipo: item.tipo,
        },
      ];
      const massa = ingredientesMassaProducao(ingredientes);
      const unidade = massa[0]?.unidade || p.produtos[0]?.unidade || 'kg';
      return {
        ...p,
        ingredientes,
        produtos: preencherProdutosComCoprodutos(
          p.produtos,
          massa.map((i) => i.nome),
          unidade
        ),
      };
    });
    setIngredienteForm({ nome: '', quantidade: 0, valorUnit: 0 });
  };

  const removerIngredienteLista = (idx: number) => {
    setNovaProducao((p) => ({
      ...p,
      ingredientes: p.ingredientes.filter((_, i) => i !== idx),
    }));
  };

  const atualizarProdutoSaida = (idx: number, patch: Partial<ProdutoSaidaForm>) => {
    setNovaProducao((p) => ({
      ...p,
      produtos: p.produtos.map((prod, i) => (i === idx ? { ...prod, ...patch } : prod)),
    }));
  };

  const adicionarProdutoSaida = () => {
    setNovaProducao((p) => {
      const unidade =
        p.produtos[0]?.unidade ||
        ingredientesMassaProducao(p.ingredientes)[0]?.unidade ||
        'kg';
      const linha: ProdutoSaidaForm = {
        ...PRODUTO_SAIDA_INICIAL,
        unidade,
        fracionar: p.produtos[0]?.fracionar ?? false,
      };
      return {
        ...p,
        produtos: preencherProdutosComCoprodutos(
          [...p.produtos, linha],
          ingredientesMassaProducao(p.ingredientes).map((ing) => ing.nome),
          unidade
        ),
      };
    });
  };

  const removerProdutoSaida = (idx: number) => {
    setNovaProducao((p) => ({
      ...p,
      produtos: p.produtos.length <= 1 ? [{ ...PRODUTO_SAIDA_INICIAL }] : p.produtos.filter((_, i) => i !== idx),
    }));
  };

  const resetFormProducao = () => {
    setNovaProducao({ ...PRODUCAO_FORM_INICIAL, data: todayISO() });
    setIngredienteForm({ nome: '', quantidade: 0, valorUnit: 0 });
    setProducaoEditandoId(null);
    setProdutoSaidaFoco(null);
  };

  const cancelarEdicaoProducao = () => {
    resetFormProducao();
  };

  const editarProducao = (producao: Producao) => {
    const produtos = produtosDaProducao(producao);
    setNovaProducao({
      data: normalizeDateISO(producao.data),
      lote: producao.lote,
      produtos:
        produtos.length > 0
          ? produtos.map((p) =>
              ehUnidadeContagem(p.unidade) || produtoFoiFracionado(p)
                ? {
                    nome: p.nome,
                    quantidade: p.quantidade,
                    unidade: UNIDADE_FRACIONADA,
                    fracionar: true,
                  }
                : {
                    nome: p.nome,
                    quantidade: p.quantidade,
                    unidade: p.unidade || 'kg',
                    fracionar: false,
                  }
            )
          : [{ ...PRODUTO_SAIDA_INICIAL }],
      ingredientes: producao.ingredientes.map((i) => {
        const tipo = resolverTipoIngredienteProducao(i, data.producoes);
        const saldo = saldoIngredienteProducao(data.estoque, i.nome, data.producoes, tipo);
        return { ...i, unidade: i.unidade ?? saldo?.unidade, tipo };
      }),
    });
    setProducaoEditandoId(producao.id);
    setIngredienteForm({ nome: '', quantidade: 0, valorUnit: 0 });
  };

  const removerProducao = (id: number) => {
    const producao = data.producoes.find((p) => p.id === id);
    if (!producao) return;

    if (!podeReverterProducao(data.estoque, producao)) {
      alert(formatarMensagemBloqueioProducao(producao, data.estoque, data.vendas, 'excluir'));
      if (
        !confirm(
          'Excluir apenas o registro de produção?\n\nO estoque e as vendas NÃO serão alterados. Use quando o produto já foi vendido ou consumido.'
        )
      ) {
        return;
      }

      update((prev) => ({
        ...prev,
        producoes: prev.producoes.filter((x) => x.id !== id),
      }));

      if (producaoEditandoId === id) {
        resetFormProducao();
      }
      return;
    }

    if (
      !confirm(
        'Remover este lançamento de produção? Os ingredientes serão devolvidos ao estoque e os produtos gerados serão removidos.'
      )
    ) {
      return;
    }

    update((prev) => {
      const p = prev.producoes.find((x) => x.id === id);
      if (!p) return prev;
      return {
        ...prev,
        estoque: reverterEfeitosProducao(prev.estoque, p, prev.producoes),
        producoes: prev.producoes.filter((x) => x.id !== id),
      };
    });

    if (producaoEditandoId === id) {
      resetFormProducao();
    }
  };

  const registrarProducao = () => {
    if (novaProducao.ingredientes.length === 0) {
      return alert('Preencha os ingredientes.');
    }

    const produtosMassa = novaProducao.produtos
      .map((p) => ({
        nome: p.nome.trim(),
        quantidade: arredondarQuantidade(Number(p.quantidade) || 0),
        unidade: produtoFormEmUnidade(p) ? UNIDADE_FRACIONADA : (p.unidade || 'kg').trim() || 'kg',
        fracionar: produtoFormEmUnidade(p),
      }))
      .filter((p) => p.nome.length > 0);

    if (produtosMassa.length === 0) {
      return alert('Informe pelo menos um produto gerado.');
    }
    if (produtosMassa.some((p) => p.quantidade <= 0)) {
      return alert('Informe a quantidade de cada produto gerado.');
    }

    const nomesSaida = new Set<string>();
    for (const p of produtosMassa) {
      const key = p.nome.toLowerCase();
      if (nomesSaida.has(key)) {
        return alert(`O produto "${p.nome}" está duplicado neste lote.`);
      }
      nomesSaida.add(key);
    }

    const nomesIngredientesMassa = ingredientesMassaProducao(novaProducao.ingredientes).map(
      (ing) => ing.nome
    );
    for (const produto of produtosMassa) {
      const aviso = divergenciaPercentualProduto(produto.nome, nomesIngredientesMassa);
      if (!aviso) continue;
      const seguir = confirm(
        `O ingrediente é "${aviso.ingrediente}" (${aviso.percentualIngrediente}%). O produto gerado está como "${produto.nome}" (${aviso.percentualProduto}%). Registrar mesmo assim?`
      );
      if (!seguir) return;
    }

    const editando = producaoEditandoId !== null;

    const todosEmUnidade = produtosMassa.every((p) => p.fracionar);
    const perdaCalculada = calcularPerdaProducao({
      ingredientes: novaProducao.ingredientes,
      produtos: produtosMassa,
    });
    if (!perdaCalculada) {
      if (ingredientesMassaProducao(novaProducao.ingredientes).length === 0) {
        return alert(
          'Informe a matéria-prima do lote. Gás e embalagem entram no custo, mas não substituem a matéria-prima.'
        );
      }
      if (!todosEmUnidade) {
        return alert(
          'Não foi possível calcular a perda. Use a mesma unidade na matéria-prima e nos produtos gerados em peso. Produto em unidades não entra nessa conta.'
        );
      }
    }
    if (perdaCalculada && perdaCalculada.saidaTotal > perdaCalculada.entrada) {
      return alert(
        `A quantidade produzida (${perdaCalculada.saidaTotal} ${perdaCalculada.unidade}) não pode ser maior que a matéria-prima lançada (${perdaCalculada.entrada} ${perdaCalculada.unidade}).`
      );
    }
    for (const p of produtosMassa) {
      if (p.fracionar || !perdaCalculada) continue;
      if (p.unidade.toLowerCase() !== perdaCalculada.unidade.toLowerCase()) {
        return alert(
          `A unidade de "${p.nome}" ("${p.unidade}") deve ser a mesma da matéria-prima ("${perdaCalculada.unidade}").`
        );
      }
    }

    const produtosPreenchidos: ProdutoGeradoProducao[] = produtosMassa.map((p) =>
      p.fracionar
        ? { nome: p.nome, quantidade: p.quantidade, unidade: UNIDADE_FRACIONADA }
        : { nome: p.nome, quantidade: p.quantidade, unidade: p.unidade }
    );
    if (!loteRateiaCusto(produtosPreenchidos)) {
      return alert(
        'Não dá para ratear o custo entre peso e unidades no mesmo lote. Lance só produtos em unidades ou só produtos em peso.'
      );
    }

    const custoEstimado = sumBy(
      novaProducao.ingredientes,
      (i) => i.quantidade * i.valorUnit
    );
    const producao = montarProducaoComProdutos({
      id: editando && producaoEditandoId != null ? producaoEditandoId : nextId(data.producoes),
      data: normalizeDateISO(novaProducao.data),
      lote: novaProducao.lote || `L${Date.now()}`,
      produtos: produtosPreenchidos,
      ingredientes: novaProducao.ingredientes,
      custoEstimado,
      ...(perdaCalculada && loteConsideraPerda(produtosPreenchidos)
        ? {
            quantidadePerdida: perdaCalculada.perdaQuantidade,
            percentualPerda: perdaCalculada.perdaPercentual,
          }
        : {}),
    });

    if (editando) {
      const antiga = data.producoes.find((p) => p.id === producaoEditandoId);
      if (antiga && !podeReverterProducao(data.estoque, antiga)) {
        return alert(formatarMensagemBloqueioProducao(antiga, data.estoque, data.vendas, 'editar'));
      }
    }

    let estoqueBase = data.estoque;
    if (editando) {
      const antiga = data.producoes.find((p) => p.id === producaoEditandoId);
      if (antiga) estoqueBase = reverterEfeitosProducao(estoqueBase, antiga, data.producoes);
    }

    const erroIngredientes = validarIngredientesProducao(estoqueBase, producao, data.producoes);
    if (erroIngredientes) return alert(erroIngredientes);

    for (const prod of produtosDaProducao(producao)) {
      const saldoProduto = saldoIngrediente(estoqueBase, prod.nome);
      if (
        saldoProduto &&
        saldoProduto.unidade.toLowerCase() !== prod.unidade.trim().toLowerCase()
      ) {
        return alert(
          `Unidade "${prod.unidade}" não confere com o estoque existente de "${prod.nome}" (${saldoProduto.unidade}).`
        );
      }
    }

    update((prev) => {
      if (editando) {
        const antiga = prev.producoes.find((p) => p.id === producaoEditandoId);
        if (!antiga) return prev;

        const estoque = aplicarEfeitosProducao(
          reverterEfeitosProducao(prev.estoque, antiga, prev.producoes),
          producao,
          prev.producoes
        );
        return {
          ...prev,
          estoque,
          producoes: prev.producoes.map((p) => (p.id === producaoEditandoId ? producao : p)),
        };
      }

      return {
        ...prev,
        estoque: aplicarEfeitosProducao(prev.estoque, producao, prev.producoes),
        producoes: [...prev.producoes, producao],
      };
    });

    resetFormProducao();
    alert(editando ? 'Produção atualizada com sucesso!' : 'Produção registrada!');
  };

  const adicionarCartao = () => {
    if (!novoCartao.nome.trim()) return;
    update((prev) => ({
      ...prev,
      cartoes: [...prev.cartoes, { id: nextId(prev.cartoes), ...novoCartao }],
    }));
    setNovoCartao({ nome: '', limite: 0 });
  };

  const removerCartao = (id: number) => {
    if (!confirm('Remover cartão?')) return;
    update((prev) => ({ ...prev, cartoes: prev.cartoes.filter((c) => c.id !== id) }));
  };

  const selecionarEmprestimoQuitacao = (compraId: number, saldo: number, valorParcela: number) => {
    const sugerido = valorParcela > 0 && valorParcela < saldo ? valorParcela : saldo;
    setNovaQuitacao((p) => ({
      ...p,
      compraId,
      valor: arredondarDinheiro(sugerido),
    }));
  };

  const registrarQuitacao = () => {
    const emprestimo = emprestimosCartao.find((e) => e.compraId === novaQuitacao.compraId);
    if (!emprestimo) {
      return alert('Selecione o empréstimo (compra no cartão) a quitar.');
    }
    if (emprestimo.status === 'quitado') {
      return alert('Este empréstimo já está quitado.');
    }
    const valor = arredondarDinheiro(novaQuitacao.valor);
    if (valor <= 0) {
      return alert('Informe o valor da quitação.');
    }
    if (valor > emprestimo.saldo + 0.009) {
      return alert(
        `Valor maior que o saldo do empréstimo (${formatCurrency(emprestimo.saldo)}).`
      );
    }
    if (novaQuitacao.origem === 'banco' && data.bancos.length === 0) {
      return alert('Cadastre um banco na aba Banco ou quite pelo Caixa.');
    }

    const bancoNome =
      novaQuitacao.origem === 'banco'
        ? (novaQuitacao.banco.trim() || data.bancos[0]?.nome || '')
        : undefined;
    if (novaQuitacao.origem === 'banco' && !bancoNome) {
      return alert('Selecione o banco da quitação.');
    }

    const quitacao: QuitacaoCartao = {
      id: nextId(data.quitacoesCartao),
      data: normalizeDateISO(novaQuitacao.data),
      cartao: emprestimo.cartao,
      compraId: emprestimo.compraId,
      valor,
      origem: novaQuitacao.origem,
      banco: bancoNome,
      descricao:
        novaQuitacao.descricao.trim() ||
        `Quitação ${emprestimo.cartao} — ${emprestimo.fornecedor}`,
    };

    update((prev) => {
      const state = aplicarEfeitosQuitacao(prev, quitacao);
      return {
        ...state,
        quitacoesCartao: [...state.quitacoesCartao, quitacao],
      };
    });

    setNovaQuitacao({
      ...QUITACAO_FORM_INICIAL,
      data: todayISO(),
      origem: novaQuitacao.origem,
      banco: bancoNome ?? '',
    });
    alert('Quitação registrada. O valor saiu do ' + (quitacao.origem === 'caixa' ? 'Caixa' : 'Banco') + '.');
  };

  const quitarParcelaEmprestimo = (indice: number) => {
    if (emprestimoAbertoId == null) return;
    const compra = data.compras.find((c) => c.id === emprestimoAbertoId);
    const emprestimo = emprestimosCartao.find((e) => e.compraId === emprestimoAbertoId);
    if (!compra || !emprestimo) return alert('Compra não encontrada.');
    const parcela = detalharParcelasEmprestimo(
      compra.data,
      compra.total,
      compra.parcelas,
      data.quitacoesCartao,
      compra.id
    )[indice];
    if (!parcela || parcela.pendente <= 0) {
      return alert('Esta parcela já está quitada.');
    }
    if (novaQuitacao.origem === 'banco' && data.bancos.length === 0) {
      return alert('Cadastre um banco na aba Banco ou quite pelo Caixa.');
    }
    const bancoNome =
      novaQuitacao.origem === 'banco'
        ? novaQuitacao.banco.trim() || data.bancos[0]?.nome || ''
        : undefined;
    if (novaQuitacao.origem === 'banco' && !bancoNome) {
      return alert('Selecione o banco da quitação.');
    }
    const mes = parcela.mes ? formatMesAno(parcela.mes) : '';
    const origem = novaQuitacao.origem;
    const dataPagamento = normalizeDateISO(novaQuitacao.data);

    update((prev) => {
      const atual = prev.compras.find((c) => c.id === emprestimoAbertoId);
      if (!atual) return prev;
      const ainda = detalharParcelasEmprestimo(
        atual.data,
        atual.total,
        atual.parcelas,
        prev.quitacoesCartao,
        atual.id
      )[indice];
      if (!ainda || ainda.pendente <= 0) return prev;
      const quitacao: QuitacaoCartao = {
        id: nextId(prev.quitacoesCartao),
        data: dataPagamento,
        cartao: emprestimo.cartao,
        compraId: atual.id,
        valor: ainda.pendente,
        origem,
        banco: bancoNome,
        parcelaIndice: indice,
        descricao: `Parcela ${indice + 1}/${emprestimo.parcelas}${mes ? ` (${mes})` : ''} — ${emprestimo.fornecedor}`,
      };
      const state = aplicarEfeitosQuitacao(prev, quitacao);
      return {
        ...state,
        quitacoesCartao: [...state.quitacoesCartao, quitacao],
      };
    });
    alert('Quitação registrada. O valor saiu do ' + (origem === 'caixa' ? 'Caixa' : 'Banco') + '.');
  };

  const removerQuitacao = (id: number) => {
    if (!confirm('Estornar esta quitação? O valor volta para o empréstimo e o movimento financeiro é removido.')) {
      return;
    }
    update((prev) => {
      const atual = prev.quitacoesCartao.find((q) => q.id === id);
      if (!atual) return prev;
      const state = reverterEfeitosQuitacao(prev, id);
      return {
        ...state,
        quitacoesCartao: state.quitacoesCartao.filter((q) => q.id !== id),
      };
    });
  };

  const adicionarPatrimonio = () => {
    if (!novoPatrimonio.nome.trim()) {
      return alert('Informe o nome do bem patrimonial.');
    }
    const valorAquisicao = Number(novoPatrimonio.valorAquisicao) || 0;
    const valorAtual = Number(novoPatrimonio.valorAtual) || valorAquisicao;
    if (valorAquisicao <= 0 && valorAtual <= 0) {
      return alert('Informe o valor de aquisição ou o valor atual.');
    }
    update((prev) => ({
      ...prev,
      patrimonio: [
        ...prev.patrimonio,
        {
          id: nextId(prev.patrimonio),
          ...novoPatrimonio,
          valorAquisicao: valorAquisicao || valorAtual,
          valorAtual,
        },
      ],
    }));
    setNovoPatrimonio({
      nome: '',
      categoria: 'Equipamento',
      dataAquisicao: todayISO(),
      valorAquisicao: 0,
      valorAtual: 0,
      depreciacaoAnual: 10,
      observacoes: '',
    });
  };

  const removerPatrimonio = (id: number) => {
    if (!confirm('Remover bem patrimonial?')) return;
    update((prev) => ({ ...prev, patrimonio: prev.patrimonio.filter((p) => p.id !== id) }));
  };

  const resetFormMovCaixa = () => {
    setMovCaixa({ ...MOV_CAIXA_FORM_INICIAL, data: todayISO() });
    setMovCaixaEditandoId(null);
  };

  const editarMovCaixa = (mov: MovimentoFinanceiro) => {
    if (mov.referencia) {
      return alert('Lançamentos automáticos de Compras/Vendas devem ser alterados na origem.');
    }
    setMovCaixa({
      data: normalizeDateISO(mov.data),
      descricao: mov.descricao,
      tipo: mov.tipo,
      valor: mov.valor,
      categoria: mov.categoria,
    });
    setMovCaixaEditandoId(mov.id);
  };

  const removerMovCaixa = (mov: MovimentoFinanceiro) => {
    if (mov.referencia) {
      return alert('Lançamentos automáticos de Compras/Vendas devem ser removidos na origem.');
    }
    if (!confirm('Remover este lançamento de caixa?')) return;
    update((prev) => ({
      ...prev,
      movimentosCaixa: prev.movimentosCaixa.filter((m) => m.id !== mov.id),
    }));
    if (movCaixaEditandoId === mov.id) {
      resetFormMovCaixa();
    }
  };

  const registrarMovCaixa = () => {
    if (!movCaixa.descricao.trim() || movCaixa.valor <= 0) return alert('Preencha descrição e valor.');
    const dataOperacao = normalizeDateISO(movCaixa.data);
    const editando = movCaixaEditandoId !== null;

    const movimento: Omit<MovimentoFinanceiro, 'id'> = {
      data: dataOperacao,
      descricao: movCaixa.descricao.trim(),
      tipo: movCaixa.tipo,
      valor: movCaixa.valor,
      categoria: movCaixa.categoria,
    };

    update((prev) => {
      if (editando) {
        return {
          ...prev,
          movimentosCaixa: prev.movimentosCaixa.map((m) =>
            m.id === movCaixaEditandoId ? { ...movimento, id: movCaixaEditandoId } : m
          ),
        };
      }
      return {
        ...prev,
        movimentosCaixa: registrarMovimento(prev.movimentosCaixa, movimento),
      };
    });

    resetFormMovCaixa();
    alert(editando ? 'Lançamento atualizado!' : 'Lançamento registrado!');
  };

  const resetFormMovBanco = () => {
    setMovBanco({ ...MOV_BANCO_FORM_INICIAL, data: todayISO(), bancoId: data.bancos[0]?.id ?? 1 });
    setMovBancoEditandoId(null);
  };

  const adicionarBanco = () => {
    if (!novoBanco.nome.trim()) return alert('Informe o nome do banco.');
    update((prev) => ({
      ...prev,
      bancos: [...prev.bancos, { id: nextId(prev.bancos), ...novoBanco }],
    }));
    setNovoBanco({ nome: '', agencia: '', conta: '' });
  };

  const removerBanco = (id: number) => {
    const banco = data.bancos.find((b) => b.id === id);
    if (!banco) return;
    const temMovimentos = data.movimentosBanco.some((m) => m.banco === banco.nome);
    if (temMovimentos) {
      return alert('Não é possível remover: existem lançamentos vinculados a este banco.');
    }
    if (!confirm(`Remover o banco "${banco.nome}"?`)) return;
    update((prev) => ({ ...prev, bancos: prev.bancos.filter((b) => b.id !== id) }));
    if (movBanco.bancoId === id) {
      setMovBanco((p) => ({ ...p, bancoId: data.bancos.find((b) => b.id !== id)?.id ?? 1 }));
    }
  };

  const editarMovBanco = (mov: MovimentoFinanceiro) => {
    if (mov.referencia) {
      return alert('Lançamentos automáticos de Compras/Vendas devem ser alterados na origem.');
    }
    const banco = data.bancos.find((b) => b.nome === mov.banco);
    setMovBanco({
      data: normalizeDateISO(mov.data),
      descricao: mov.descricao,
      tipo: mov.tipo,
      valor: mov.valor,
      categoria: mov.categoria,
      bancoId: banco?.id ?? data.bancos[0]?.id ?? 1,
    });
    setMovBancoEditandoId(mov.id);
  };

  const removerMovBanco = (mov: MovimentoFinanceiro) => {
    if (mov.referencia) {
      return alert('Lançamentos automáticos de Compras/Vendas devem ser removidos na origem.');
    }
    if (!confirm('Remover este lançamento bancário?')) return;
    update((prev) => ({
      ...prev,
      movimentosBanco: prev.movimentosBanco.filter((m) => m.id !== mov.id),
    }));
    if (movBancoEditandoId === mov.id) {
      resetFormMovBanco();
    }
  };

  const registrarMovBanco = () => {
    if (!movBanco.descricao.trim() || movBanco.valor <= 0) return alert('Preencha descrição e valor.');
    const banco = data.bancos.find((b) => b.id === movBanco.bancoId);
    if (!banco) return alert('Selecione um banco cadastrado.');
    const dataOperacao = normalizeDateISO(movBanco.data);
    const editando = movBancoEditandoId !== null;

    const movimento: Omit<MovimentoFinanceiro, 'id'> = {
      data: dataOperacao,
      descricao: movBanco.descricao.trim(),
      tipo: movBanco.tipo,
      valor: movBanco.valor,
      categoria: movBanco.categoria,
      banco: banco.nome,
    };

    update((prev) => {
      if (editando) {
        return {
          ...prev,
          movimentosBanco: prev.movimentosBanco.map((m) =>
            m.id === movBancoEditandoId ? { ...movimento, id: movBancoEditandoId } : m
          ),
        };
      }
      return {
        ...prev,
        movimentosBanco: registrarMovimento(prev.movimentosBanco, movimento),
      };
    });

    resetFormMovBanco();
    alert(editando ? 'Lançamento atualizado!' : 'Lançamento registrado!');
  };

  const registrarPreco = () => {
    const nome = produtoPreco.trim();
    if (!nome) {
      return alert('Selecione um produto acabado.');
    }
    const produtoInfo = produtosParaPrecificacao.find((p) => nomeProdutoIgual(p.nome, nome));
    if (!produtoInfo) {
      return alert('Produto não encontrado. Produza o item ou registre-o no estoque.');
    }
    if (margemLucro < 0) {
      return alert('Informe uma margem de lucro válida.');
    }

    const custo = produtoInfo.custoUnitario;
    const preco = calcularPrecoSugerido(custo, margemLucro);

    update((prev) => {
      const registro: PrecoGerado = {
        id: nextId(prev.precosGerados),
        data: normalizeDateISO(dataPreco),
        produto: produtoInfo.nome,
        unidade: produtoInfo.unidade,
        custoUnitario: custo,
        margemLucro,
        precoSugerido: preco,
      };
      return {
        ...prev,
        precosGerados: [...prev.precosGerados, registro],
      };
    });

    alert(`Preço de ${produtoInfo.nome} registrado: ${formatCurrency(preco)}`);
  };

  const removerPreco = (id: number) => {
    if (!confirm('Remover este registro de preço?')) return;
    update((prev) => ({
      ...prev,
      precosGerados: prev.precosGerados.filter((p) => p.id !== id),
    }));
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result as string;
      const parsed = parseBackupFile(content);
      if (!parsed) return alert('Arquivo de backup inválido.');
      if (!confirm('Importar backup? Os dados atuais serão substituídos.')) return;
      setData(parsed);
      alert('Backup importado com sucesso!');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Derived
  const saldoEstoque = agruparEstoque(data.estoque);
  const avaliacaoAlertas = useMemo(
    () => avaliarAlertasEstoque(data.estoque, data.alertasEstoque ?? []),
    [data.estoque, data.alertasEstoque]
  );
  const itensBaixos = useMemo(
    () => avaliacaoAlertas.filter((item) => item.baixo),
    [avaliacaoAlertas]
  );
  const assinaturaBaixa = useMemo(() => assinaturaItensBaixos(itensBaixos), [itensBaixos]);
  const fecharAlertaEstoque = useCallback(() => {
    setAlertaOcultoAssinatura(assinaturaBaixa);
  }, [assinaturaBaixa]);
  const mostrarPopupEstoque =
    activeTab === 'estoque' &&
    itensBaixos.length > 0 &&
    alertaOcultoAssinatura !== assinaturaBaixa;
  const opcoesAlertaEstoque = (() => {
    const map = new Map<string, { nome: string; tipo: TipoItem; unidade: string }>();
    const add = (nome: string, tipo: TipoItem, unidade: string) => {
      const limpo = nome.trim();
      const key = limpo.toLowerCase();
      if (!key || map.has(key)) return;
      map.set(key, {
        nome: limpo,
        tipo: tipoEstoqueCadeia(limpo, tipo),
        unidade: unidade.trim() || 'un',
      });
    };
    for (const item of saldoEstoque) add(item.nome, item.tipo, item.unidade);
    for (const item of catalogoItensCompra) add(item.nome, item.tipo, item.unidade);
    for (const producao of data.producoes) {
      for (const produto of produtosDaProducao(producao)) {
        add(produto.nome, 'ProdutoAcabado', produto.unidade);
      }
    }
    for (const alerta of data.alertasEstoque ?? []) add(alerta.nome, alerta.tipo, alerta.unidade);
    return Array.from(map.values()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  })();
  const saldoMateriaPrima = filtrarSaldoMateriaPrima(saldoEstoque);
  const saldoProdutosGerados = filtrarSaldoProdutosGerados(saldoEstoque, data.producoes);
  const saldoEnergia = filtrarSaldoEnergia(saldoEstoque);
  const saldoEmbalagem = filtrarSaldoEmbalagem(saldoEstoque);
  const valorMateriaPrima = sumBy(saldoMateriaPrima, (i) => i.quantidade * i.valorUnit);
  const valorProdutosGerados = sumBy(saldoProdutosGerados, (i) => i.quantidade * i.valorUnit);
  const valorEnergia = sumBy(saldoEnergia, (i) => i.quantidade * i.valorUnit);
  const valorEmbalagem = sumBy(saldoEmbalagem, (i) => i.quantidade * i.valorUnit);
  const valorEstoque = valorMateriaPrima + valorProdutosGerados + valorEnergia + valorEmbalagem;
  const lancamentosMateriaPrima = filtrarLancamentosMateriaPrima(data.estoque);
  const lancamentosProdutosGerados = filtrarLancamentosProdutosGerados(data.estoque, data.producoes);
  const lancamentosEnergia = filtrarLancamentosEnergia(data.estoque);
  const lancamentosEmbalagem = filtrarLancamentosEmbalagem(data.estoque);
  const saldoCaixa = calcSaldo(data.movimentosCaixa);
  const saldoBanco = calcSaldo(data.movimentosBanco);
  const valorPatrimonio = sumBy(data.patrimonio, (p) => p.valorAtual);
  const produtosParaPrecificacao = catalogoProdutosPrecificacao(
    data.estoque,
    data.producoes,
    data.precosGerados
  );
  const produtoSelecionado = produtosParaPrecificacao.find((p) =>
    nomeProdutoIgual(p.nome, produtoPreco)
  );
  const custoProduto = produtoSelecionado ? produtoSelecionado.custoUnitario : 0;
  const precoSugerido = calcularPrecoSugerido(custoProduto, margemLucro);

  /** Histórico completo — nunca esconde precificações anteriores ao filtrar o formulário. */
  const precosExibidos = historicoPrecosOrdenado(data.precosGerados);
  const precosDoProdutoSelecionado = produtoPreco
    ? historicoPrecosDoProduto(data.precosGerados, produtoPreco)
    : [];
  const ultimoPrecoProduto = precosDoProdutoSelecionado[0];

  const resumoPrecificacaoDashboard = useMemo(
    () => totalizarProdutosPrecificados(data.estoque, data.producoes, data.precosGerados),
    [data.estoque, data.producoes, data.precosGerados]
  );
  const lucroRealVendas = useMemo(
    () =>
      demonstrarLucroVendas({
        vendas: data.vendas,
        producoes: data.producoes,
        compras: data.compras,
        precosGerados: data.precosGerados,
        estoque: data.estoque,
      }),
    [data.vendas, data.producoes, data.compras, data.precosGerados, data.estoque]
  );

  const rankingClientes = useMemo(() => rankingMelhoresClientes(data.vendas), [data.vendas]);
  const sugestoesClientes = useMemo(
    () => sugestoesCliente(data.vendas, novaVenda.cliente),
    [data.vendas, novaVenda.cliente]
  );
  const rankingProdutos = useMemo(() => rankingProdutosMaisVendidos(data.vendas), [data.vendas]);
  const resumoFormVenda = useMemo(() => {
    const subtotal = subtotalItensVenda(novaVenda.itens);
    const descontoAplicado = valorDescontoAplicado(
      subtotal,
      novaVenda.descontoTipo,
      novaVenda.desconto
    );
    return {
      subtotal,
      descontoAplicado,
      total: totalLiquidoVenda(novaVenda.itens, novaVenda.descontoTipo, novaVenda.desconto),
    };
  }, [novaVenda.itens, novaVenda.descontoTipo, novaVenda.desconto]);
  const clienteFormInfo = rankingClientes.find(
    (c) => c.cliente.toLowerCase() === novaVenda.cliente.trim().toLowerCase()
  );
  const vendasPendentes = useMemo(() => listarVendasPendentes(data.vendas), [data.vendas]);
  const resumoPendentes = useMemo(() => resumoVendasPendentes(data.vendas), [data.vendas]);
  const aReceber = useMemo(() => resumoAReceber(data.vendas), [data.vendas]);
  const aEntregar = useMemo(() => resumoAEntregar(data.vendas), [data.vendas]);
  const aguardandoRecebimento = useMemo(
    () => resumoComprasAguardandoRecebimento(data.compras),
    [data.compras]
  );
  const comprasAguardando = useMemo(
    () => listarComprasAguardandoRecebimento(data.compras).slice().reverse(),
    [data.compras]
  );
  const comprasRecebidas = useMemo(
    () => listarComprasRecebidas(data.compras).slice().reverse(),
    [data.compras]
  );
  const reservasPendentes = useMemo(() => produtosReservadosPendentes(data.vendas), [data.vendas]);
  const vendasConcluidas = useMemo(() => listarVendasConcluidas(data.vendas), [data.vendas]);
  const vendaEmEdicao =
    vendaEditandoId !== null ? data.vendas.find((v) => v.id === vendaEditandoId) : undefined;
  const formImpedeNovaConclusao =
    (novaVenda.entrega === 'a_entregar' || novaVenda.pago === 'a_receber') &&
    !(vendaEmEdicao && isVendaConcluida(vendaEmEdicao));

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#2c2118] flex items-center justify-center text-amber-200">
        Carregando ChocoGest...
      </div>
    );
  }

  const itemEstaBaixo = (nome: string) =>
    itensBaixos.some((item) => item.nome.toLowerCase() === nome.toLowerCase());
  const classeLinhaSaldo = (nome: string) =>
    `border-b border-amber-800/30 ${itemEstaBaixo(nome) ? 'bg-red-950/40' : ''}`;
  const rotuloModulo = (tab: (typeof TABS)[number]) =>
    tab.id === 'estoque' && itensBaixos.length > 0
      ? `${tab.label} (${itensBaixos.length})`
      : tab.label;

  return (
    <div className="min-h-screen bg-chocolate text-white safe-bottom" style={chocolateBgStyle}>
      {/* Header + abas mobile sticky (critério: navegação sempre acessível no telefone) */}
      <header className="bg-amber-950/90 backdrop-blur border-b border-amber-700 sticky top-0 z-20 pt-[var(--safe-top)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <img
              src={`${basePath}/Logo.jpeg`}
              alt="Logo ChocoGest"
              className="h-10 sm:h-14 w-auto object-contain rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-xl sm:text-3xl font-bold truncate">ChocoGest</h1>
              <p className="text-amber-300 text-xs sm:text-sm hidden sm:block truncate">
                Fábrica Bean-to-Bar • Bahia
              </p>
            </div>
          </div>
          <div className="flex gap-1.5 sm:gap-2 flex-wrap justify-end shrink-0">
            <Btn onClick={() => exportBackup(data)} className="!px-2.5 sm:!px-4 text-xs sm:text-sm">
              <span className="sm:hidden" aria-hidden>
                📤
              </span>
              <span className="hidden sm:inline">📤 Exportar Backup</span>
              <span className="sm:hidden sr-only">Exportar Backup</span>
            </Btn>
            <Btn
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              className="!px-2.5 sm:!px-4 text-xs sm:text-sm"
            >
              <span className="sm:hidden" aria-hidden>
                📥
              </span>
              <span className="hidden sm:inline">📥 Importar Backup</span>
              <span className="sm:hidden sr-only">Importar Backup</span>
            </Btn>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImportBackup}
            />
            <DriveBackup data={data} onRestore={setData} />
            <Btn
              variant="secondary"
              onClick={() => gerarPdfDashboard(data)}
              className="!px-2.5 sm:!px-4 text-xs sm:text-sm"
            >
              <span className="sm:hidden" aria-hidden>
                📄
              </span>
              <span className="hidden sm:inline">📄 PDF Resumo</span>
              <span className="sm:hidden sr-only">PDF Resumo</span>
            </Btn>
          </div>
        </div>

        {/* Abas horizontais no mobile/tablet; sticky junto ao header */}
        <nav
          className="lg:hidden tabs-scroll px-3 pb-2.5 border-t border-amber-800/50 bg-[#3a2c22]/80"
          aria-label="Módulos"
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setPainelVendas(null);
                setHistoricoComprasAberto(false);
                setPainelProducao(null);
                setActiveTab(tab.id);
              }}
              className={`touch-target shrink-0 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-amber-600 text-white shadow'
                  : 'bg-amber-900/40 text-amber-100/90 active:bg-amber-800/60'
              }`}
            >
              {rotuloModulo(tab)}
            </button>
          ))}
        </nav>
      </header>

      <div className="flex flex-col lg:flex-row max-w-7xl mx-auto items-stretch lg:items-start w-full">
        <aside className="w-72 shrink-0 self-start sticky top-20 z-[5] max-h-[calc(100vh-5rem)] overflow-y-auto overscroll-contain bg-[#3a2c22]/70 backdrop-blur p-4 border-r border-amber-800 hidden lg:block">
          <nav className="space-y-1" aria-label="Módulos">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPainelVendas(null);
                  setHistoricoComprasAberto(false);
                  setPainelProducao(null);
                  setActiveTab(tab.id);
                }}
                className={`touch-target w-full text-left px-4 py-3 rounded-xl text-sm transition-all ${
                  activeTab === tab.id
                    ? 'bg-amber-600 text-white shadow-lg'
                    : 'hover:bg-amber-900/60 active:bg-amber-900/80 text-gray-300'
                }`}
              >
                {rotuloModulo(tab)}
              </button>
            ))}
          </nav>
        </aside>

        <main className="flex-1 p-3 sm:p-6 lg:p-10 min-w-0 w-full">
          {/* DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div>
              <SectionTitle action={<Btn variant="secondary" onClick={() => gerarPdfDashboard(data)}>📄 PDF</Btn>}>
                Dashboard
              </SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
                {[
                  { label: 'Matéria-Prima', value: formatCurrency(valorMateriaPrima), icon: '🌰', detalhe: `${saldoMateriaPrima.length} itens` },
                  { label: 'Produtos Gerados', value: formatCurrency(valorProdutosGerados), icon: '🍫', detalhe: `${saldoProdutosGerados.length} itens` },
                  {
                    label: 'Gás de Cozinha',
                    value: formatCurrency(valorEnergia),
                    icon: '🔥',
                    detalhe:
                      saldoEnergia.length > 0
                        ? saldoEnergia.map((i) => formatQuantidadeUnidade(i.quantidade, i.unidade)).join(' · ')
                        : 'sem saldo — compre como Energia',
                  },
                  {
                    label: 'Embalagem',
                    value: formatCurrency(valorEmbalagem),
                    icon: '📦',
                    detalhe:
                      saldoEmbalagem.length > 0
                        ? saldoEmbalagem.map((i) => formatQuantidadeUnidade(i.quantidade, i.unidade)).join(' · ')
                        : 'sem saldo — compre como Embalagem',
                  },
                  {
                    label: 'Valor Potencial Venda',
                    value: formatCurrency(resumoPrecificacaoDashboard.totais.valorVendaTotal),
                    icon: '🏷️',
                    detalhe: `${resumoPrecificacaoDashboard.totais.comPrecoRegistrado} com preço`,
                  },
                  {
                    label: 'Lucro Potencial',
                    value: formatCurrency(resumoPrecificacaoDashboard.totais.lucroPotencialTotal),
                    icon: '📈',
                    detalhe: 'estoque × preço sugerido',
                  },
                  {
                    label: 'Total Vendas',
                    value: formatCurrency(
                      sumBy(data.vendas.filter((v) => isVendaFinalizada(v)), (v) => v.total)
                    ),
                    icon: '🛒',
                    detalhe: 'vendas concluídas',
                  },
                  {
                    label: 'Vendas Pendentes',
                    value: formatCurrency(resumoPendentes.valorTotal),
                    icon: '⏳',
                    detalhe:
                      resumoPendentes.quantidade > 0
                        ? `${resumoPendentes.quantidade} pedido(s) · ${resumoPendentes.itensReservados} un. reservadas`
                        : 'nenhum pedido pendente',
                  },
                  {
                    label: 'A receber',
                    value: formatCurrency(aReceber.valorTotal),
                    icon: '🧾',
                    detalhe:
                      aReceber.quantidade > 0
                        ? `${aReceber.quantidade} venda(s) em aberto`
                        : 'nada em aberto',
                  },
                  { label: 'Saldo Caixa', value: formatCurrency(saldoCaixa), icon: '💰' },
                  { label: 'Saldo Banco', value: formatCurrency(saldoBanco), icon: '🏦' },
                  {
                    label: 'Empréstimos',
                    value: formatCurrency(saldoDevedorTotal(emprestimosCartao)),
                    icon: '💳',
                    detalhe:
                      emprestimosAbertos.length > 0
                        ? `${emprestimosAbertos.length} em aberto · total ${formatCurrency(totalEmprestadoGeral(emprestimosCartao))}`
                        : 'nenhum em aberto',
                  },
                  { label: 'Patrimônio', value: formatCurrency(valorPatrimonio), icon: '🏛️' },
                  {
                    label: 'Compras',
                    value: formatCurrency(sumBy(data.compras, (c) => c.total)),
                    icon: '🚚',
                    detalhe:
                      aguardandoRecebimento.quantidade > 0
                        ? `${aguardandoRecebimento.quantidade} aguardando recebimento`
                        : 'nenhuma aguardando recebimento',
                  },
                  { label: 'Produções', value: data.producoes.length.toString(), icon: '🏭' },
                ].map((kpi) => (
                  <Card key={kpi.label}>
                    <div className="text-2xl mb-1">{kpi.icon}</div>
                    <div className="text-amber-300 text-sm">{kpi.label}</div>
                    <div className="text-xl font-bold text-amber-50">{kpi.value}</div>
                    {'detalhe' in kpi && kpi.detalhe && (
                      <div className="text-xs text-amber-400/70 mt-1">{kpi.detalhe}</div>
                    )}
                  </Card>
                ))}
              </div>

              <Card className="mb-8">
                <div id="lucro-real-vendas">
                  <h3 className="font-semibold text-amber-200 mb-1">Lucro real das vendas</h3>
                  <p className="text-amber-400/70 text-xs mb-4">
                    Vendas com entrega e pagamento confirmados. A receita já desconta o desconto.
                    O custo é a média da produção, com perda, gás e embalagem. Compra do mesmo
                    produto entra nessa média. Sem produção, vale a compra e, por último, o custo
                    da precificação.
                  </p>
                  {lucroRealVendas.vendas === 0 ? (
                    <p className="text-amber-400/60 text-sm">
                      Nenhuma venda concluída ainda. O lucro real aparece quando a entrega e o
                      pagamento estão confirmados.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                        <div>
                          <div className="text-amber-400/70 text-xs">Receita</div>
                          <div className="text-lg font-bold text-amber-50 tabular-nums">
                            {formatCurrency(lucroRealVendas.receita)}
                          </div>
                        </div>
                        <div>
                          <div className="text-amber-400/70 text-xs">Custo</div>
                          <div className="text-lg font-bold text-amber-50 tabular-nums">
                            {formatCurrency(lucroRealVendas.custo)}
                          </div>
                        </div>
                        <div>
                          <div className="text-amber-400/70 text-xs">Lucro real</div>
                          <div
                            className={`text-lg font-bold tabular-nums ${
                              lucroRealVendas.lucro > 0
                                ? 'text-emerald-300'
                                : lucroRealVendas.lucro < 0
                                  ? 'text-red-300'
                                  : 'text-amber-50'
                            }`}
                          >
                            {formatCurrency(lucroRealVendas.lucro)}
                          </div>
                        </div>
                        <div>
                          <div className="text-amber-400/70 text-xs">Margem</div>
                          <div
                            className={`text-lg font-bold tabular-nums ${
                              lucroRealVendas.margem != null && lucroRealVendas.margem < 0
                                ? 'text-red-300'
                                : 'text-amber-50'
                            }`}
                          >
                            {formatarMargemLucro(lucroRealVendas.margem)}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-amber-400/70 mb-3">
                        {lucroRealVendas.vendas === 1
                          ? '1 venda concluída'
                          : `${lucroRealVendas.vendas} vendas concluídas`}
                      </p>
                      {lucroRealVendas.itens.length > 0 && (
                        <div className="quadro-fit">
                          <div className="quadro-fit-corpo">
                            <table className="w-full text-sm">
                              <colgroup>
                                <col style={{ width: '28%' }} />
                                <col style={{ width: '16%' }} />
                                <col style={{ width: '18%' }} />
                                <col style={{ width: '18%' }} />
                                <col style={{ width: '20%' }} />
                              </colgroup>
                              <thead>
                                <tr className="text-amber-300 border-b border-amber-700">
                                  <th className="text-left py-2 pr-1">Produto</th>
                                  <th className="text-right py-2 px-0.5">Qtd</th>
                                  <th className="text-right py-2 px-0.5">Receita</th>
                                  <th className="text-right py-2 px-0.5">Custo</th>
                                  <th className="text-right py-2 pl-0.5">Lucro</th>
                                </tr>
                              </thead>
                              <tbody>
                                {lucroRealVendas.itens.map((item) => (
                                  <tr
                                    key={`${item.nome}-${item.unidade}`}
                                    className="border-b border-amber-800/30"
                                  >
                                    <td className="py-2 pr-1 quadro-titulo" data-label="Produto">
                                      {item.nome}
                                      {item.semCusto && (
                                        <span className="block text-xs font-normal text-amber-400/70">
                                          sem custo conhecido
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2 px-0.5 text-right tabular-nums" data-label="Qtd">
                                      {formatQuantidadeUnidade(item.quantidade, item.unidade)}
                                    </td>
                                    <td className="py-2 px-0.5 text-right tabular-nums" data-label="Receita">
                                      {formatCurrency(item.receita)}
                                    </td>
                                    <td className="py-2 px-0.5 text-right tabular-nums" data-label="Custo">
                                      {formatCurrency(item.custo)}
                                    </td>
                                    <td
                                      className={`py-2 pl-0.5 text-right tabular-nums ${
                                        item.lucro > 0
                                          ? 'text-emerald-300'
                                          : item.lucro < 0
                                            ? 'text-red-300'
                                            : 'text-amber-100'
                                      }`}
                                      data-label="Lucro"
                                    >
                                      {formatCurrency(item.lucro)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot>
                                <tr className="font-bold text-amber-100 border-t border-amber-700">
                                  <td className="py-3 pr-1 quadro-titulo" data-label="Total">
                                    Total
                                  </td>
                                  <td className="quadro-vazio py-3" />
                                  <td className="py-3 px-0.5 text-right tabular-nums" data-label="Receita">
                                    {formatCurrency(lucroRealVendas.receita)}
                                  </td>
                                  <td className="py-3 px-0.5 text-right tabular-nums" data-label="Custo">
                                    {formatCurrency(lucroRealVendas.custo)}
                                  </td>
                                  <td
                                    className={`py-3 pl-0.5 text-right tabular-nums ${
                                      lucroRealVendas.lucro > 0
                                        ? 'text-emerald-300'
                                        : lucroRealVendas.lucro < 0
                                          ? 'text-red-300'
                                          : 'text-amber-100'
                                    }`}
                                    data-label="Lucro"
                                  >
                                    {formatCurrency(lucroRealVendas.lucro)}
                                  </td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        </div>
                      )}
                      {lucroRealVendas.receitaSemCusto > 0 && (
                        <p className="text-amber-400/70 text-xs mt-3">
                          {formatCurrency(lucroRealVendas.receitaSemCusto)} em vendas sem custo de
                          produção, compra ou precificação. Esse valor entra inteiro no lucro real.
                        </p>
                      )}
                    </>
                  )}
                </div>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                <Card>
                  <h3 className="font-semibold text-amber-200 mb-3">Matérias-primas em estoque</h3>
                  {saldoMateriaPrima.length > 0 ? (
                    <div className="space-y-2 text-sm">
                      {saldoMateriaPrima.map((item) => (
                        <div key={item.nome} className="flex justify-between py-2 border-b border-amber-800/30">
                          <span>{item.nome}</span>
                          <span className="text-amber-300">
                            {formatQuantidadeUnidade(item.quantidade, item.unidade)} — {formatCurrency(item.quantidade * item.valorUnit)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-2 font-semibold text-amber-100">
                        <span>Total</span>
                        <span>{formatCurrency(valorMateriaPrima)}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-amber-400/60 text-sm">Nenhuma matéria-prima em estoque.</p>
                  )}
                </Card>
                <Card>
                  <h3 className="font-semibold text-amber-200 mb-3">Produtos gerados em estoque</h3>
                  {saldoProdutosGerados.length > 0 ? (
                    <div className="space-y-2 text-sm">
                      {saldoProdutosGerados.map((item) => (
                        <div key={item.nome} className="flex justify-between py-2 border-b border-amber-800/30">
                          <span>{item.nome}</span>
                          <span className="text-amber-300">
                            {formatQuantidadeUnidade(item.quantidade, item.unidade)} — {formatCurrency(item.quantidade * item.valorUnit)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-2 font-semibold text-amber-100">
                        <span>Total</span>
                        <span>{formatCurrency(valorProdutosGerados)}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-amber-400/60 text-sm">Nenhum produto gerado em estoque.</p>
                  )}
                </Card>
                <Card>
                  <h3 className="font-semibold text-amber-200 mb-3">Gás de cozinha em estoque</h3>
                  {saldoEnergia.length > 0 ? (
                    <div className="space-y-2 text-sm">
                      {saldoEnergia.map((item) => (
                        <div key={`${item.nome}-${item.tipo}`} className="flex justify-between py-2 border-b border-amber-800/30">
                          <span>{item.nome}</span>
                          <span className="text-amber-300">
                            {formatQuantidadeUnidade(item.quantidade, item.unidade)} — {formatCurrency(item.quantidade * item.valorUnit)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-2 font-semibold text-amber-100">
                        <span>Total</span>
                        <span>{formatCurrency(valorEnergia)}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-amber-400/60 text-sm">
                      Nenhum gás em estoque. Compre como Energia para incluir o custo na produção.
                    </p>
                  )}
                </Card>
                <Card>
                  <h3 className="font-semibold text-amber-200 mb-3">Embalagem em estoque</h3>
                  {saldoEmbalagem.length > 0 ? (
                    <div className="space-y-2 text-sm">
                      {saldoEmbalagem.map((item) => (
                        <div key={`${item.nome}-${item.tipo}`} className="flex justify-between py-2 border-b border-amber-800/30">
                          <span>{item.nome}</span>
                          <span className="text-amber-300">
                            {formatQuantidadeUnidade(item.quantidade, item.unidade)} — {formatCurrency(item.quantidade * item.valorUnit)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-2 font-semibold text-amber-100">
                        <span>Total</span>
                        <span>{formatCurrency(valorEmbalagem)}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-amber-400/60 text-sm">
                      Nenhuma embalagem em estoque. Compre como Embalagem para incluir o custo na produção.
                    </p>
                  )}
                </Card>
              </div>

              <Card className="mb-8">
                <h3 className="font-semibold text-amber-200 mb-1">
                  Produtos produzidos — estoque e precificação
                </h3>
                <p className="text-amber-400/70 text-xs mb-4">
                  Preços da aba Precificação. Produtos sem preço registrado aparecem apenas com custo.
                </p>
                {resumoPrecificacaoDashboard.itens.length > 0 ? (
                  <div className="quadro-fit">
                    <div className="quadro-fit-corpo">
                    <table className="w-full text-sm">
                      <colgroup>
                        <col style={{ width: '18%' }} />
                        <col style={{ width: '11%' }} />
                        <col style={{ width: '12%' }} />
                        <col style={{ width: '9%' }} />
                        <col style={{ width: '12%' }} />
                        <col style={{ width: '13%' }} />
                        <col style={{ width: '13%' }} />
                        <col style={{ width: '12%' }} />
                      </colgroup>
                      <thead>
                        <tr className="text-amber-300 border-b border-amber-700">
                          <th className="text-left py-2 pr-1">Produto</th>
                          <th className="text-right py-2 px-0.5">Qtd</th>
                          <th className="text-right py-2 px-0.5">Custo un.</th>
                          <th className="text-right py-2 px-0.5">Margem</th>
                          <th className="text-right py-2 px-0.5">Preço sug.</th>
                          <th className="text-right py-2 px-0.5">Total custo</th>
                          <th className="text-right py-2 px-0.5">Total venda</th>
                          <th className="text-right py-2 pl-0.5">Lucro pot.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resumoPrecificacaoDashboard.itens.map((item) => (
                          <tr key={item.produto} className="border-b border-amber-800/30">
                            <td className="py-2 pr-1 quadro-titulo" data-label="Produto">
                              {item.produto}
                              {item.dataPreco && (
                                <span className="block text-xs font-normal text-amber-400/60">
                                  Preço em {formatDate(item.dataPreco)}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-0.5 text-right tabular-nums" data-label="Qtd">
                              {item.quantidade > 0 ? formatQuantidadeUnidade(item.quantidade, item.unidade) : '—'}
                            </td>
                            <td className="py-2 px-0.5 text-right tabular-nums" data-label="Custo un.">
                              {item.custoUnitario > 0 ? formatCurrency(item.custoUnitario) : '—'}
                            </td>
                            <td className="py-2 px-0.5 text-right tabular-nums" data-label="Margem">
                              {item.margemLucro !== null ? `${item.margemLucro}%` : '—'}
                            </td>
                            <td className="py-2 px-0.5 text-right tabular-nums font-medium text-amber-100" data-label="Preço sug.">
                              {item.precoSugerido !== null ? formatCurrency(item.precoSugerido) : '—'}
                            </td>
                            <td className="py-2 px-0.5 text-right tabular-nums" data-label="Total custo">
                              {item.valorCustoTotal > 0 ? formatCurrency(item.valorCustoTotal) : '—'}
                            </td>
                            <td className="py-2 px-0.5 text-right tabular-nums" data-label="Total venda">
                              {item.valorVendaTotal !== null ? formatCurrency(item.valorVendaTotal) : '—'}
                            </td>
                            <td className="py-2 pl-0.5 text-right tabular-nums text-emerald-300/90" data-label="Lucro pot.">
                              {item.lucroPotencial !== null ? formatCurrency(item.lucroPotencial) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="font-bold text-amber-100 border-t border-amber-700">
                          <td className="py-3 pr-1 quadro-titulo" data-label="Totalização">Totalização</td>
                          <td className="py-3 px-0.5 text-right text-xs font-normal text-amber-400/80" data-label="Produtos">
                            {resumoPrecificacaoDashboard.totais.quantidadeProdutos} prod.
                          </td>
                          <td colSpan={3} className="quadro-vazio py-3" />
                          <td className="py-3 px-0.5 text-right tabular-nums" data-label="Total custo">
                            {formatCurrency(resumoPrecificacaoDashboard.totais.valorCustoTotal)}
                          </td>
                          <td className="py-3 px-0.5 text-right tabular-nums" data-label="Total venda">
                            {formatCurrency(resumoPrecificacaoDashboard.totais.valorVendaTotal)}
                          </td>
                          <td className="py-3 pl-0.5 text-right tabular-nums text-emerald-300" data-label="Lucro pot.">
                            {formatCurrency(resumoPrecificacaoDashboard.totais.lucroPotencialTotal)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                    </div>
                  </div>
                ) : (
                  <p className="text-amber-400/60 text-sm py-2">
                    Nenhum produto produzido com estoque ou preço registrado. Registre produções e
                    precifique na aba Precificação.
                  </p>
                )}
                {resumoPrecificacaoDashboard.totais.semPrecoRegistrado > 0 && (
                  <p className="text-amber-400/70 text-xs mt-3">
                    {resumoPrecificacaoDashboard.totais.semPrecoRegistrado} produto(s) em estoque sem
                    preço registrado — total de venda parcial até precificar todos.
                  </p>
                )}
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <h3 className="font-semibold text-amber-200 mb-3">Últimas Vendas</h3>
                  {data.vendas.slice(-5).reverse().map((v) => (
                    <div key={v.id} className="py-2 border-b border-amber-800/30 text-sm">
                      <div className="flex justify-between gap-2">
                        <span>
                          {formatDate(v.data)} — {v.cliente}{' '}
                          <span className="text-xs text-amber-400/70">
                            ({STATUS_VENDA_LABEL[v.status ?? 'concluida']} · {ENTREGA_VENDA_LABEL[entregaDaVenda(v)]} · {PAGO_VENDA_LABEL[pagoDaVenda(v)]})
                          </span>
                        </span>
                        <span className="text-amber-300 shrink-0">{formatCurrency(v.total)}</span>
                      </div>
                      {v.itens.length > 0 && (
                        <p className="text-xs text-amber-400/70 mt-1">
                          {v.itens.map((i) => `${i.nome} ${formatQuantidade(i.quantidade)}${i.unidade}`).join(', ')}
                          {vendaTemDesconto(v) ? ` · desc. ${formatarDescontoVenda(v)}` : ''}
                        </p>
                      )}
                    </div>
                  ))}
                  {data.vendas.length === 0 && <p className="text-amber-400/60 text-sm">Nenhuma venda registrada.</p>}
                </Card>
                <Card>
                  <h3 className="font-semibold text-amber-200 mb-3">Produtos mais vendidos</h3>
                  {rankingProdutos.filter((p) => p.vendasConcluidas > 0).length > 0 ? (
                    rankingProdutos
                      .filter((p) => p.vendasConcluidas > 0)
                      .slice(0, 5)
                      .map((p, idx) => (
                        <div key={p.nome} className="flex justify-between py-2 border-b border-amber-800/30 text-sm gap-2">
                          <span>
                            <span className="text-amber-400/70 mr-2">{idx + 1}.</span>
                            {p.nome}
                            <span className="block text-xs text-amber-400/70">
                              {formatQuantidadeUnidade(p.quantidadeTotal, p.unidade)} · {p.vendasConcluidas} venda{p.vendasConcluidas > 1 ? 's' : ''}
                            </span>
                          </span>
                          <span className="text-amber-300 shrink-0">{formatCurrency(p.valorTotal)}</span>
                        </div>
                      ))
                  ) : (
                    <p className="text-amber-400/60 text-sm">Nenhuma venda concluída ainda.</p>
                  )}
                </Card>
                <Card>
                  <h3 className="font-semibold text-amber-200 mb-3">Últimas Produções</h3>
                  {data.producoes.slice(-5).reverse().map((p) => (
                    <div key={p.id} className="flex justify-between py-2 border-b border-amber-800/30 text-sm">
                      <span>{formatDate(p.data)} — {rotuloProdutosProducao(p)} ({p.lote})</span>
                      <span className="text-amber-300">{formatCurrency(p.custoEstimado)}</span>
                    </div>
                  ))}
                  {data.producoes.length === 0 && <p className="text-amber-400/60 text-sm">Nenhuma produção registrada.</p>}
                </Card>
              </div>
            </div>
          )}

          {/* ESTOQUE */}
          {activeTab === 'estoque' && (
            <div>
              <SectionTitle
                action={
                  <>
                    {itensBaixos.length > 0 && (
                      <Btn variant="danger" onClick={() => setAlertaOcultoAssinatura(null)}>
                        Estoque baixo ({itensBaixos.length})
                      </Btn>
                    )}
                    <Btn variant="secondary" onClick={() => gerarPdfEstoque(data)}>📄 PDF</Btn>
                  </>
                }
              >
                Estoque
              </SectionTitle>
              <Card className="mb-6">
                <h3 className="font-semibold mb-4 text-amber-200">
                  {estoqueEditandoId !== null ? 'Editar lançamento' : 'Novo Item'}
                </h3>
                {estoqueEditandoId !== null && (
                  <p className="text-amber-300 text-sm mb-4">
                    Editando lançamento #{estoqueEditandoId}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <DateField
                    label="Data da operação"
                    value={novoItem.data}
                    onChange={(data) => setNovoItem((p) => ({ ...p, data }))}
                  />
                  <Field label="Nome">
                    <input
                      list="itens-estoque-cadastrados"
                      className={inputCls}
                      value={novoItem.nome}
                      onChange={(e) => {
                        const nome = e.target.value;
                        const cat = catalogoItensCompra.find(
                          (i) => i.nome.toLowerCase() === nome.toLowerCase()
                        );
                        setNovoItem((p) => ({
                          ...p,
                          nome,
                          tipo: tipoEstoqueCadeia(nome, cat?.tipo ?? p.tipo),
                          unidade: cat?.unidade ?? p.unidade,
                        }));
                      }}
                    />
                    <datalist id="itens-estoque-cadastrados">
                      {catalogoItensCompra.map((item) => (
                        <option key={item.nome} value={item.nome} />
                      ))}
                    </datalist>
                  </Field>
                  <Field label="Categoria">
                    <select
                      className={inputCls}
                      value={tipoCadeiaFixo(novoItem.nome) ?? novoItem.tipo}
                      onChange={(e) => setNovoItem((p) => ({ ...p, tipo: e.target.value as TipoItem }))}
                      disabled={tipoCadeiaFixo(novoItem.nome) !== null}
                    >
                      {TIPOS_ITEM.map((t) => (
                        <option key={t} value={t}>{TIPOS_ITEM_LABEL[t]}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Quantidade">
                    <input type="number" step="0.001" className={inputCls} value={novoItem.quantidade} onChange={(e) => setNovoItem((p) => ({ ...p, quantidade: +e.target.value }))} />
                  </Field>
                  <Field label="Unidade">
                    <input className={inputCls} value={novoItem.unidade} onChange={(e) => setNovoItem((p) => ({ ...p, unidade: e.target.value }))} />
                  </Field>
                  <Field label="Valor Unitário (R$)">
                    <input type="number" step="0.01" className={inputCls} value={novoItem.valorUnit} onChange={(e) => setNovoItem((p) => ({ ...p, valorUnit: +e.target.value }))} />
                  </Field>
                </div>
                <p className="text-amber-400/70 text-xs mt-2">
                  Cada inclusão gera um lançamento na lista. O saldo disponível é a soma dos lançamentos por item.
                  Amêndoa Torrada entra como matéria-prima e aparece em Matérias-primas; na produção gera Nibs e Chá de Cacau.
                  Gás de Cozinha entra como Energia e aparece em Gás de cozinha; na produção entra no custo do lote.
                  Embalagem (caixa, rótulo, filme) entra como Embalagem e também entra no custo do lote, sem afetar a perda de massa.
                  {estoqueEditandoId !== null && ' Use Editar na tabela abaixo para corrigir quantidades de lançamentos existentes.'}
                </p>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Btn onClick={salvarItemEstoque}>
                    {estoqueEditandoId !== null ? 'Salvar alterações' : 'Adicionar ao Estoque'}
                  </Btn>
                  {estoqueEditandoId !== null && (
                    <Btn variant="secondary" onClick={cancelarEdicaoEstoque}>Cancelar</Btn>
                  )}
                </div>
              </Card>
              <Card className="mb-6">
                <h3 className="font-semibold mb-2 text-amber-200">
                  {alertaEditandoId !== null ? 'Editar estoque mínimo' : 'Estoque mínimo'}
                </h3>
                <p className="text-amber-400/80 text-sm mb-4">
                  Defina a quantidade mínima de cada item, na mesma unidade do saldo.
                  O alerta abre em Estoque quando o saldo fica nesse valor ou abaixo.
                  Um item zerado também entra no alerta.
                </p>
                {alertaEditandoId !== null && (
                  <p className="text-amber-300 text-sm mb-4">Editando mínimo de {alertaEstoqueForm.nome}</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Field label="Item">
                    <input
                      list="itens-alerta-estoque"
                      className={inputCls}
                      value={alertaEstoqueForm.nome}
                      onChange={(e) => {
                        const nome = e.target.value;
                        const conhecido = opcoesAlertaEstoque.find(
                          (item) => item.nome.toLowerCase() === nome.trim().toLowerCase()
                        );
                        preencherAlertaEstoque(nome, conhecido);
                      }}
                    />
                    <datalist id="itens-alerta-estoque">
                      {opcoesAlertaEstoque.map((item) => (
                        <option key={item.nome} value={item.nome} />
                      ))}
                    </datalist>
                  </Field>
                  <Field label="Categoria">
                    <select
                      className={inputCls}
                      value={tipoCadeiaFixo(alertaEstoqueForm.nome) ?? alertaEstoqueForm.tipo}
                      onChange={(e) =>
                        setAlertaEstoqueForm((prev) => ({ ...prev, tipo: e.target.value as TipoItem }))
                      }
                      disabled={tipoCadeiaFixo(alertaEstoqueForm.nome) !== null}
                    >
                      {TIPOS_ITEM.map((tipo) => (
                        <option key={tipo} value={tipo}>{TIPOS_ITEM_LABEL[tipo]}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Unidade">
                    <input
                      className={inputCls}
                      value={alertaEstoqueForm.unidade}
                      onChange={(e) =>
                        setAlertaEstoqueForm((prev) => ({ ...prev, unidade: e.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Quantidade mínima">
                    <input
                      type="number"
                      step="0.001"
                      min={0}
                      className={inputCls}
                      value={alertaEstoqueForm.minimo}
                      onChange={(e) =>
                        setAlertaEstoqueForm((prev) => ({ ...prev, minimo: +e.target.value }))
                      }
                    />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Btn onClick={salvarAlertaEstoque}>
                    {alertaEditandoId !== null ? 'Atualizar mínimo' : 'Salvar mínimo'}
                  </Btn>
                  {alertaEditandoId !== null && (
                    <Btn variant="secondary" onClick={resetFormAlertaEstoque}>Cancelar</Btn>
                  )}
                </div>
                <div className="table-scroll mt-6">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Item</th>
                        <th className="text-left py-2">Categoria</th>
                        <th className="text-right py-2">Mínimo</th>
                        <th className="text-right py-2">Saldo</th>
                        <th className="text-left py-2">Situação</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {avaliacaoAlertas.map((item) => (
                        <tr key={item.id} className={classeLinhaSaldo(item.nome)}>
                          <td className="py-2">{item.nome}</td>
                          <td className="py-2 text-amber-300">{TIPOS_ITEM_LABEL[item.tipo]}</td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.minimo, item.unidade)}</td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.quantidade, item.unidade)}</td>
                          <td className="py-2">
                            {item.baixo ? (
                              <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-red-900/70 text-red-100">
                                Baixo
                              </span>
                            ) : (
                              <Selo tone="ok">Ok</Selo>
                            )}
                          </td>
                          <td className="py-2 text-right">
                            <div className="flex justify-end gap-2">
                              <Btn variant="secondary" onClick={() => editarAlertaEstoque(item)}>Editar</Btn>
                              <Btn variant="danger" onClick={() => removerAlertaEstoque(item.id)}>✕</Btn>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {avaliacaoAlertas.length === 0 && (
                    <p className="text-amber-400/60 py-4">Nenhum estoque mínimo definido.</p>
                  )}
                </div>
              </Card>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-4">Saldo — Matérias-primas</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[520px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Nome</th>
                        <th className="text-right py-2">Qtd Total</th>
                        <th className="text-right py-2">Valor Médio</th>
                        <th className="text-right py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {saldoMateriaPrima.map((item) => (
                        <tr key={item.nome} className={classeLinhaSaldo(item.nome)}>
                          <td className="py-2"><NomeComAlerta nome={item.nome} baixo={itemEstaBaixo(item.nome)} /></td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.quantidade, item.unidade)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.valorUnit)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.quantidade * item.valorUnit)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold text-amber-100">
                        <td colSpan={3} className="py-3 text-right">Total matérias-primas:</td>
                        <td className="py-3 text-right">{formatCurrency(valorMateriaPrima)}</td>
                      </tr>
                    </tfoot>
                  </table>
                  {saldoMateriaPrima.length === 0 && (
                    <p className="text-amber-400/60 py-4">Nenhuma matéria-prima em estoque.</p>
                  )}
                </div>
              </Card>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-4">Saldo — Produtos gerados</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[520px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Nome</th>
                        <th className="text-right py-2">Qtd Total</th>
                        <th className="text-right py-2">Valor Médio</th>
                        <th className="text-right py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {saldoProdutosGerados.map((item) => (
                        <tr key={item.nome} className={classeLinhaSaldo(item.nome)}>
                          <td className="py-2"><NomeComAlerta nome={item.nome} baixo={itemEstaBaixo(item.nome)} /></td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.quantidade, item.unidade)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.valorUnit)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.quantidade * item.valorUnit)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold text-amber-100">
                        <td colSpan={3} className="py-3 text-right">Total produtos gerados:</td>
                        <td className="py-3 text-right">{formatCurrency(valorProdutosGerados)}</td>
                      </tr>
                    </tfoot>
                  </table>
                  {saldoProdutosGerados.length === 0 && (
                    <p className="text-amber-400/60 py-4">
                      Nenhum produto gerado em estoque. Registre produções para aparecer aqui.
                    </p>
                  )}
                </div>
                <p className="text-amber-400/70 text-xs mt-3">
                  Valor total operacional: <strong>{formatCurrency(valorEstoque)}</strong>
                  {(valorEnergia > 0 || valorEmbalagem > 0) && (
                    <>
                      {' '}
                      (inclui
                      {valorEnergia > 0 ? ` ${formatCurrency(valorEnergia)} de gás` : ''}
                      {valorEnergia > 0 && valorEmbalagem > 0 ? ' e' : ''}
                      {valorEmbalagem > 0 ? ` ${formatCurrency(valorEmbalagem)} de embalagem` : ''})
                    </>
                  )}
                </p>
              </Card>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-4">Saldo — Gás de cozinha</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[520px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Nome</th>
                        <th className="text-right py-2">Qtd Total</th>
                        <th className="text-right py-2">Valor Médio</th>
                        <th className="text-right py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {saldoEnergia.map((item) => (
                        <tr key={`${item.nome}-${item.tipo}`} className={classeLinhaSaldo(item.nome)}>
                          <td className="py-2"><NomeComAlerta nome={item.nome} baixo={itemEstaBaixo(item.nome)} /></td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.quantidade, item.unidade)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.valorUnit)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.quantidade * item.valorUnit)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold text-amber-100">
                        <td colSpan={3} className="py-3 text-right">Total gás de cozinha:</td>
                        <td className="py-3 text-right">{formatCurrency(valorEnergia)}</td>
                      </tr>
                    </tfoot>
                  </table>
                  {saldoEnergia.length === 0 && (
                    <p className="text-amber-400/60 py-4">
                      Nenhum gás em estoque. Lance a compra como Energia (Gás de Cozinha).
                    </p>
                  )}
                </div>
              </Card>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-4">Saldo — Embalagem</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[520px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Nome</th>
                        <th className="text-right py-2">Qtd Total</th>
                        <th className="text-right py-2">Valor Médio</th>
                        <th className="text-right py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {saldoEmbalagem.map((item) => (
                        <tr key={`${item.nome}-${item.tipo}`} className={classeLinhaSaldo(item.nome)}>
                          <td className="py-2"><NomeComAlerta nome={item.nome} baixo={itemEstaBaixo(item.nome)} /></td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.quantidade, item.unidade)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.valorUnit)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.quantidade * item.valorUnit)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold text-amber-100">
                        <td colSpan={3} className="py-3 text-right">Total embalagem:</td>
                        <td className="py-3 text-right">{formatCurrency(valorEmbalagem)}</td>
                      </tr>
                    </tfoot>
                  </table>
                  {saldoEmbalagem.length === 0 && (
                    <p className="text-amber-400/60 py-4">
                      Nenhuma embalagem em estoque. Lance a compra como Embalagem.
                    </p>
                  )}
                </div>
              </Card>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-4">Lançamentos — Matérias-primas</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[600px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Data</th>
                        <th className="text-left py-2">Nome</th>
                        <th className="text-right py-2">Qtd</th>
                        <th className="text-right py-2">Valor Unit.</th>
                        <th className="text-right py-2">Total</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lancamentosMateriaPrima.map((item) => (
                        <tr
                          key={item.id}
                          className={`border-b border-amber-800/30 ${estoqueEditandoId === item.id ? 'bg-amber-900/30' : ''}`}
                        >
                          <td className="py-2 text-amber-300">{formatDate(item.data ?? '')}</td>
                          <td className="py-2">{item.nome}</td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.quantidade, item.unidade)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.valorUnit)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.quantidade * item.valorUnit)}</td>
                          <td className="py-2 text-right">
                            <div className="flex justify-end gap-2">
                              <Btn variant="secondary" onClick={() => editarItemEstoque(item)}>Editar</Btn>
                              <Btn variant="danger" onClick={() => removerItemEstoque(item.id)}>✕</Btn>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {lancamentosMateriaPrima.length === 0 && (
                    <p className="text-amber-400/60 py-4">Nenhum lançamento de matéria-prima.</p>
                  )}
                </div>
              </Card>
              <Card>
                <h4 className="text-amber-200 font-medium mb-4">Lançamentos — Produtos gerados</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[600px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Data</th>
                        <th className="text-left py-2">Nome</th>
                        <th className="text-right py-2">Qtd</th>
                        <th className="text-right py-2">Valor Unit.</th>
                        <th className="text-right py-2">Total</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lancamentosProdutosGerados.map((item) => (
                        <tr
                          key={item.id}
                          className={`border-b border-amber-800/30 ${estoqueEditandoId === item.id ? 'bg-amber-900/30' : ''}`}
                        >
                          <td className="py-2 text-amber-300">{formatDate(item.data ?? '')}</td>
                          <td className="py-2">{item.nome}</td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.quantidade, item.unidade)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.valorUnit)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.quantidade * item.valorUnit)}</td>
                          <td className="py-2 text-right">
                            <div className="flex justify-end gap-2">
                              <Btn variant="secondary" onClick={() => editarItemEstoque(item)}>Editar</Btn>
                              <Btn variant="danger" onClick={() => removerItemEstoque(item.id)}>✕</Btn>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {lancamentosProdutosGerados.length === 0 && (
                    <p className="text-amber-400/60 py-4">Nenhum lançamento de produto gerado.</p>
                  )}
                </div>
              </Card>
              <Card className="mt-6">
                <h4 className="text-amber-200 font-medium mb-4">Lançamentos — Gás de cozinha</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[600px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Data</th>
                        <th className="text-left py-2">Nome</th>
                        <th className="text-right py-2">Qtd</th>
                        <th className="text-right py-2">Valor Unit.</th>
                        <th className="text-right py-2">Total</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lancamentosEnergia.map((item) => (
                        <tr
                          key={item.id}
                          className={`border-b border-amber-800/30 ${estoqueEditandoId === item.id ? 'bg-amber-900/30' : ''}`}
                        >
                          <td className="py-2 text-amber-300">{formatDate(item.data ?? '')}</td>
                          <td className="py-2">{item.nome}</td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.quantidade, item.unidade)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.valorUnit)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.quantidade * item.valorUnit)}</td>
                          <td className="py-2 text-right">
                            <div className="flex justify-end gap-2">
                              <Btn variant="secondary" onClick={() => editarItemEstoque(item)}>Editar</Btn>
                              <Btn variant="danger" onClick={() => removerItemEstoque(item.id)}>✕</Btn>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {lancamentosEnergia.length === 0 && (
                    <p className="text-amber-400/60 py-4">Nenhum lançamento de gás de cozinha.</p>
                  )}
                </div>
              </Card>
              <Card className="mt-6">
                <h4 className="text-amber-200 font-medium mb-4">Lançamentos — Embalagem</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[600px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Data</th>
                        <th className="text-left py-2">Nome</th>
                        <th className="text-right py-2">Qtd</th>
                        <th className="text-right py-2">Valor Unit.</th>
                        <th className="text-right py-2">Total</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lancamentosEmbalagem.map((item) => (
                        <tr
                          key={item.id}
                          className={`border-b border-amber-800/30 ${estoqueEditandoId === item.id ? 'bg-amber-900/30' : ''}`}
                        >
                          <td className="py-2 text-amber-300">{formatDate(item.data ?? '')}</td>
                          <td className="py-2">{item.nome}</td>
                          <td className="py-2 text-right">{formatQuantidadeUnidade(item.quantidade, item.unidade)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.valorUnit)}</td>
                          <td className="py-2 text-right">{formatCurrency(item.quantidade * item.valorUnit)}</td>
                          <td className="py-2 text-right">
                            <div className="flex justify-end gap-2">
                              <Btn variant="secondary" onClick={() => editarItemEstoque(item)}>Editar</Btn>
                              <Btn variant="danger" onClick={() => removerItemEstoque(item.id)}>✕</Btn>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {lancamentosEmbalagem.length === 0 && (
                    <p className="text-amber-400/60 py-4">Nenhum lançamento de embalagem.</p>
                  )}
                </div>
              </Card>
            </div>
          )}

          {/* COMPRAS */}
          {activeTab === 'compras' && (
            <div>
              <SectionTitle
                action={
                  <>
                    <Btn variant="secondary" onClick={() => setHistoricoComprasAberto(true)}>
                      Histórico
                    </Btn>
                    <Btn variant="secondary" onClick={() => gerarPdfCompras(data)}>📄 PDF</Btn>
                  </>
                }
              >
                Compras
              </SectionTitle>
              <Card className="mb-6">
                {compraEditandoId !== null && (
                  <p className="text-amber-300 text-sm mb-4">
                    Editando compra #{compraEditandoId}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                  <DateField
                    label="Data da compra"
                    value={novaCompra.data}
                    onChange={(data) => setNovaCompra((p) => ({ ...p, data }))}
                  />
                  <Field label="Fornecedor">
                    <input
                      className={inputCls}
                      value={novaCompra.fornecedor}
                      onChange={(e) => setNovaCompra((p) => ({ ...p, fornecedor: e.target.value }))}
                    />
                  </Field>
                  <Field label="Forma de Pagamento">
                    <select
                      className={inputCls}
                      value={novaCompra.formaPagamento}
                      onChange={(e) => setNovaCompra((p) => ({ ...p, formaPagamento: e.target.value }))}
                    >
                      <option>Dinheiro</option><option>Cartao</option><option>Pix</option><option>Transferencia</option>
                    </select>
                  </Field>
                  <Field label="Recebimento">
                    <select
                      className={inputCls}
                      value={novaCompra.recebimento}
                      onChange={(e) =>
                        setNovaCompra((p) => ({
                          ...p,
                          recebimento: e.target.value as RecebimentoCompra,
                        }))
                      }
                    >
                      {RECEBIMENTO_COMPRA_OPCOES.map((opcao) => (
                        <option key={opcao} value={opcao}>
                          {RECEBIMENTO_COMPRA_LABEL[opcao]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {isPagamentoCartao(novaCompra.formaPagamento) && (
                    <>
                      <Field label="Cartão">
                        <select
                          className={inputCls}
                          value={resolverCartaoPorId(data.cartoes, novaCompra.cartaoId)?.id ?? ''}
                          onChange={(e) => setNovaCompra((p) => ({ ...p, cartaoId: +e.target.value }))}
                        >
                          {data.cartoes.length === 0 && (
                            <option value="">Cadastre um cartão na aba Cartões</option>
                          )}
                          {data.cartoes.map((c) => (
                            <option key={c.id} value={c.id}>{c.nome}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Parcelas">
                        <input type="number" min={1} className={inputCls} value={novaCompra.parcelas} onChange={(e) => setNovaCompra((p) => ({ ...p, parcelas: +e.target.value }))} />
                      </Field>
                    </>
                  )}
                </div>
                <h4 className="text-amber-200 mb-1">Itens da compra</h4>
                <p className="text-amber-400/70 text-xs mb-2">
                  Preencha os campos abaixo. Use &quot;+ Item&quot; para adicionar vários, ou &quot;Registrar Compra&quot; para incluir o item atual automaticamente.
                  Itens do tipo <strong>Equipamento</strong> vão para o Patrimônio (não para o Estoque).
                  <strong>Gás de Cozinha</strong> entra como Energia e depois pode ser usado na Produção (custo do lote).
                  <strong>Embalagem</strong> (caixa, rótulo, filme) entra como Embalagem e também entra no custo do lote.
                  Compra no cartão entra como <strong>empréstimo</strong>; o dinheiro sai na <strong>quitação</strong> (aba Cartões).{' '}
                  <strong>Recebido</strong> lança no estoque ao registrar. <strong>A receber</strong> guarda a compra e o pagamento, e o estoque só entra em <strong>Confirmar recebimento</strong>.
                </p>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-3">
                  <input
                    placeholder="Nome"
                    list="itens-compra-cadastrados"
                    className={inputCls}
                    value={itemCompra.nome}
                    onChange={(e) => preencherItemCompra(e.target.value)}
                  />
                  <datalist id="itens-compra-cadastrados">
                    {catalogoItensCompra.map((item) => (
                      <option key={item.nome} value={item.nome} />
                    ))}
                  </datalist>
                  <select
                    className={inputCls}
                    value={tipoCadeiaFixo(itemCompra.nome) ?? itemCompra.tipo}
                    onChange={(e) => setItemCompra({ ...itemCompra, tipo: e.target.value as TipoItem })}
                    disabled={tipoCadeiaFixo(itemCompra.nome) !== null}
                  >
                    {TIPOS_ITEM.map((t) => (
                      <option key={t} value={t}>{TIPOS_ITEM_LABEL[t]}</option>
                    ))}
                  </select>
                  <input type="number" step="0.001" placeholder="Qtd" className={inputCls} value={itemCompra.quantidade} onChange={(e) => setItemCompra({ ...itemCompra, quantidade: +e.target.value })} />
                  <input placeholder="Un" className={inputCls} value={itemCompra.unidade} onChange={(e) => setItemCompra({ ...itemCompra, unidade: e.target.value })} />
                  <input type="number" step="0.01" placeholder="R$" className={inputCls} value={itemCompra.valorUnit} onChange={(e) => setItemCompra({ ...itemCompra, valorUnit: +e.target.value })} />
                </div>
                <Btn variant="secondary" onClick={adicionarItemCompra}>+ Item</Btn>
                {novaCompra.itens.length > 0 && (
                  <div className="mt-4 text-sm space-y-1">
                    {novaCompra.itens.map((i) => (
                      <div key={i.id} className="flex justify-between items-center text-amber-200 gap-2">
                        <span>{i.nome} — {formatQuantidadeUnidade(i.quantidade, i.unidade)}</span>
                        <div className="flex items-center gap-2">
                          <span>{formatCurrency(i.quantidade * i.valorUnit)}</span>
                          <Btn variant="danger" className="px-2 py-1" onClick={() => removerItemCompraLista(i.id)}>✕</Btn>
                        </div>
                      </div>
                    ))}
                    <div className="font-bold pt-2">Total: {formatCurrency(sumBy(novaCompra.itens, (i) => i.quantidade * i.valorUnit))}</div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 mt-4">
                  <Btn onClick={registrarCompra}>
                    {compraEditandoId !== null ? 'Salvar alterações' : 'Registrar Compra'}
                  </Btn>
                  {compraEditandoId !== null && (
                    <Btn variant="secondary" onClick={cancelarEdicaoCompra}>Cancelar</Btn>
                  )}
                </div>
              </Card>
              <Card className="mb-6 border border-amber-600/40">
                <h4 className="text-amber-200 font-medium mb-1">Aguardando recebimento</h4>
                <p className="text-amber-400/70 text-xs mb-4">
                  Compras em <strong>A receber</strong>. O pagamento pode já estar lançado.
                  O estoque e o patrimônio entram ao <strong>Confirmar recebimento</strong>.
                </p>
                <div className="grid grid-cols-2 gap-3 mb-5">
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Compras</div>
                    <div className="text-xl font-bold text-amber-100">{aguardandoRecebimento.quantidade}</div>
                  </div>
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Valor</div>
                    <div className="text-xl font-bold text-amber-100">
                      {formatCurrency(aguardandoRecebimento.valorTotal)}
                    </div>
                  </div>
                </div>
                {comprasAguardando.length > 0 ? (
                  <TabelaCompras
                    compras={comprasAguardando}
                    destaqueId={compraEditandoId}
                    confirmar
                    onEditar={editarCompra}
                    onExcluir={removerCompra}
                    onConfirmar={confirmarRecebimentoCompra}
                  />
                ) : (
                  <p className="text-amber-400/60 py-2">Nenhuma compra aguardando recebimento.</p>
                )}
              </Card>
              {historicoComprasAberto && (
                <PopupHistoricoCompras
                  compras={comprasRecebidas}
                  destaqueId={compraEditandoId}
                  onEditar={(compra) => {
                    setHistoricoComprasAberto(false);
                    editarCompra(compra);
                  }}
                  onExcluir={removerCompra}
                  onConfirmar={confirmarRecebimentoCompra}
                  onFechar={fecharHistoricoCompras}
                />
              )}
            </div>
          )}

          {/* VENDAS */}
          {activeTab === 'vendas' && (
            <div>
              <SectionTitle
                action={
                  <>
                    <Btn variant="secondary" onClick={() => setPainelVendas('historico')}>
                      Histórico
                    </Btn>
                    <Btn variant="secondary" onClick={() => setPainelVendas('produtos')}>
                      Mais vendidos
                    </Btn>
                    <Btn variant="secondary" onClick={() => setPainelVendas('clientes')}>
                      Clientes
                    </Btn>
                    <Btn variant="secondary" onClick={() => gerarPdfVendas(data)}>📄 PDF</Btn>
                  </>
                }
              >
                Vendas
              </SectionTitle>
              <Card className="mb-6">
                {vendaEditandoId !== null && (
                  <p className="text-amber-300 text-sm mb-4">
                    Editando venda #{vendaEditandoId}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                  <DateField
                    label="Data da venda"
                    value={novaVenda.data}
                    onChange={(data) => setNovaVenda((p) => ({ ...p, data }))}
                  />
                  <Field label="Cliente">
                    <div className="relative" ref={clienteCampoRef}>
                      <input
                        className={inputCls}
                        value={novaVenda.cliente}
                        autoComplete="off"
                        placeholder="Digite para buscar"
                        aria-autocomplete="list"
                        onFocus={() => setClienteFoco(true)}
                        onChange={(e) => {
                          setClienteFoco(true);
                          setNovaVenda((p) => ({ ...p, cliente: e.target.value }));
                        }}
                      />
                      {clienteFoco && sugestoesClientes.length > 0 && (
                        <ul
                          aria-label="Clientes cadastrados"
                          className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-amber-700/60 bg-[#2c2118] shadow-lg"
                        >
                          {sugestoesClientes.map((nome) => (
                            <li key={nome}>
                              <button
                                type="button"
                                className="w-full min-h-[44px] px-3 py-2.5 text-left text-sm text-amber-100 hover:bg-amber-800/60"
                                onPointerDown={(e) => {
                                  e.preventDefault();
                                  setNovaVenda((p) => ({ ...p, cliente: nome }));
                                  setClienteFoco(false);
                                }}
                              >
                                {nome}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {clienteFormInfo?.ultimaDataCompra && (
                      <p className="text-amber-400/80 text-xs mt-1">
                        Última compra: {formatDate(clienteFormInfo.ultimaDataCompra)}
                      </p>
                    )}
                  </Field>
                  <Field label="Pagamento">
                    <select className={inputCls} value={novaVenda.formaPagamento} onChange={(e) => setNovaVenda((p) => ({ ...p, formaPagamento: e.target.value }))}>
                      <option>Dinheiro</option><option>Pix</option><option>Cartao</option><option>Transferencia</option>
                    </select>
                  </Field>
                  <Field label="Entrega">
                    <select
                      className={inputCls}
                      value={novaVenda.entrega}
                      onChange={(e) => {
                        const entrega = e.target.value as EntregaVenda;
                        setNovaVenda((p) => {
                          const impede = entrega === 'a_entregar' || p.pago === 'a_receber';
                          const manterConcluida = Boolean(
                            vendaEmEdicao && isVendaConcluida(vendaEmEdicao)
                          );
                          return {
                            ...p,
                            entrega,
                            status: impede && !manterConcluida ? 'em_processamento' : p.status,
                          };
                        });
                      }}
                    >
                      {ENTREGA_VENDA_OPCOES.map((opcao) => (
                        <option key={opcao} value={opcao}>
                          {ENTREGA_VENDA_LABEL[opcao]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Pago">
                    <select
                      className={inputCls}
                      value={novaVenda.pago}
                      onChange={(e) => {
                        const pago = e.target.value as SituacaoPagoVenda;
                        setNovaVenda((p) => {
                          const impede = p.entrega === 'a_entregar' || pago === 'a_receber';
                          const manterConcluida = Boolean(
                            vendaEmEdicao && isVendaConcluida(vendaEmEdicao)
                          );
                          return {
                            ...p,
                            pago,
                            status: impede && !manterConcluida ? 'em_processamento' : p.status,
                          };
                        });
                      }}
                    >
                      {PAGO_VENDA_OPCOES.map((opcao) => (
                        <option key={opcao} value={opcao}>
                          {PAGO_VENDA_LABEL[opcao]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Status">
                    <select
                      className={inputCls}
                      value={novaVenda.status}
                      onChange={(e) =>
                        setNovaVenda((p) => ({ ...p, status: e.target.value as StatusVenda }))
                      }
                    >
                      <option value="em_processamento">{STATUS_VENDA_LABEL.em_processamento}</option>
                      <option value="concluida" disabled={formImpedeNovaConclusao}>
                        {STATUS_VENDA_LABEL.concluida}
                      </option>
                    </select>
                  </Field>
                  <Field label="Desconto">
                    <select
                      className={inputCls}
                      value={novaVenda.descontoTipo}
                      onChange={(e) =>
                        setNovaVenda((p) => ({
                          ...p,
                          descontoTipo: e.target.value as TipoDescontoVenda | '',
                          desconto: e.target.value ? p.desconto : 0,
                        }))
                      }
                    >
                      <option value="">Sem desconto</option>
                      <option value="percentual">Percentual (%)</option>
                      <option value="valor">Valor (R$)</option>
                    </select>
                  </Field>
                  {novaVenda.descontoTipo ? (
                    <Field
                      label={
                        novaVenda.descontoTipo === 'percentual'
                          ? 'Percentual (%)'
                          : 'Valor do desconto (R$)'
                      }
                    >
                      <input
                        type="number"
                        min={0}
                        max={novaVenda.descontoTipo === 'percentual' ? 100 : undefined}
                        step={novaVenda.descontoTipo === 'percentual' ? '0.01' : '0.01'}
                        className={inputCls}
                        value={novaVenda.desconto}
                        onChange={(e) =>
                          setNovaVenda((p) => ({ ...p, desconto: +e.target.value }))
                        }
                      />
                    </Field>
                  ) : null}
                </div>
                <p className="text-amber-400/70 text-xs mb-3">
                  <strong>Concluída</strong> só vale com entrega confirmada (Retirada ou Entregue) e pagamento <strong>Pago</strong>.{' '}
                  Se falta confirmar a entrega ou o recebimento, a venda fica na Relação de vendas pendentes.{' '}
                  <strong>A entregar</strong> reserva o produto e não baixa o estoque. <strong>Retirada</strong> e{' '}
                  <strong>Entregue</strong> baixam o estoque na hora, mesmo com o pagamento em aberto.{' '}
                  <strong>Pago</strong> lança o recebimento no Caixa (Dinheiro) ou no Banco.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                  <Field label="Produto">
                    <select
                      className={inputCls}
                      value={itemVenda.nome}
                      onChange={(e) => {
                        const nome = e.target.value;
                        const saldo = produtosParaVenda.find((p) => p.nome === nome);
                        const preco = nome
                          ? precoUnitarioParaVenda(
                              data.precosGerados,
                              nome,
                              saldo?.valorUnit ?? 0
                            )
                          : null;
                        setItemVenda({
                          nome,
                          quantidade: 1,
                          valorUnit: preco?.valor ?? 0,
                        });
                      }}
                    >
                      <option value="">Selecione produto...</option>
                      {produtosParaVenda.map((e) => {
                        const preco = precoUnitarioParaVenda(data.precosGerados, e.nome, e.valorUnit);
                        const livre = saldoLivreParaVenda(
                          data.estoque,
                          data.vendas,
                          e.nome,
                          vendaEditandoId
                        );
                        const precoLabel =
                          preco.origem === 'precificacao'
                            ? formatCurrency(preco.valor)
                            : `${formatCurrency(e.valorUnit)} (custo)`;
                        return (
                          <option key={e.nome} value={e.nome}>
                            {e.nome} — livre {formatQuantidade(livre)}/{formatQuantidadeUnidade(e.quantidade, e.unidade)} — {precoLabel}
                          </option>
                        );
                      })}
                    </select>
                  </Field>
                  <Field label="Quantidade">
                    <input type="number" step="0.001" className={inputCls} value={itemVenda.quantidade} onChange={(e) => setItemVenda({ ...itemVenda, quantidade: +e.target.value })} />
                  </Field>
                  <Field label="Preço (R$)">
                    <input type="number" step="0.01" className={inputCls} value={itemVenda.valorUnit} onChange={(e) => setItemVenda({ ...itemVenda, valorUnit: +e.target.value })} />
                  </Field>
                </div>
                {itemVenda.nome && (() => {
                  const saldo = produtosParaVenda.find((p) => p.nome === itemVenda.nome);
                  const preco = precoUnitarioParaVenda(
                    data.precosGerados,
                    itemVenda.nome,
                    saldo?.valorUnit ?? 0
                  );
                  if (preco.origem === 'precificacao' && preco.registro) {
                    return (
                      <p className="text-amber-300/80 text-xs mb-3">
                        Preço da Precificação: <strong>{formatCurrency(preco.valor)}</strong> por{' '}
                        {preco.registro.unidade} (registrado em {formatDate(preco.registro.data)},
                        margem {preco.registro.margemLucro}%)
                      </p>
                    );
                  }
                  return (
                    <p className="text-amber-400/70 text-xs mb-3">
                      Sem preço em Precificação para <strong>{itemVenda.nome}</strong>. Usando custo
                      de estoque ({formatCurrency(saldo?.valorUnit ?? 0)}) — registre o preço na aba
                      Precificação.
                    </p>
                  );
                })()}
                {produtosParaVenda.length === 0 && (
                  <p className="text-amber-400/60 text-sm mb-3">
                    Nenhum produto de Produção com saldo. Registre uma produção primeiro.
                  </p>
                )}
                <Btn variant="secondary" onClick={adicionarItemVenda}>+ Item</Btn>
                {novaVenda.itens.length > 0 && (
                  <div className="mt-4 text-sm space-y-1">
                    {novaVenda.itens.map((i) => (
                      <div key={i.id} className="flex justify-between items-center text-amber-200 gap-2">
                        <span>{i.nome} × {formatQuantidade(i.quantidade)}</span>
                        <div className="flex items-center gap-2">
                          <span>{formatCurrency(i.quantidade * i.valorUnit)}</span>
                          <Btn variant="danger" className="px-2 py-1" onClick={() => removerItemVendaLista(i.id)}>✕</Btn>
                        </div>
                      </div>
                    ))}
                    <div className="pt-3 mt-2 border-t border-amber-800/40 space-y-1 text-amber-200">
                      <div className="flex justify-between gap-2">
                        <span>Subtotal</span>
                        <span>{formatCurrency(resumoFormVenda.subtotal)}</span>
                      </div>
                      {resumoFormVenda.descontoAplicado > 0 && (
                        <div className="flex justify-between gap-2 text-amber-300">
                          <span>
                            Desconto
                            {novaVenda.descontoTipo === 'percentual'
                              ? ` (${formatQuantidade(novaVenda.desconto)}%)`
                              : ''}
                          </span>
                          <span>− {formatCurrency(resumoFormVenda.descontoAplicado)}</span>
                        </div>
                      )}
                      <div className="flex justify-between gap-2 font-semibold text-amber-100">
                        <span>Total</span>
                        <span>{formatCurrency(resumoFormVenda.total)}</span>
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 mt-4">
                  <Btn onClick={registrarVenda}>
                    {vendaEditandoId !== null ? 'Salvar alterações' : 'Registrar Venda'}
                  </Btn>
                  {vendaEditandoId !== null && (
                    <Btn variant="secondary" onClick={cancelarEdicaoVenda}>Cancelar</Btn>
                  )}
                </div>
              </Card>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-1">A entregar</h4>
                <p className="text-amber-400/70 text-xs mb-3">
                  Vendas em <strong>A entregar</strong>. Use <strong>Confirmar entrega</strong> quando o pedido chegar ao cliente: o produto sai do estoque nesse momento.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Vendas</div>
                    <div className="text-xl font-bold text-amber-100">{aEntregar.quantidade}</div>
                  </div>
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Valor</div>
                    <div className="text-xl font-bold text-amber-100">{formatCurrency(aEntregar.valorTotal)}</div>
                  </div>
                </div>
              </Card>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-1">A receber</h4>
                <p className="text-amber-400/70 text-xs mb-3">
                  Vendas com Pago em <strong>A receber</strong>. Continuam na Relação de vendas pendentes até o recebimento.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Vendas</div>
                    <div className="text-xl font-bold text-amber-100">{aReceber.quantidade}</div>
                  </div>
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Valor em aberto</div>
                    <div className="text-xl font-bold text-amber-100">{formatCurrency(aReceber.valorTotal)}</div>
                  </div>
                </div>
              </Card>
              {/* Relação de vendas pendentes */}
              <Card className="mb-6 border border-amber-600/40">
                <h4 className="text-amber-200 font-medium mb-1">Relação de vendas pendentes</h4>
                <p className="text-amber-400/70 text-xs mb-4">
                  Vendas que ainda não estão concluídas: falta confirmar a entrega ou o recebimento.
                  Enquanto estiver <strong>A entregar</strong>, o produto fica reservado. Na <strong>Retirada</strong> ou ao confirmar a entrega, o estoque é baixado, mesmo com o pagamento em aberto.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Pedidos</div>
                    <div className="text-xl font-bold text-amber-100">{resumoPendentes.quantidade}</div>
                  </div>
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Valor pendente</div>
                    <div className="text-xl font-bold text-amber-100">
                      {formatCurrency(resumoPendentes.valorTotal)}
                    </div>
                  </div>
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Clientes</div>
                    <div className="text-xl font-bold text-amber-100">{resumoPendentes.clientes}</div>
                  </div>
                  <div className="bg-[#2c2118] rounded-xl p-3">
                    <div className="text-amber-400/70 text-xs">Qtd. reservada</div>
                    <div className="text-xl font-bold text-amber-100">{resumoPendentes.itensReservados}</div>
                  </div>
                </div>

                {reservasPendentes.length > 0 && (
                  <div className="mb-5">
                    <h5 className="text-amber-300 text-sm font-medium mb-2">
                      Reservas por produto (relação com estoque)
                    </h5>
                    <div className="table-scroll">
                      <table className="w-full text-sm min-w-[520px]">
                        <thead>
                          <tr className="text-amber-300 border-b border-amber-700">
                            <th className="text-left py-2">Produto</th>
                            <th className="text-right py-2">Reservado</th>
                            <th className="text-right py-2">Estoque</th>
                            <th className="text-right py-2">Livre</th>
                            <th className="text-right py-2">Pedidos</th>
                            <th className="text-right py-2">Valor</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reservasPendentes.map((r) => {
                            const estoqueFisico = quantidadeDisponivel(data.estoque, r.nome);
                            const livre = Math.max(0, estoqueFisico - r.quantidade);
                            return (
                              <tr key={r.nome} className="border-b border-amber-800/30">
                                <td className="py-2">{r.nome}</td>
                                <td className="py-2 text-right text-amber-200">
                                  {formatQuantidadeUnidade(r.quantidade, r.unidade)}
                                </td>
                                <td className="py-2 text-right">
                                  {estoqueFisico} {r.unidade}
                                </td>
                                <td
                                  className={`py-2 text-right font-medium ${
                                    livre <= 0 ? 'text-red-300' : 'text-emerald-200'
                                  }`}
                                >
                                  {livre} {r.unidade}
                                </td>
                                <td className="py-2 text-right">{r.pedidos}</td>
                                <td className="py-2 text-right">{formatCurrency(r.valorTotal)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {vendasPendentes.length > 0 ? (
                  <div className="quadro-fit">
                    <div className="quadro-fit-corpo">
                    <table className="w-full text-sm">
                      <colgroup>
                        <col style={{ width: '12%' }} />
                        <col style={{ width: '13%' }} />
                        <col style={{ width: '12%' }} />
                        <col style={{ width: '12%' }} />
                        <col style={{ width: '11%' }} />
                        <col style={{ width: '9%' }} />
                        <col style={{ width: '13%' }} />
                        <col style={{ width: '18%' }} />
                      </colgroup>
                      <thead>
                        <tr className="text-amber-300 border-b border-amber-700">
                          <th className="text-left py-2">Data</th>
                          <th className="text-left py-2">Cliente</th>
                          <th className="text-left py-2">Itens</th>
                          <th className="text-left py-2">Pagamento</th>
                          <th className="text-left py-2">Entrega</th>
                          <th className="text-left py-2">Pago</th>
                          <th className="text-right py-2">Total</th>
                          <th className="text-right py-2">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {vendasPendentes.map((v) => (
                          <tr
                            key={v.id}
                            className={`border-b border-amber-800/30 bg-amber-950/20 ${
                              vendaEditandoId === v.id ? 'bg-amber-900/40' : ''
                            }`}
                          >
                            <td className="py-2 quadro-titulo" data-label="Data">{formatDate(v.data)}</td>
                            <td className="py-2 font-medium" data-label="Cliente">{v.cliente}</td>
                            <td className="py-2 text-amber-200/90 quadro-texto" data-label="Itens">
                              {v.itens.length > 0 ? (
                                <div className="space-y-1">
                                  {v.itens.map((i) => (
                                    <div key={i.id}>
                                      {i.nome} — {formatQuantidadeUnidade(i.quantidade, i.unidade)}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-2" data-label="Pagamento">{v.formaPagamento}</td>
                            <CelulasEntregaPago venda={v} />
                            <td className="py-2 text-right font-semibold text-amber-100 tabular-nums" data-label="Total">
                              {formatCurrency(v.total)}
                              {vendaTemDesconto(v) && (
                                <div className="text-xs font-normal text-amber-400/70">
                                  desc. {formatarDescontoVenda(v)}
                                </div>
                              )}
                              {v.estoqueBaixado && (
                                <div className="text-xs font-normal text-amber-400/70">estoque baixado</div>
                              )}
                            </td>
                            <td className="py-2 text-right quadro-acoes" data-label="Ações">
                              <div className="flex flex-wrap justify-end gap-1">
                                {entregaAguardandoConfirmacao(v) && (
                                  <Btn variant="primary" className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight" onClick={() => confirmarEntregaVenda(v.id)}>
                                    Confirmar entrega
                                  </Btn>
                                )}
                                {!isVendaPaga(v) && (
                                  <Btn variant="primary" className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight" onClick={() => receberVenda(v.id)}>
                                    Receber
                                  </Btn>
                                )}
                                {!isVendaConcluida(v) && !vendaTemPendenciaConfirmacao(v) && (
                                  <Btn variant="primary" className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight" onClick={() => concluirVenda(v.id)}>
                                    Concluir
                                  </Btn>
                                )}
                                <Btn variant="secondary" className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight" onClick={() => editarVenda(v)}>
                                  Editar
                                </Btn>
                                <Btn variant="danger" className="!px-2.5 !py-1.5 text-xs whitespace-normal leading-tight" onClick={() => removerVenda(v.id)}>
                                  Excluir
                                </Btn>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="font-bold text-amber-100 border-t border-amber-700">
                          <td colSpan={6} className="py-3 text-right quadro-titulo" data-label="Total pendente">
                            Total pendente
                          </td>
                          <td className="py-3 text-right tabular-nums" data-label="Total">
                            {formatCurrency(resumoPendentes.valorTotal)}
                          </td>
                          <td className="quadro-vazio" />
                        </tr>
                      </tfoot>
                    </table>
                    </div>
                  </div>
                ) : (
                  <p className="text-amber-400/60 py-2">
                    Nenhuma venda pendente. A venda só sai desta lista quando a entrega e o pagamento estão confirmados.
                  </p>
                )}
              </Card>

              {painelVendas === 'historico' && (
                <PopupHistoricoVendas
                  vendas={vendasConcluidas}
                  destaqueId={vendaEditandoId}
                  onEditar={(venda) => {
                    setPainelVendas(null);
                    editarVenda(venda);
                  }}
                  onExcluir={removerVenda}
                  onReceber={receberVenda}
                  onConfirmarEntrega={confirmarEntregaVenda}
                  onFechar={fecharPainelVendas}
                />
              )}
              {painelVendas === 'produtos' && (
                <PopupProdutosMaisVendidos
                  produtos={rankingProdutos}
                  onFechar={fecharPainelVendas}
                />
              )}
              {painelVendas === 'clientes' && (
                <PopupMelhoresClientes
                  clientes={rankingClientes}
                  totalConcluidas={sumBy(
                    data.vendas.filter((v) => isVendaFinalizada(v)),
                    (v) => v.total
                  )}
                  onFechar={fecharPainelVendas}
                />
              )}
            </div>
          )}

          {/* PRODUÇÃO */}
          {activeTab === 'producao' && (
            <div>
              <SectionTitle
                action={
                  <>
                    <Btn variant="secondary" onClick={() => setPainelProducao('historico')}>
                      Histórico
                    </Btn>
                    <Btn variant="secondary" onClick={() => setPainelProducao('perdas')}>
                      Perdas
                    </Btn>
                  </>
                }
              >
                Produção
              </SectionTitle>
              <Card className="mb-6">
                {producaoEditandoId !== null && (
                  <p className="text-amber-300 text-sm mb-4">
                    Editando produção #{producaoEditandoId}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  <DateField
                    label="Data da produção"
                    value={novaProducao.data}
                    onChange={(data) => setNovaProducao((p) => ({ ...p, data }))}
                  />
                  <Field label="Lote">
                    <input
                      className={inputCls}
                      value={novaProducao.lote}
                      onChange={(e) => setNovaProducao((p) => ({ ...p, lote: e.target.value }))}
                    />
                  </Field>
                </div>

                <div className="mb-4 p-3 rounded-lg bg-amber-950/40 border border-amber-800/50 text-sm text-amber-300/90">
                  <p className="font-medium text-amber-200 mb-1">Cadeia produtiva do cacau</p>
                  <p className="text-xs leading-relaxed">
                    Amendoa de Cacau → Amêndoa Torrada → Nibs + Chá de Cacau → Licor de Cacau
                    {' → '}outros chocolates (com ingredientes adicionais)
                  </p>
                </div>

                <h4 className="text-amber-200 mb-2">1. Ingredientes (entrada)</h4>
                <p className="text-amber-400/70 text-xs mb-3">
                  Use matérias-primas (ex.: Amêndoa Torrada) ou produtos intermediários já produzidos.
                  Um produto gerado já basta; Nibs e Chá de Cacau podem ir no mesmo lote se você adicionar os dois.
                  A perda usada no valor do Nibs inclui o peso da casca. O Chá de Cacau permanece com o mesmo custo da matéria-prima.
                  O <strong>gás de cozinha</strong> e a <strong>embalagem</strong> também podem ser lançados: entram no custo do lote e são baixados do estoque, sem afetar o cálculo de perda.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                  <Field label="Ingrediente">
                    <select className={inputCls} value={ingredienteForm.nome} onChange={(e) => {
                      const item = ingredientesDisponiveis.find((i) => i.nome === e.target.value);
                      setIngredienteForm({ nome: e.target.value, quantidade: 0, valorUnit: item?.valorUnit ?? 0 });
                    }}>
                      <option value="">Selecione...</option>
                      {ingredientesDisponiveis.some((e) => e.origem === 'compra') && (
                        <optgroup label="Matérias-primas (compras)">
                          {ingredientesDisponiveis
                            .filter((e) => e.origem === 'compra')
                            .map((e) => (
                              <option key={`mp-${e.nome}`} value={e.nome}>
                                {e.nome} ({formatQuantidadeUnidade(e.quantidade, e.unidade)})
                              </option>
                            ))}
                        </optgroup>
                      )}
                      {ingredientesDisponiveis.some((e) => e.origem === 'producao') && (
                        <optgroup label="Produtos intermediários (produção)">
                          {ingredientesDisponiveis
                            .filter((e) => e.origem === 'producao')
                            .map((e) => (
                              <option key={`pi-${e.nome}`} value={e.nome}>
                                {e.nome} ({formatQuantidadeUnidade(e.quantidade, e.unidade)})
                              </option>
                            ))}
                        </optgroup>
                      )}
                      {ingredientesDisponiveis.some((e) => e.origem === 'energia') && (
                        <optgroup label="Energia (gás de cozinha)">
                          {ingredientesDisponiveis
                            .filter((e) => e.origem === 'energia')
                            .map((e) => (
                              <option key={`en-${e.nome}`} value={e.nome}>
                                {e.nome} ({formatQuantidadeUnidade(e.quantidade, e.unidade)})
                              </option>
                            ))}
                        </optgroup>
                      )}
                      {ingredientesDisponiveis.some((e) => e.origem === 'embalagem') && (
                        <optgroup label="Embalagem">
                          {ingredientesDisponiveis
                            .filter((e) => e.origem === 'embalagem')
                            .map((e) => (
                              <option key={`emb-${e.nome}`} value={e.nome}>
                                {e.nome} ({formatQuantidadeUnidade(e.quantidade, e.unidade)})
                              </option>
                            ))}
                        </optgroup>
                      )}
                    </select>
                  </Field>
                  <Field label="Quantidade">
                    <input type="number" step="0.001" className={inputCls} value={ingredienteForm.quantidade} onChange={(e) => setIngredienteForm({ ...ingredienteForm, quantidade: +e.target.value })} />
                  </Field>
                  <Field label="Valor Unitário (R$)">
                    <input type="number" step="0.01" className={inputCls} value={ingredienteForm.valorUnit} onChange={(e) => setIngredienteForm({ ...ingredienteForm, valorUnit: +e.target.value })} />
                  </Field>
                </div>
                <Btn variant="secondary" onClick={adicionarIngrediente}>+ Ingrediente</Btn>
                {novaProducao.ingredientes.length > 0 && (
                  <div className="mt-3 text-sm space-y-1 mb-6">
                    {novaProducao.ingredientes.map((ing, idx) => (
                      <div key={idx} className="flex justify-between items-center text-amber-200 gap-2">
                        <span>
                          {ing.nome}
                          {ing.tipo === 'Energia'
                            ? ' (gás)'
                            : ing.tipo === 'Embalagem'
                              ? ' (embalagem)'
                              : ing.tipo === 'ProdutoAcabado'
                                ? ' (intermediário)'
                                : ''}
                          : {formatQuantidadeUnidade(ing.quantidade, ing.unidade ?? 'kg')} — {formatCurrency(ing.quantidade * ing.valorUnit)}
                        </span>
                        <Btn variant="danger" className="px-2 py-1" onClick={() => removerIngredienteLista(idx)}>✕</Btn>
                      </div>
                    ))}
                    <div className="pt-2 space-y-0.5 text-amber-100">
                      <div className="flex justify-between gap-2">
                        <span>Custo da matéria-prima</span>
                        <span>{formatCurrency(custoMassaForm)}</span>
                      </div>
                      {insumosEnergiaProducao(novaProducao.ingredientes).length > 0 && (
                        <div className="flex justify-between gap-2 text-amber-200">
                          <span>Custo do gás de cozinha</span>
                          <span>{formatCurrency(custoGasForm)}</span>
                        </div>
                      )}
                      {insumosEmbalagemProducao(novaProducao.ingredientes).length > 0 && (
                        <div className="flex justify-between gap-2 text-amber-200">
                          <span>Custo da embalagem</span>
                          <span>{formatCurrency(custoEmbalagemForm)}</span>
                        </div>
                      )}
                      <div className="flex justify-between gap-2 font-semibold">
                        <span>Custo total do lote</span>
                        <span>{formatCurrency(custoMassaForm + custoGasForm + custoEmbalagemForm)}</span>
                      </div>
                    </div>
                  </div>
                )}

                <h4 className="text-amber-200 mb-2">2. Produtos gerados (saída)</h4>
                {coprodutosDoLote.length >= 2 && (
                  <p className="text-amber-400/80 text-xs mb-3">
                    A quebra da Amêndoa Torrada pode gerar <strong>{coprodutosDoLote.join(' e ')}</strong> no mesmo lote.
                    Um produto já basta; use + Produto gerado se quiser lançar os dois.
                  </p>
                )}
                {coprodutosDoLote.length < 2 && ingredientesSugeridos.length > 0 && (
                  <p className="text-amber-400/80 text-xs mb-3">
                    Ingredientes sugeridos para <strong>{primeiroProdutoNome || 'este produto'}</strong>:{' '}
                    {ingredientesSugeridos.join(', ')}. Outros ingredientes também podem ser adicionados.
                  </p>
                )}
                <div className="space-y-3 mb-4">
                  {novaProducao.produtos.map((prod, idx) => {
                    const nomesIngredientesMassa = ingredientesMassaProducao(
                      novaProducao.ingredientes
                    ).map((ing) => ing.nome);
                    const sugestoesProduto = sugestoesNomeProduto(
                      catalogoProdutosProducao,
                      nomesIngredientesMassa,
                      prod.nome
                    );
                    const avisoPercentual = divergenciaPercentualProduto(
                      prod.nome,
                      nomesIngredientesMassa
                    );
                    return (
                    <div key={idx} className="rounded-xl border border-amber-800/40 p-3 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-7 gap-3 items-end">
                        <div className="sm:col-span-3 relative">
                          <Field label={idx === 0 ? 'Produto' : `Produto ${idx + 1}`}>
                            <input
                              data-produto-saida
                              className={inputCls}
                              value={prod.nome}
                              autoComplete="off"
                              onFocus={() => setProdutoSaidaFoco(idx)}
                              onBlur={() =>
                                setProdutoSaidaFoco((atual) => (atual === idx ? null : atual))
                              }
                              onChange={(e) => {
                                const nome = e.target.value;
                                const sugestao = sugestaoProdutoSaida(data.producoes, nome);
                                atualizarProdutoSaida(idx, { nome, ...sugestao });
                              }}
                              placeholder="Digite ou escolha um produto"
                            />
                          </Field>
                          {produtoSaidaFoco === idx && sugestoesProduto.length > 0 && (
                            <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-amber-700/60 bg-[#2c2118] shadow-lg">
                              {sugestoesProduto.map((nome) => (
                                <li key={nome}>
                                  <button
                                    type="button"
                                    className="w-full min-h-[44px] px-3 py-2.5 text-left text-sm text-amber-100 hover:bg-amber-800/60"
                                    onPointerDown={(e) => {
                                      e.preventDefault();
                                      const sugestao = sugestaoProdutoSaida(data.producoes, nome);
                                      atualizarProdutoSaida(idx, { nome, ...sugestao });
                                      setProdutoSaidaFoco(null);
                                    }}
                                  >
                                    {nome}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div className="sm:col-span-2">
                          <Field label={prod.fracionar ? 'Quantidade (un)' : 'Quantidade'}>
                            <input
                              type="number"
                              step="0.001"
                              min={0}
                              className={inputCls}
                              value={prod.quantidade || ''}
                              onChange={(e) =>
                                atualizarProdutoSaida(idx, { quantidade: +e.target.value })
                              }
                            />
                          </Field>
                        </div>
                        <div className="sm:col-span-1">
                          <Field label="Un.">
                            <input
                              className={inputCls}
                              value={prod.fracionar ? UNIDADE_FRACIONADA : prod.unidade}
                              disabled={prod.fracionar}
                              onChange={(e) => {
                                const unidade = e.target.value;
                                if (ehUnidadeContagem(unidade)) {
                                  atualizarProdutoSaida(idx, {
                                    unidade: UNIDADE_FRACIONADA,
                                    fracionar: true,
                                  });
                                  return;
                                }
                                atualizarProdutoSaida(idx, { unidade, fracionar: false });
                              }}
                            />
                          </Field>
                        </div>
                        <div className="sm:col-span-1 pb-1">
                          <Btn
                            variant="danger"
                            className="w-full"
                            onClick={() => removerProdutoSaida(idx)}
                          >
                            ✕
                          </Btn>
                        </div>
                      </div>
                      {avisoPercentual && (
                        <p className="text-xs text-amber-300">
                          Este nome está com {avisoPercentual.percentualProduto}%. O ingrediente lançado é {avisoPercentual.percentualIngrediente}% ({avisoPercentual.ingrediente}).
                        </p>
                      )}
                      <label className="flex items-start gap-2 text-sm text-amber-200 cursor-pointer">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 shrink-0 accent-amber-500"
                          checked={prod.fracionar}
                          onChange={(e) => {
                            const fracionar = e.target.checked;
                            if (fracionar) {
                              atualizarProdutoSaida(idx, {
                                fracionar: true,
                                unidade: UNIDADE_FRACIONADA,
                              });
                              return;
                            }
                            atualizarProdutoSaida(idx, {
                              fracionar: false,
                              unidade:
                                ingredientesMassaProducao(novaProducao.ingredientes)[0]?.unidade ||
                                'kg',
                            });
                          }}
                        />
                        <span>
                          Produzir em unidades
                          <span className="block text-xs text-amber-400/80 font-normal">
                            A quantidade é o número de unidades, por exemplo 66 barras. O peso não entra nesse produto.
                          </span>
                        </span>
                      </label>
                    </div>
                    );
                  })}
                  <Btn variant="secondary" onClick={adicionarProdutoSaida}>
                    + Produto gerado
                  </Btn>
                </div>

                {novaProducao.produtos.some((p) => p.fracionar && p.quantidade > 0) && (
                  <p className="text-sm text-amber-300/90 mb-4 bg-amber-950/40 border border-amber-800/50 rounded-lg px-3 py-2">
                    Saída em unidades:{' '}
                    <strong>
                      {novaProducao.produtos
                        .filter((p) => p.fracionar && p.quantidade > 0)
                        .map((p) => `${p.nome.trim() || 'Produto'} ${formatQuantidadeUnidade(p.quantidade, UNIDADE_FRACIONADA)}`)
                        .join(' + ')}
                    </strong>
                    . O peso não entra nessa quantidade.
                  </p>
                )}
                {resumoPerdaProducao &&
                  loteConsideraPerda(
                    novaProducao.produtos
                      .filter((p) => p.nome.trim() && p.quantidade > 0)
                      .map((p) => ({
                        nome: p.nome.trim(),
                        quantidade: p.quantidade,
                        unidade: produtoFormEmUnidade(p) ? UNIDADE_FRACIONADA : (p.unidade || 'kg').trim() || 'kg',
                      }))
                  ) &&
                  novaProducao.produtos.some((p) => p.quantidade > 0 && !p.fracionar) && (
                  <p className="text-sm text-amber-300/90 mb-4 bg-amber-950/40 border border-amber-800/50 rounded-lg px-3 py-2">
                    Entrada: <strong>{formatQuantidadeUnidade(resumoPerdaProducao.entrada, resumoPerdaProducao.unidade)}</strong>
                    {' → '}
                    Saída: <strong>{formatQuantidadeUnidade(resumoPerdaProducao.saida, resumoPerdaProducao.unidade)}</strong>
                    {' — '}
                    Perda: <strong>{formatQuantidadeUnidade(resumoPerdaProducao.perdaQuantidade, resumoPerdaProducao.unidade)}</strong>
                    {' '}({resumoPerdaProducao.perdaPercentual}%)
                    {novaProducao.produtos.some((p) => p.fracionar) && (
                      <span className="block text-xs text-amber-400/80 mt-1">
                        Produtos em unidades ficam de fora dessa perda de peso.
                      </span>
                    )}
                    {resumoPerdaProducao.pesoCasca > 0 && (
                      <span className="block text-xs text-amber-400/80 mt-1">
                        Inclui {formatQuantidadeUnidade(resumoPerdaProducao.pesoCasca, resumoPerdaProducao.unidade)} de casca no cálculo do valor do Nibs.
                      </span>
                    )}
                  </p>
                )}
                {custosSaidaForm.length > 0 && (
                  <p className="text-sm text-amber-300/90 mb-4 bg-amber-950/40 border border-amber-800/50 rounded-lg px-3 py-2">
                    {custosSaidaForm.map((prod) => {
                      const unitario = prod.quantidade > 0 ? (prod.custoAlocado ?? 0) / prod.quantidade : 0;
                      const mantem = produtoMantemCustoSemPerda(prod.nome);
                      return (
                        <span key={prod.nome} className="block">
                          <strong>{prod.nome}</strong>
                          {': '}
                          {formatCurrency(unitario)}/{prod.unidade}
                          {mantem
                            ? ' — mesmo custo da matéria-prima, sem a perda'
                            : resumoPerdaProducao?.pesoCasca
                              ? ' — inclui a perda e o peso da casca'
                              : ' — inclui a perda'}
                        </span>
                      );
                    })}
                    {custoMassaUnitarioForm && (
                      <span className="block text-xs text-amber-400/80 mt-1">
                        Matéria-prima: {formatCurrency(custoMassaUnitarioForm.valor)}/{custoMassaUnitarioForm.unidade}.
                      </span>
                    )}
                  </p>
                )}
                {novaProducao.ingredientes.length > 0 &&
                  !totalEntradaIngredientes(novaProducao.ingredientes) && (
                    <p className="text-sm text-amber-400 mb-4">
                      {ingredientesMassaProducao(novaProducao.ingredientes).length === 0
                        ? 'Informe também a matéria-prima do lote. Gás e embalagem entram no custo, mas a perda é calculada pela massa.'
                        : 'Para calcular a perda, as matérias-primas devem usar a mesma unidade dos produtos gerados.'}
                    </p>
                  )}

                <div className="flex flex-wrap gap-3 mt-4">
                  <Btn onClick={registrarProducao}>
                    {producaoEditandoId !== null ? 'Salvar alterações' : 'Registrar Produção'}
                  </Btn>
                  {producaoEditandoId !== null && (
                    <Btn variant="secondary" onClick={cancelarEdicaoProducao}>Cancelar</Btn>
                  )}
                </div>
              </Card>
              {painelProducao === 'historico' && (
                <PopupHistoricoProducoes
                  producoes={data.producoes}
                  destaqueId={producaoEditandoId}
                  onEditar={(producao) => {
                    setPainelProducao(null);
                    editarProducao(producao);
                  }}
                  onExcluir={removerProducao}
                  onFechar={fecharPainelProducao}
                />
              )}
              {painelProducao === 'perdas' && (
                <PopupTotalPerdas perdas={totalPerdasPorProduto} onFechar={fecharPainelProducao} />
              )}
            </div>
          )}

          {/* PRECIFICAÇÃO */}
          {activeTab === 'precificacao' && (
            <div>
              <SectionTitle>Precificação</SectionTitle>
              <Card className="mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <Field label="Produto Acabado">
                    <select className={inputCls} value={produtoPreco} onChange={(e) => setProdutoPreco(e.target.value)}>
                      <option value="">Selecione...</option>
                      {produtosParaPrecificacao.map((p) => (
                        <option key={p.nome} value={p.nome}>
                          {p.nome}
                          {p.quantidade > 0 ? ` (${formatQuantidadeUnidade(p.quantidade, p.unidade)})` : ' (sem estoque)'}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Margem de Lucro (%)">
                    <input type="number" className={inputCls} value={margemLucro} onChange={(e) => setMargemLucro(+e.target.value)} />
                  </Field>
                  <DateField
                    label="Data do registro"
                    value={dataPreco}
                    onChange={setDataPreco}
                  />
                </div>
                {produtoSelecionado && (
                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-[#2c2118] rounded-xl p-4">
                      <div className="text-amber-300 text-sm">Custo Unitário</div>
                      <div className="text-2xl font-bold">{formatCurrency(custoProduto)}</div>
                      <div className="text-xs text-amber-400/70 mt-1">
                        por {produtoSelecionado.unidade}
                        {produtoSelecionado.origemCusto === 'producao' && ' · da produção'}
                        {produtoSelecionado.origemCusto === 'historico' && ' · do histórico'}
                        {produtoSelecionado.origemCusto === 'estoque' && ' · do estoque'}
                      </div>
                    </div>
                    <div className="bg-[#2c2118] rounded-xl p-4">
                      <div className="text-amber-300 text-sm">Margem ({margemLucro}%)</div>
                      <div className="text-2xl font-bold">{formatCurrency(custoProduto * margemLucro / 100)}</div>
                    </div>
                    <div className="bg-amber-700/30 rounded-xl p-4 border border-amber-500">
                      <div className="text-amber-200 text-sm">Preço Sugerido</div>
                      <div className="text-3xl font-bold text-amber-50">{formatCurrency(precoSugerido)}</div>
                      <div className="text-xs text-amber-200/70 mt-1">por {produtoSelecionado.unidade}</div>
                    </div>
                  </div>
                )}
                {ultimoPrecoProduto && produtoPreco && (
                  <p className="mt-4 text-sm text-amber-300/80">
                    Último preço registrado para <strong>{produtoPreco}</strong>:{' '}
                    <strong>{formatCurrency(ultimoPrecoProduto.precoSugerido)}</strong> em{' '}
                    {formatDate(ultimoPrecoProduto.data)} (margem {ultimoPrecoProduto.margemLucro}%)
                    {precosDoProdutoSelecionado.length > 1 && (
                      <> · {precosDoProdutoSelecionado.length} registros no histórico</>
                    )}
                  </p>
                )}
                <div className="mt-4">
                  <Btn onClick={registrarPreco}>Registrar preço</Btn>
                </div>
                {produtosParaPrecificacao.length === 0 && (
                  <p className="mt-4 text-amber-400/60">Cadastre produtos acabados no estoque ou via produção.</p>
                )}
              </Card>

              <Card>
                <h3 className="text-lg font-semibold text-amber-200 mb-1">
                  Histórico de preços gerados
                </h3>
                <p className="text-amber-400/70 text-sm mb-4">
                  Todas as precificações anteriores ficam registradas aqui
                  {produtoPreco
                    ? ` (registros de ${produtoPreco} destacados).`
                    : '.'}
                </p>
                {precosExibidos.length > 0 ? (
                  <div className="table-scroll">
                    <table className="w-full text-sm min-w-[640px]">
                      <thead>
                        <tr className="text-amber-300 border-b border-amber-700">
                          <th className="text-left py-2">Data</th>
                          <th className="text-left py-2">Produto</th>
                          <th className="text-right py-2">Custo</th>
                          <th className="text-right py-2">Margem</th>
                          <th className="text-right py-2">Preço</th>
                          <th className="text-right py-2 w-24">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {precosExibidos.map((p) => {
                          const destacado =
                            !!produtoPreco && nomeProdutoIgual(p.produto, produtoPreco);
                          return (
                            <tr
                              key={p.id}
                              className={`border-b border-amber-800/30 ${
                                destacado ? 'bg-amber-900/35' : ''
                              }`}
                            >
                              <td className="py-2">{formatDate(p.data)}</td>
                              <td className="py-2">{p.produto}</td>
                              <td className="py-2 text-right">
                                {formatCurrency(p.custoUnitario)}
                                <span className="text-xs text-amber-400/60"> /{p.unidade}</span>
                              </td>
                              <td className="py-2 text-right">{p.margemLucro}%</td>
                              <td className="py-2 text-right font-semibold text-amber-100">
                                {formatCurrency(p.precoSugerido)}
                              </td>
                              <td className="py-2 text-right">
                                <Btn variant="danger" className="px-2 py-1" onClick={() => removerPreco(p.id)}>
                                  Excluir
                                </Btn>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-amber-400/60 py-2">
                    Nenhum preço registrado ainda. Calcule e clique em &quot;Registrar preço&quot;.
                  </p>
                )}
              </Card>
            </div>
          )}

          {/* CARTÕES */}
          {activeTab === 'cartoes' && (
            <div>
              <SectionTitle>Cartões — empréstimos e quitações</SectionTitle>
              <p className="text-amber-400/70 text-sm mb-4">
                Compra no cartão abre um empréstimo. O pagamento da fatura é lançado aqui como quitação (saída no Caixa ou no Banco).
              </p>
              <Card className="mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Nome do Cartão"><input className={inputCls} value={novoCartao.nome} onChange={(e) => setNovoCartao({ ...novoCartao, nome: e.target.value })} /></Field>
                  <Field label="Limite (R$)"><input type="number" className={inputCls} value={novoCartao.limite} onChange={(e) => setNovoCartao({ ...novoCartao, limite: +e.target.value })} /></Field>
                </div>
                <Btn className="mt-4" onClick={adicionarCartao}>Adicionar Cartão</Btn>
              </Card>
              <Card className="mb-4">
                <Field label="Cotação do dólar (R$)">
                  <input
                    type="number"
                    step="0.0001"
                    min={0}
                    className={`${inputCls} max-w-xs`}
                    value={cotacaoDolar || ''}
                    onChange={(e) => setCotacaoDolar(+e.target.value)}
                    placeholder="Ex: 5.50"
                  />
                </Field>
                <p className="text-amber-400/60 text-sm mt-2">
                  Usada para converter o total parcelado de cada cartão em dólar.
                </p>
              </Card>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                {cartoesExibicao.map((c: CartaoModel) => {
                  const saldoDevedor = saldoDevedorCartao(emprestimosCartao, c.nome);
                  const emprestado = totalEmprestadoCartao(emprestimosCartao, c.nome);
                  const quitado = totalQuitadoCartao(emprestimosCartao, c.nome);
                  const parcelaMesAtual = valorParcelaNoMes(parcelasMensais, mesAtual, c.nome);
                  const disponivel =
                    c.limite != null ? Math.max(0, arredondarDinheiro((c.limite ?? 0) - saldoDevedor)) : null;
                  const cadastrado = c.id > 0;
                  return (
                    <Card key={c.id}>
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="text-lg font-bold">{c.nome}</div>
                          {cadastrado && (
                            <div className="text-amber-300 text-sm">Limite: {formatCurrency(c.limite ?? 0)}</div>
                          )}
                          {disponivel != null && (
                            <div className="text-amber-300 text-sm">Disponível: {formatCurrency(disponivel)}</div>
                          )}
                          <div className="text-amber-300 text-sm">Emprestado: {formatCurrency(emprestado)}</div>
                          <div className="text-amber-300 text-sm">Quitado: {formatCurrency(quitado)}</div>
                          <div className="text-amber-100 text-sm font-medium">
                            Saldo devedor: {formatCurrency(saldoDevedor)}
                          </div>
                          <div className="text-amber-300 text-sm">
                            Parcela em aberto {formatMesAno(mesAtual)}: {formatCurrency(parcelaMesAtual)}
                          </div>
                          {cotacaoDolar > 0 && (
                            <div className="text-amber-200 text-sm mt-1">
                              Saldo em dólar: {formatUsd(brlParaUsd(saldoDevedor, cotacaoDolar) ?? 0)}
                            </div>
                          )}
                        </div>
                        {cadastrado && (
                          <Btn variant="danger" onClick={() => removerCartao(c.id)}>✕</Btn>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-1">Registrar quitação</h4>
                <p className="text-amber-400/70 text-xs mb-4">
                  Pague o empréstimo com dinheiro do Caixa ou do Banco. O saldo do cartão diminui e a saída financeira é lançada automaticamente.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <DateField
                    label="Data do pagamento"
                    value={novaQuitacao.data}
                    onChange={(dataQuitacao) => setNovaQuitacao((p) => ({ ...p, data: dataQuitacao }))}
                  />
                  <Field label="Empréstimo">
                    <select
                      className={inputCls}
                      value={novaQuitacao.compraId || ''}
                      onChange={(e) => {
                        const compraId = +e.target.value;
                        const emp = emprestimosCartao.find((x) => x.compraId === compraId);
                        if (!emp) {
                          setNovaQuitacao((p) => ({ ...p, compraId: 0, valor: 0 }));
                          return;
                        }
                        selecionarEmprestimoQuitacao(emp.compraId, emp.saldo, emp.valorParcela);
                      }}
                    >
                      <option value="">Selecione...</option>
                      {emprestimosAbertos.map((e) => (
                        <option key={e.compraId} value={e.compraId}>
                          {formatDate(e.data)} — {e.fornecedor} ({e.cartao}) · saldo {formatCurrency(e.saldo)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Valor (R$)">
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      className={inputCls}
                      value={novaQuitacao.valor || ''}
                      onChange={(e) => setNovaQuitacao((p) => ({ ...p, valor: +e.target.value }))}
                    />
                  </Field>
                  <Field label="Pagar de">
                    <select
                      className={inputCls}
                      value={novaQuitacao.origem}
                      onChange={(e) =>
                        setNovaQuitacao((p) => ({ ...p, origem: e.target.value as OrigemQuitacaoCartao }))
                      }
                    >
                      <option value="banco">Banco</option>
                      <option value="caixa">Caixa</option>
                    </select>
                  </Field>
                  {novaQuitacao.origem === 'banco' && (
                    <Field label="Banco">
                      <select
                        className={inputCls}
                        value={novaQuitacao.banco || data.bancos[0]?.nome || ''}
                        onChange={(e) => setNovaQuitacao((p) => ({ ...p, banco: e.target.value }))}
                      >
                        {data.bancos.map((b) => (
                          <option key={b.id} value={b.nome}>{b.nome}</option>
                        ))}
                      </select>
                    </Field>
                  )}
                  <Field label="Descrição (opcional)">
                    <input
                      className={inputCls}
                      value={novaQuitacao.descricao}
                      onChange={(e) => setNovaQuitacao((p) => ({ ...p, descricao: e.target.value }))}
                      placeholder="Ex.: fatura Ourocard agosto"
                    />
                  </Field>
                </div>
                <Btn className="mt-4" onClick={registrarQuitacao}>Registrar quitação</Btn>
              </Card>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-1">Empréstimos (compras no cartão)</h4>
                <p className="text-amber-400/70 text-xs mb-4">
                  Cada compra aparece com a data, o valor total e a situação: quitada ou com valor parcial devido. Clique para ver as parcelas.
                </p>
                <div className="table-scroll">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Data</th>
                        <th className="text-left py-2">Fornecedor</th>
                        <th className="text-left py-2">Cartão</th>
                        <th className="text-right py-2">Total</th>
                        <th className="text-left py-2">Situação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emprestimosCartao.map((e) => (
                        <tr
                          key={e.compraId}
                          role="button"
                          tabIndex={0}
                          aria-label={`Abrir compra de ${e.fornecedor} em ${formatDate(e.data)}, total ${formatCurrency(e.total)}, ${
                            e.status === 'quitado'
                              ? 'quitada'
                              : e.status === 'parcial'
                                ? `parcial devido ${formatCurrency(e.saldo)}`
                                : 'em aberto'
                          }`}
                          className="border-b border-amber-800/30 cursor-pointer hover:bg-amber-900/30"
                          onClick={() => setEmprestimoAbertoId(e.compraId)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              setEmprestimoAbertoId(e.compraId);
                            }
                          }}
                        >
                          <td className="py-2">{formatDate(e.data)}</td>
                          <td className="py-2">{e.fornecedor}</td>
                          <td className="py-2">{e.cartao}</td>
                          <td className="py-2 text-right font-medium">{formatCurrency(e.total)}</td>
                          <td className="py-2">
                            {e.status === 'quitado' ? (
                              <Selo tone="ok">Quitada</Selo>
                            ) : e.status === 'parcial' ? (
                              <span className="text-amber-100">
                                Parcial {formatCurrency(e.saldo)}
                              </span>
                            ) : (
                              <span className="text-amber-400/80">Em aberto</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {emprestimosCartao.length === 0 && (
                  <p className="text-amber-400/60 py-4">
                    Nenhum empréstimo. Em Compras, use forma de pagamento Cartão.
                  </p>
                )}
              </Card>
              {emprestimoAberto && (
                <PopupEmprestimoCompra
                  emprestimo={emprestimoAberto}
                  parcelas={parcelasEmprestimoAberto}
                  dataPagamento={novaQuitacao.data}
                  origem={novaQuitacao.origem}
                  banco={novaQuitacao.banco}
                  bancos={data.bancos}
                  onDataPagamento={(dataPagamento) =>
                    setNovaQuitacao((p) => ({ ...p, data: dataPagamento }))
                  }
                  onOrigem={(origem) => setNovaQuitacao((p) => ({ ...p, origem }))}
                  onBanco={(banco) => setNovaQuitacao((p) => ({ ...p, banco }))}
                  onQuitar={quitarParcelaEmprestimo}
                  onFechar={() => setEmprestimoAbertoId(null)}
                />
              )}
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-4">Histórico de quitações</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Data</th>
                        <th className="text-left py-2">Cartão</th>
                        <th className="text-left py-2">Descrição</th>
                        <th className="text-left py-2">Origem</th>
                        <th className="text-right py-2">Valor</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {quitacoesOrdenadas.map((q) => (
                        <tr key={q.id} className="border-b border-amber-800/30">
                          <td className="py-2">{formatDate(q.data)}</td>
                          <td className="py-2">{q.cartao}</td>
                          <td className="py-2">{q.descricao || '—'}</td>
                          <td className="py-2">
                            {q.origem === 'caixa' ? 'Caixa' : `Banco${q.banco ? ` (${q.banco})` : ''}`}
                          </td>
                          <td className="py-2 text-right">{formatCurrency(q.valor)}</td>
                          <td className="py-2 text-right">
                            <Btn variant="danger" onClick={() => removerQuitacao(q.id)}>Estornar</Btn>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {quitacoesOrdenadas.length === 0 && (
                  <p className="text-amber-400/60 py-4">Nenhuma quitação registrada ainda.</p>
                )}
              </Card>
              <Card>
                <h4 className="text-amber-200 font-medium mb-4">Parcelas em aberto por cartão e por mês</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[480px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Mês</th>
                        {cartoesExibicao.map((c) => (
                          <th key={c.id} className="text-right py-2">{c.nome}</th>
                        ))}
                        <th className="text-right py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mesesParcelas.map((mes) => (
                        <tr
                          key={mes}
                          className={`border-b border-amber-800/30 ${mes === mesAtual ? 'bg-amber-900/30' : ''}`}
                        >
                          <td className="py-2">{formatMesAno(mes)}</td>
                          {cartoesExibicao.map((c) => {
                            const valor = valorParcelaNoMes(parcelasMensais, mes, c.nome);
                            return (
                              <td key={c.id} className="py-2 text-right text-amber-200">
                                {valor > 0 ? formatCurrency(valor) : '—'}
                              </td>
                            );
                          })}
                          <td className="py-2 text-right font-medium">{formatCurrency(totalParcelasMes(parcelasMensais, mes))}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold text-amber-100 border-t border-amber-700">
                        <td className="py-3">Total por cartão</td>
                        {cartoesExibicao.map((c) => (
                          <td key={c.id} className="py-3 text-right">
                            {formatCurrency(totalParcelasCartao(parcelasMensais, c.nome))}
                          </td>
                        ))}
                        <td className="py-3 text-right">
                          {formatCurrency(sumBy(parcelasMensais, (p) => p.valor))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                {mesesParcelas.length === 0 && (
                  <p className="text-amber-400/60 py-4">Nenhuma parcela em aberto.</p>
                )}
              </Card>
            </div>
          )}

          {/* CAIXA */}
          {activeTab === 'caixa' && (
            <div>
              <SectionTitle action={<Btn variant="secondary" onClick={() => gerarPdfFinanceiro(data, 'caixa')}>📄 PDF</Btn>}>
                Caixa — Saldo: {formatCurrency(saldoCaixa)}
              </SectionTitle>
              <Card className="mb-6">
                {movCaixaEditandoId !== null && (
                  <p className="text-amber-300 text-sm mb-4">Editando lançamento #{movCaixaEditandoId}</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <DateField
                    label="Data do movimento"
                    value={movCaixa.data}
                    onChange={(data) => setMovCaixa((p) => ({ ...p, data }))}
                  />
                  <Field label="Descrição"><input className={inputCls} value={movCaixa.descricao} onChange={(e) => setMovCaixa((p) => ({ ...p, descricao: e.target.value }))} /></Field>
                  <Field label="Tipo">
                    <select className={inputCls} value={movCaixa.tipo} onChange={(e) => setMovCaixa((p) => ({ ...p, tipo: e.target.value as 'entrada' | 'saida' }))}>
                      <option value="entrada">Entrada</option><option value="saida">Saída</option>
                    </select>
                  </Field>
                  <Field label="Valor (R$)"><input type="number" step="0.01" className={inputCls} value={movCaixa.valor} onChange={(e) => setMovCaixa((p) => ({ ...p, valor: +e.target.value }))} /></Field>
                  <Field label="Categoria"><input className={inputCls} value={movCaixa.categoria} onChange={(e) => setMovCaixa((p) => ({ ...p, categoria: e.target.value }))} /></Field>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Btn onClick={registrarMovCaixa}>
                    {movCaixaEditandoId !== null ? 'Salvar alterações' : 'Registrar Movimento'}
                  </Btn>
                  {movCaixaEditandoId !== null && (
                    <Btn variant="secondary" onClick={resetFormMovCaixa}>Cancelar</Btn>
                  )}
                </div>
              </Card>
              <Card>
                <h4 className="text-amber-200 font-medium mb-4">Histórico de lançamentos</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Data</th>
                        <th className="text-left py-2">Descrição</th>
                        <th className="text-left py-2">Tipo</th>
                        <th className="text-right py-2">Valor</th>
                        <th className="text-right py-2 w-32">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.movimentosCaixa.slice().reverse().map((m) => (
                        <tr
                          key={m.id}
                          className={`border-b border-amber-800/30 ${movCaixaEditandoId === m.id ? 'bg-amber-900/30' : ''}`}
                        >
                          <td className="py-2">{formatDate(m.data)}</td>
                          <td className="py-2">
                            {m.descricao}
                            {m.referencia && <span className="text-amber-500/70 text-xs ml-1">(auto)</span>}
                          </td>
                          <td className={`py-2 ${m.tipo === 'entrada' ? 'text-green-400' : 'text-red-400'}`}>
                            {m.tipo === 'entrada' ? '↑ Entrada' : '↓ Saída'}
                          </td>
                          <td className="py-2 text-right">{formatCurrency(m.valor)}</td>
                          <td className="py-2 text-right whitespace-nowrap">
                            {!m.referencia ? (
                              <>
                                <Btn variant="secondary" onClick={() => editarMovCaixa(m)}>Editar</Btn>
                                {' '}
                                <Btn variant="danger" onClick={() => removerMovCaixa(m)}>Excluir</Btn>
                              </>
                            ) : (
                              <span className="text-amber-500/60 text-xs">
                                {m.referencia.startsWith('quitacao-') ? 'Quitação cartão' : 'Compras/Vendas'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* BANCO */}
          {activeTab === 'banco' && (
            <div>
              <SectionTitle action={<Btn variant="secondary" onClick={() => gerarPdfFinanceiro(data, 'banco')}>📄 PDF</Btn>}>
                Banco — Saldo: {formatCurrency(saldoBanco)}
              </SectionTitle>
              <Card className="mb-6">
                <h4 className="text-amber-200 font-medium mb-4">Cadastro de banco</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label="Nome do banco">
                    <input className={inputCls} value={novoBanco.nome} onChange={(e) => setNovoBanco((p) => ({ ...p, nome: e.target.value }))} />
                  </Field>
                  <Field label="Agência">
                    <input className={inputCls} value={novoBanco.agencia} onChange={(e) => setNovoBanco((p) => ({ ...p, agencia: e.target.value }))} />
                  </Field>
                  <Field label="Conta">
                    <input className={inputCls} value={novoBanco.conta} onChange={(e) => setNovoBanco((p) => ({ ...p, conta: e.target.value }))} />
                  </Field>
                </div>
                <Btn className="mt-4" onClick={adicionarBanco}>Adicionar Banco</Btn>
              </Card>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                {data.bancos.map((b: BancoModel) => (
                  <Card key={b.id}>
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-lg font-bold">{b.nome}</div>
                        {b.agencia && <div className="text-amber-300 text-sm">Agência: {b.agencia}</div>}
                        {b.conta && <div className="text-amber-300 text-sm">Conta: {b.conta}</div>}
                        <div className="text-amber-300 text-sm mt-1">
                          Saldo: {formatCurrency(calcSaldoBanco(data.movimentosBanco, b.nome))}
                        </div>
                      </div>
                      <Btn variant="danger" onClick={() => removerBanco(b.id)}>✕</Btn>
                    </div>
                  </Card>
                ))}
              </div>
              <Card className="mb-6">
                {movBancoEditandoId !== null && (
                  <p className="text-amber-300 text-sm mb-4">Editando lançamento #{movBancoEditandoId}</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <DateField
                    label="Data do movimento"
                    value={movBanco.data}
                    onChange={(data) => setMovBanco((p) => ({ ...p, data }))}
                  />
                  <Field label="Banco">
                    <select
                      className={inputCls}
                      value={movBanco.bancoId}
                      onChange={(e) => setMovBanco((p) => ({ ...p, bancoId: +e.target.value }))}
                    >
                      {data.bancos.map((b) => (
                        <option key={b.id} value={b.id}>{b.nome}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Descrição">
                    <input className={inputCls} value={movBanco.descricao} onChange={(e) => setMovBanco((p) => ({ ...p, descricao: e.target.value }))} />
                  </Field>
                  <Field label="Tipo">
                    <select className={inputCls} value={movBanco.tipo} onChange={(e) => setMovBanco((p) => ({ ...p, tipo: e.target.value as 'entrada' | 'saida' }))}>
                      <option value="entrada">Entrada</option><option value="saida">Saída</option>
                    </select>
                  </Field>
                  <Field label="Valor (R$)">
                    <input type="number" step="0.01" className={inputCls} value={movBanco.valor} onChange={(e) => setMovBanco((p) => ({ ...p, valor: +e.target.value }))} />
                  </Field>
                  <Field label="Categoria">
                    <input className={inputCls} value={movBanco.categoria} onChange={(e) => setMovBanco((p) => ({ ...p, categoria: e.target.value }))} />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Btn onClick={registrarMovBanco}>
                    {movBancoEditandoId !== null ? 'Salvar alterações' : 'Registrar Movimento'}
                  </Btn>
                  {movBancoEditandoId !== null && (
                    <Btn variant="secondary" onClick={resetFormMovBanco}>Cancelar</Btn>
                  )}
                </div>
              </Card>
              <Card>
                <h4 className="text-amber-200 font-medium mb-4">Histórico de lançamentos</h4>
                <div className="table-scroll">
                  <table className="w-full text-sm min-w-[720px]">
                    <thead>
                      <tr className="text-amber-300 border-b border-amber-700">
                        <th className="text-left py-2">Data</th>
                        <th className="text-left py-2">Banco</th>
                        <th className="text-left py-2">Descrição</th>
                        <th className="text-left py-2">Tipo</th>
                        <th className="text-right py-2">Valor</th>
                        <th className="text-right py-2 w-32">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.movimentosBanco.slice().reverse().map((m) => (
                        <tr
                          key={m.id}
                          className={`border-b border-amber-800/30 ${movBancoEditandoId === m.id ? 'bg-amber-900/30' : ''}`}
                        >
                          <td className="py-2">{formatDate(m.data)}</td>
                          <td className="py-2 text-amber-300">{m.banco ?? '—'}</td>
                          <td className="py-2">
                            {m.descricao}
                            {m.referencia && <span className="text-amber-500/70 text-xs ml-1">(auto)</span>}
                          </td>
                          <td className={`py-2 ${m.tipo === 'entrada' ? 'text-green-400' : 'text-red-400'}`}>
                            {m.tipo === 'entrada' ? '↑ Entrada' : '↓ Saída'}
                          </td>
                          <td className="py-2 text-right">{formatCurrency(m.valor)}</td>
                          <td className="py-2 text-right whitespace-nowrap">
                            {!m.referencia ? (
                              <>
                                <Btn variant="secondary" onClick={() => editarMovBanco(m)}>Editar</Btn>
                                {' '}
                                <Btn variant="danger" onClick={() => removerMovBanco(m)}>Excluir</Btn>
                              </>
                            ) : (
                              <span className="text-amber-500/60 text-xs">
                                {m.referencia.startsWith('quitacao-') ? 'Quitação cartão' : 'Compras/Vendas'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {data.movimentosBanco.length === 0 && (
                  <p className="text-amber-400/60 py-4">Nenhum lançamento bancário registrado.</p>
                )}
              </Card>
            </div>
          )}

          {/* PATRIMÔNIO */}
          {activeTab === 'patrimonio' && (
            <div>
              <SectionTitle action={<Btn variant="secondary" onClick={() => gerarPdfPatrimonio(data)}>📄 PDF</Btn>}>
                Patrimônio — Total: {formatCurrency(valorPatrimonio)}
              </SectionTitle>
              <Card className="mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Field label="Nome do Bem"><input className={inputCls} value={novoPatrimonio.nome} onChange={(e) => setNovoPatrimonio({ ...novoPatrimonio, nome: e.target.value })} /></Field>
                  <Field label="Categoria">
                    <select className={inputCls} value={novoPatrimonio.categoria} onChange={(e) => setNovoPatrimonio({ ...novoPatrimonio, categoria: e.target.value })}>
                      <option>Equipamento</option><option>Imóvel</option><option>Veículo</option><option>Mobiliário</option><option>Outros</option>
                    </select>
                  </Field>
                  <Field label="Data de Aquisição"><input type="date" className={inputCls} value={novoPatrimonio.dataAquisicao} onChange={(e) => setNovoPatrimonio({ ...novoPatrimonio, dataAquisicao: e.target.value })} /></Field>
                  <Field label="Valor de Aquisição (R$)">
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      className={inputCls}
                      value={novoPatrimonio.valorAquisicao || ''}
                      onChange={(e) => {
                        const valor = +e.target.value;
                        setNovoPatrimonio((p) => ({
                          ...p,
                          valorAquisicao: valor,
                          valorAtual: p.valorAtual > 0 ? p.valorAtual : valor,
                        }));
                      }}
                    />
                  </Field>
                  <Field label="Valor Atual (R$)">
                    <input type="number" step="0.01" min={0} className={inputCls} value={novoPatrimonio.valorAtual || ''} onChange={(e) => setNovoPatrimonio((p) => ({ ...p, valorAtual: +e.target.value }))} />
                  </Field>
                  <Field label="Depreciação Anual (%)"><input type="number" className={inputCls} value={novoPatrimonio.depreciacaoAnual} onChange={(e) => setNovoPatrimonio({ ...novoPatrimonio, depreciacaoAnual: +e.target.value })} /></Field>
                </div>
                <Field label="Observações">
                  <textarea className={`${inputCls} mt-1`} rows={2} value={novoPatrimonio.observacoes} onChange={(e) => setNovoPatrimonio({ ...novoPatrimonio, observacoes: e.target.value })} />
                </Field>
                <Btn className="mt-4" onClick={adicionarPatrimonio}>Adicionar Bem</Btn>
              </Card>
              <Card>
                <table className="w-full text-sm">
                  <thead><tr className="text-amber-300 border-b border-amber-700">
                    <th className="text-left py-2">Bem</th><th className="text-left py-2">Categoria</th>
                    <th className="text-left py-2">Aquisição</th><th className="text-right py-2">Valor Atual</th><th className="py-2"></th>
                  </tr></thead>
                  <tbody>
                    {data.patrimonio.map((p: PatrimonioItem) => (
                      <tr key={p.id} className="border-b border-amber-800/30">
                        <td className="py-2">{p.nome}</td>
                        <td className="py-2 text-amber-300">{p.categoria}</td>
                        <td className="py-2">{formatDate(p.dataAquisicao)}</td>
                        <td className="py-2 text-right">{formatCurrency(p.valorAtual)}</td>
                        <td className="py-2 text-right"><Btn variant="danger" onClick={() => removerPatrimonio(p.id)}>✕</Btn></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-bold text-amber-100">
                      <td colSpan={3} className="py-3 text-right">Total Patrimônio:</td>
                      <td className="py-3 text-right">{formatCurrency(valorPatrimonio)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
                {data.patrimonio.length === 0 && <p className="text-amber-400/60 py-4">Nenhum bem cadastrado.</p>}
              </Card>
            </div>
          )}
        </main>
      </div>
      {mostrarPopupEstoque && (
        <PopupEstoqueBaixo itens={itensBaixos} onFechar={fecharAlertaEstoque} />
      )}
    </div>
  );
}