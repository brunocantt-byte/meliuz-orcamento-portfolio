// Leitura do Excel exportado do Google Sheets (abas BASE, ORCADO, PARAMETROS)
import { num } from './num.js';

export function dataISO(v) {
  if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  const m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}

/** Lê o Excel baixado do Google Sheets e devolve o que será importado */
export function lerPlanilha(XLSX, buffer) {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const aba = (n) => { const k = wb.SheetNames.find((x) => x.trim().toUpperCase() === n); return k ? XLSX.utils.sheet_to_json(wb.Sheets[k], { header: 1, raw: true, defval: '' }) : null; };

  const B = aba('BASE');
  if (!B) throw new Error('Aba BASE não encontrada no arquivo.');
  const h = B[0].map((x) => String(x).trim());
  const c = (n, opc) => { const i = h.indexOf(n); if (i < 0 && !opc) throw new Error(`Coluna "${n}" não encontrada na aba BASE.`); return i; };
  const ci = {
    numero: c('Nº LCT.', 1), lote: c('Nº Lote', 1), data: c('Data'), valor: c('Valor'), hist: c('Complemento Histórico', 1),
    conta: c('Conta contábil'), nconta: c('Nome da conta'), tipo: c('B/DRE'), cg: c('Classificação_Gerencial', 1),
    cc: c('C. Custos', 1), ncc: c('Nome centro de custo', 1), mes: c('Mês'), forn: c('Fornecedor (ajustado)'),
    area: c('Área'), bloco: c('Bloco'), aream: c('Área (ajuste manual)', 1), blocom: c('Bloco (ajuste manual)', 1),
    cls: c('Classificação (final)'), ctf: c('Conta (final)'),
  };
  const g = (r, k) => (ci[k] >= 0 ? r[ci[k]] : '');
  const centros = new Map();
  const lancamentos = [];
  for (const r of B.slice(1)) {
    const mes = +g(r, 'mes');
    if (!(mes >= 1 && mes <= 12)) continue;
    if (g(r, 'cc')) centros.set(String(g(r, 'cc')), String(g(r, 'ncc') || ''));
    lancamentos.push({
      mes, data: dataISO(g(r, 'data')), numero: String(g(r, 'numero')), lote: String(g(r, 'lote')),
      conta: String(g(r, 'conta')), nome_conta: String(g(r, 'nconta')), valor: Math.round(num(g(r, 'valor')) * 100) / 100,
      historico: String(g(r, 'hist')).slice(0, 2000), fornecedor: String(g(r, 'forn')), centro_custo: String(g(r, 'cc')), nome_centro: String(g(r, 'ncc')),
      tipo: String(g(r, 'tipo')), classificacao_gerencial: String(g(r, 'cg')),
      area: String(g(r, 'aream') || g(r, 'area')), bloco: String(g(r, 'blocom') || g(r, 'bloco')),
      classificacao: String(g(r, 'cls')).trim(), conta_final: String(g(r, 'ctf')),
    });
  }

  let orcamento = [];
  const O = aba('ORCADO');
  if (O) {
    const hi = O.findIndex((r) => String(r[0]).trim() === 'Departamento/setor');
    if (hi >= 0) {
      const oh = O[hi].map((x) => String(x).trim());
      const jan = oh.indexOf('Jan'), ia = oh.indexOf('Área'), iam = oh.indexOf('Área (ajuste manual)');
      orcamento = O.slice(hi + 1).filter((r) => r[0] || r[5] || r[6]).map((r) => ({
        area: String((iam >= 0 && r[iam]) || r[ia] || ''), departamento: String(r[0]), bloco: String(r[1]), classificacao: String(r[2]).trim(),
        conta: String(r[3]), descricao_conta: String(r[4]), fornecedor: String(r[5]), item: String(r[6]),
        m: r.slice(jan, jan + 12).map((v) => Math.round(num(v) * 100) / 100),
      })).filter((o) => o.area);
    }
  }

  const P = aba('PARAMETROS');
  const parametros = [];
  if (P) for (const r of P.slice(1)) if (/^\d+$/.test(String(r[0]).trim()) && r[1]) parametros.push({ codigo: String(r[0]).trim(), area: String(r[1]).trim() });

  return { lancamentos, orcamento, parametros, centros };
}
