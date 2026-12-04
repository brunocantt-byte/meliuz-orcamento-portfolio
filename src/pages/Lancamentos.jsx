import React, { useEffect, useState } from 'react';
import { sb, MESES, f0, buscarTudo, exportarExcel, erroMsg } from '../lib.js';
import { useApp, toast } from '../App.jsx';

const POR_PAG = 100;

export default function Lancamentos() {
  const { areaSel, area, ano, admin, areas } = useApp();
  const [mes, setMes] = useState('');
  const [busca, setBusca] = useState('');
  const [semArea, setSemArea] = useState(false);
  const [pag, setPag] = useState(0);
  const [res, setRes] = useState(null);

  const montar = (sel = '*', count) => {
    let q = sb.from('lancamentos').select(sel, count ? { count: 'exact' } : undefined).eq('ano', ano);
    q = semArea ? q.is('area_id', null) : q.eq('area_id', areaSel);
    if (mes) q = q.eq('mes', +mes);
    const b = busca.trim().replace(/[,()%]/g, ' ');
    if (b) q = q.or(`fornecedor.ilike.%${b}%,historico.ilike.%${b}%,nome_conta.ilike.%${b}%,classificacao.ilike.%${b}%`);
    return q;
  };
  const carregar = async () => {
    setRes(null);
    const { data, count, error } = await montar('*', true).order('data', { ascending: false }).order('id').range(pag * POR_PAG, pag * POR_PAG + POR_PAG - 1);
    if (error) { toast(erroMsg(error)); setRes({ data: [], count: 0 }); return; }
    setRes({ data, count });
  };
  useEffect(() => { const t = setTimeout(carregar, 300); return () => clearTimeout(t); }, [mes, busca, pag, semArea]);

  const ajustar = async (l, patch) => {
    const { data, error } = await sb.from('lancamentos').update({ ...patch, ajustado: true, ajustado_em: new Date().toISOString() }).eq('id', l.id).select().single();
    if (error) return toast('Não salvou: ' + erroMsg(error));
    toast(patch.area_id !== undefined && patch.area_id !== areaSel ? 'Lançamento movido de área' : 'Ajuste salvo');
    setRes((r) => ({ ...r, data: r.data.map((x) => (x.id === l.id ? data : x)) }));
  };
  const exportar = async () => {
    try {
      const all = await buscarTudo(() => montar('*').order('data').order('id'), []);
      const nome = Object.fromEntries(areas.map((a) => [a.id, a.nome]));
      exportarExcel([{ nome: 'Lançamentos', linhas: [['Data', 'Mês', 'Conta', 'Nome da conta', 'Fornecedor', 'Histórico', 'Valor', 'Centro de custo', 'Área', 'Bloco', 'Classificação', 'Ajustado'],
        ...all.map((l) => [l.data, l.mes, l.conta, l.nome_conta, l.fornecedor, l.historico, +l.valor, l.nome_centro, nome[l.area_id] || l.area_original, l.bloco, l.classificacao, l.ajustado ? 'sim' : ''])] }],
      `Lancamentos ${ano} - ${semArea ? 'sem area' : (area?.nome || '').replace(/[\/\\]/g, '-')}.xlsx`);
    } catch (e) { toast(erroMsg(e)); }
  };

  const total = res ? res.count || 0 : 0;
  const paginas = Math.max(1, Math.ceil(total / POR_PAG));
  return <>
    <div className="head"><div><h1>Lançamentos {ano} · {semArea ? 'sem área' : area?.nome}</h1>
      <p className="muted">O razão contábil que forma o realizado. {admin ? 'Como admin, você pode reclassificar área, bloco e classificação de cada lançamento.' : 'Se algo estiver na área errada, comente na tela de Orçado x realizado.'}</p></div></div>
    <div className="toolbar">
      <select value={mes} onChange={(e) => { setMes(e.target.value); setPag(0); }} aria-label="Mês"><option value="">Todos os meses</option>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
      <input type="search" className="grow" placeholder="Buscar fornecedor, histórico, conta…" value={busca} onChange={(e) => { setBusca(e.target.value); setPag(0); }} />
      {admin && <label className="inline"><input type="checkbox" checked={semArea} onChange={(e) => { setSemArea(e.target.checked); setPag(0); }} /> Ver excluídos / não alocados</label>}
      <button className="btn ghost" onClick={exportar}>Exportar Excel</button>
    </div>
    {!res ? <div className="empty">Carregando…</div> : <>
      <div className="scroll">
        <table>
          <thead><tr><th>Data</th><th>Conta</th><th>Fornecedor</th><th>Histórico</th><th className="n">Valor</th><th>Centro de custo</th><th>Área</th><th>Bloco</th><th>Classificação</th></tr></thead>
          <tbody>
            {res.data.length === 0 && <tr><td colSpan={9} className="empty">Nenhum lançamento.</td></tr>}
            {res.data.map((l) => <tr key={l.id} className={l.ajustado ? 'adj' : ''}>
              <td className="nowrap">{l.data ? new Date(l.data + 'T12:00').toLocaleDateString('pt-BR') : MESES[l.mes - 1]}</td>
              <td className="small">{l.conta_final || l.conta} <span className="muted">{l.nome_conta}</span></td>
              <td>{l.fornecedor}</td><td className="small muted hist">{l.historico}</td>
              <td className="n">{f0(l.valor)}</td><td className="small">{l.nome_centro}</td>
              {admin ? <>
                <td><select value={l.area_id || ''} onChange={(e) => ajustar(l, { area_id: e.target.value || null })}><option value="">(sem área)</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></td>
                <td><select value={l.bloco || 'META'} onChange={(e) => ajustar(l, { bloco: e.target.value })}><option>META</option><option>NÃO META</option></select></td>
                <td><input className="cell" defaultValue={l.classificacao || ''} onBlur={(e) => e.target.value !== (l.classificacao || '') && ajustar(l, { classificacao: e.target.value })} style={{ width: 170 }} /></td>
              </> : <><td>{area?.nome}</td><td>{l.bloco}</td><td>{l.classificacao}</td></>}
            </tr>)}
          </tbody>
        </table>
      </div>
      <div className="pager"><span className="muted">{total.toLocaleString('pt-BR')} lançamentos</span>
        <button className="btn ghost" disabled={pag === 0} onClick={() => setPag(pag - 1)}>‹ Anterior</button>
        <span>{pag + 1} / {paginas}</span>
        <button className="btn ghost" disabled={pag + 1 >= paginas} onClick={() => setPag(pag + 1)}>Próxima ›</button></div>
    </>}
  </>;
}
