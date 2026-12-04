// Teste da leitura do Excel: node test/importador.test.mjs
import * as XLSX from 'xlsx';
import { lerPlanilha } from '../src/importador.js';
import assert from 'node:assert/strict';

const H = ['Emp', 'Fil', 'Nº LCT.', 'Nº Lote', 'Data', 'Cta. Débito', 'Descrição Cta. Débito', 'Niv.', 'Cta.Crédito', 'Descrição Cta. Crédito', 'Niv..1', 'Valor', 'Orig', 'Complemento Histórico', 'Cta. Financeira', 'Cliente/Fornecedor', 'Conta contábil', 'Nome da conta', '_Lado', 'Tipo de conta', 'Link', 'Classificação_BP', 'B/DRE', 'Flag_Lote_Caixa', 'Classificação_Gerencial', 'C. Custos', 'Nome centro de custo', 'chave', 'Acompanhamento de orçamento', 'Mês', 'Fornecedor (ajustado)', 'Área', 'Bloco', 'Área (ajuste manual)', 'Bloco (ajuste manual)', 'Classificação (ajuste manual)', 'Conta (ajuste manual)', 'Classificação (final)', 'Conta (final)'];
const linha = (o) => H.map((h) => o[h] ?? '');
const base = [H,
  linha({ 'Nº LCT.': 443604, Data: new Date(2026, 0, 31), Valor: 6992.23, 'Complemento Histórico': 'Amortização', 'Conta contábil': 2820, 'Nome da conta': 'AMORTIZACAO', 'B/DRE': 'DRE', 'C. Custos': 1240, 'Nome centro de custo': 'MOVIMENTOS CONTABEIS', 'Mês': 1, 'Fornecedor (ajustado)': 'FIGMA, INC.', 'Área': 'DESIGN', Bloco: 'META', 'Área (ajuste manual)': 'DESIGN', 'Classificação (final)': 'Depreciação e amortização ', 'Conta (final)': 2820 }),
  linha({ Data: new Date(2026, 0, 31), Valor: -115.37, 'Conta contábil': 2820, 'Nome da conta': 'AMORTIZACAO', 'B/DRE': 'DRE', 'Mês': 1, 'Fornecedor (ajustado)': 'FIGMA, INC.', 'Área': 'DESIGN', Bloco: 'META', 'Classificação (final)': 'Depreciação e amortização ', 'Conta (final)': 2820 }),
  linha({ Data: '02/02/2026', Valor: '1.723,23', 'Conta contábil': 2520, 'B/DRE': 'DRE', 'C. Custos': 1770, 'Nome centro de custo': 'Design', 'Mês': 2, 'Fornecedor (ajustado)': 'FIGMA, INC.', 'Área': 'DIRETORIA', Bloco: 'META', 'Área (ajuste manual)': 'DESIGN', 'Bloco (ajuste manual)': 'NÃO META', 'Classificação (final)': 'Softwares', 'Conta (final)': 2520 }),
  linha({ Data: new Date(2026, 0, 1), Valor: 2744.63, 'Conta contábil': 3300, 'B/DRE': 'DRE', 'Mês': 1, 'Área': 'EXCLUÍDO', Bloco: 'NÃO META', 'Classificação (final)': 'Despesas financeiras', 'Conta (final)': 3300 }),
  linha({ Valor: 10, 'Mês': '' }), // linha sem mês → ignorada
];
const orc = [
  ['', '', '', '', '', '', '', 1097254.48],
  ['Departamento/setor', 'Bloco', 'Classificação', 'Conta', 'Descrição da conta', 'Fornecedor completo', 'Item de custo', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez', 'Total 2026', 'Área', 'Área (ajuste manual)'],
  ['Product Design', 'META', 'Depreciação e amortização ', 2820, 'AMORTIZACAO', 'FIGMA, INC.', 'Figma', 6992.23, 6992.23, 6992.23, 6992.23, 4979, 4979, 4979, 4979, 4979, 4979, 4979, 4979, 67800.92, 'DESIGN', 'DESIGN'],
  ['Design', 'META', 'Softwares', 2520, 'SOFTWARE (SAAS)', 'Useberry', 'Useberry', 6353.61, '', '', '', '', '', '', '', '', '', '', '', 6353.61, 'DIRETORIA', 'DESIGN'],
  ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
];
const par = [['', 'Área', '', 'Classificações excluídas'], [1740, 'FOLKS', '', 'Receitas líquidas'], [1770, 'DESIGN'], ['', '', '', 'x']];

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['RESUMO']]), 'RESUMO');
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(base, { cellDates: true }), 'BASE');
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(par), 'PARAMETROS');
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(orc), 'ORCADO');
const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

const r = lerPlanilha(XLSX, buf);
assert.equal(r.lancamentos.length, 4, 'linhas válidas da BASE');
const [l1, l2, l3, l4] = r.lancamentos;
assert.equal(l1.data, '2026-01-31');
assert.equal(l1.valor, 6992.23);
assert.equal(l1.conta, '2820');
assert.equal(l1.area, 'DESIGN');
assert.equal(l1.classificacao, 'Depreciação e amortização');
assert.equal(l2.valor, -115.37);
assert.equal(l3.data, '2026-02-02', 'data em texto dd/mm/aaaa');
assert.equal(l3.valor, 1723.23, 'valor em texto pt-BR');
assert.equal(l3.area, 'DESIGN', 'ajuste manual de área tem prioridade');
assert.equal(l3.bloco, 'NÃO META', 'ajuste manual de bloco tem prioridade');
assert.equal(l4.area, 'EXCLUÍDO');
assert.equal(r.orcamento.length, 2, 'linhas do ORCADO');
assert.equal(r.orcamento[0].m[0], 6992.23);
assert.equal(r.orcamento[0].m[11], 4979);
assert.equal(r.orcamento[0].m.length, 12);
assert.equal(r.orcamento[1].area, 'DESIGN', 'área ajuste manual no ORCADO');
assert.equal(r.orcamento[1].conta, '2520');
assert.deepEqual(r.parametros, [{ codigo: '1740', area: 'FOLKS' }, { codigo: '1770', area: 'DESIGN' }]);
assert.equal(r.centros.get('1240'), 'MOVIMENTOS CONTABEIS');
console.log('OK — importador leu BASE, ORCADO e PARAMETROS corretamente');
