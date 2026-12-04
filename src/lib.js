import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const demo = import.meta.env.DEV && import.meta.env.VITE_DEMO === '1';
export const configurado = demo || Boolean(url && key && !url.includes('SEU-PROJETO'));
export const sb = demo ? await (await import('./mock.js')).criarMock() : configurado ? createClient(url, key) : null;

export const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const MK = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12'];

const nf0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
export const f0 = (v) => (Math.abs(+v || 0) < 0.5 ? '–' : nf0.format(v));
export const fk = (v) => {
  v = +v || 0;
  const a = Math.abs(v);
  if (a >= 1e6) return 'R$ ' + (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (a >= 1e3) return 'R$ ' + (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' mil';
  return 'R$ ' + nf0.format(v);
};
export const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '–');
export const sum = (a) => a.reduce((x, y) => x + (+y || 0), 0);
export const linhaTotal = (l) => sum(MK.map((k) => l[k]));
export const z12 = () => Array(12).fill(0);

export { num } from './num.js';

// Chave única da view realizado_mensal (as colunas do group by)
export const ORDEM_REAL = ['area_id', 'mes', 'bloco', 'classificacao', 'conta', 'fornecedor'];

/** Busca todas as linhas de uma consulta paginando de 1000 em 1000.
 *  A paginação PRECISA de uma ordem única e fixa; sem ela o banco pode repetir
 *  linhas numa página e pular outras (era isso que distorcia o realizado).
 *  `ordem`: colunas que identificam a linha ([] se a consulta já vem ordenada por uma chave única). */
export async function buscarTudo(montar, ordem = ['id']) {
  const out = [];
  for (let de = 0; ; de += 1000) {
    let q = montar();
    for (const c of ordem) q = q.order(c, { ascending: true, nullsFirst: false });
    const { data, error } = await q.range(de, de + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export async function exportarExcel(abas, nomeArquivo) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const usadas = new Set();
  for (const { nome, linhas } of abas) {
    let n = String(nome).replace(/[\[\]\*\?\/\\:]/g, '-').slice(0, 31);
    const base = n;
    let i = 2;
    while (usadas.has(n)) n = base.slice(0, 28) + ' ' + i++;
    usadas.add(n);
    const ws = XLSX.utils.aoa_to_sheet(linhas);
    ws['!cols'] = (linhas[0] || []).map((h, j) => ({ wch: j < 6 ? 22 : 12 }));
    XLSX.utils.book_append_sheet(wb, ws, n);
  }
  XLSX.writeFile(wb, nomeArquivo);
}

export const erroMsg = (e) => e?.message || e?.error_description || String(e);
