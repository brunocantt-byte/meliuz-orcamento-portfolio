import React, { useEffect, useState } from 'react';
import { sb, MESES, MK, f0, erroMsg } from '../lib.js';
import { useApp, toast } from '../App.jsx';

const ROTULO = { bloco: 'Bloco', classificacao: 'Classificação', conta: 'Conta', fornecedor: 'Fornecedor', item: 'Item', observacao: 'Obs.', area_id: 'Área' };
MK.forEach((k, i) => (ROTULO[k] = MESES[i]));

function diff(h) {
  if (h.acao === 'INSERT') return 'Linha criada' + (h.depois?.fornecedor ? `: ${h.depois.fornecedor}` : '');
  if (h.acao === 'DELETE') return 'Linha apagada' + (h.antes?.fornecedor ? `: ${h.antes.fornecedor}` : h.antes?.item ? `: ${h.antes.item}` : '');
  const out = [];
  for (const k of Object.keys(ROTULO)) {
    const a = h.antes?.[k], d = h.depois?.[k];
    if (String(a ?? '') !== String(d ?? '')) out.push(`${ROTULO[k]}: ${k.startsWith('m') && k.length <= 3 ? f0(a) : a || '—'} → ${k.startsWith('m') && k.length <= 3 ? f0(d) : d || '—'}`);
  }
  const ref = h.depois?.fornecedor || h.depois?.item || h.depois?.historico || '';
  return (ref ? ref + ' · ' : '') + (out.join('; ') || 'sem mudança visível');
}

export default function Historico() {
  const { areaSel, area } = useApp();
  const [lista, setLista] = useState(null);
  const [nomes, setNomes] = useState({});
  useEffect(() => {
    (async () => {
      const { data, error } = await sb.from('historico').select('*').eq('area_id', areaSel).order('quando', { ascending: false }).limit(300);
      if (error) toast(erroMsg(error));
      setLista(data || []);
      const ids = [...new Set((data || []).map((h) => h.usuario).filter(Boolean))];
      if (ids.length) { const { data: n } = await sb.rpc('nomes_usuarios', { ids }); setNomes(Object.fromEntries((n || []).map((x) => [x.user_id, x.nome]))); }
    })();
  }, []);
  if (!lista) return <div className="empty">Carregando…</div>;
  return <>
    <div className="head"><div><h1>Histórico · {area?.nome}</h1><p className="muted">Últimas 300 alterações no orçamento e nos lançamentos desta área: quem mudou, o quê e quando.</p></div></div>
    <div className="scroll"><table>
      <thead><tr><th>Quando</th><th>Quem</th><th>Onde</th><th>O que mudou</th></tr></thead>
      <tbody>{lista.map((h) => <tr key={h.id}><td className="nowrap small">{new Date(h.quando).toLocaleString('pt-BR')}</td><td>{nomes[h.usuario] || '—'}</td>
        <td className="small">{h.tabela === 'orcamento' ? `Orçamento ${h.depois?.ano || h.antes?.ano || ''}` : 'Lançamento'}</td><td className="small">{diff(h)}</td></tr>)}
        {!lista.length && <tr><td colSpan={4} className="empty">Nenhuma alteração registrada ainda.</td></tr>}</tbody>
    </table></div>
  </>;
}
