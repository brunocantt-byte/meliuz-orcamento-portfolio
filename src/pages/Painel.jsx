import React, { useEffect, useState } from 'react';
import { sb, MESES, MK, f0, fk, pct, sum, linhaTotal, buscarTudo, exportarExcel, erroMsg, ORDEM_REAL } from '../lib.js';
import { useApp, toast } from '../App.jsx';
import { juntar, ultimoMes } from './Acompanhamento.jsx';

export default function Painel() {
  const { areas, ano, setAreaSel, irPara } = useApp();
  const [d, setD] = useState(null);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [real, orc, prox] = await Promise.all([
          buscarTudo(() => sb.from('realizado_mensal').select('*').eq('ano', ano), ORDEM_REAL),
          buscarTudo(() => sb.from('orcamento').select('*').eq('ano', ano)),
          buscarTudo(() => sb.from('orcamento').select('area_id,' + MK.join(',')).eq('ano', ano + 1)),
        ]);
        setD({ real, orc, prox, lm: ultimoMes(real) || 12 });
      } catch (e) { toast(erroMsg(e)); setD({ real: [], orc: [], prox: [], lm: 12 }); }
    })();
  }, []);

  if (!d) return <div className="empty">Carregando visão geral…</div>;
  const { lm } = d;
  const linhas = areas.map((a) => {
    const r = d.real.filter((x) => x.area_id === a.id), o = d.orc.filter((x) => x.area_id === a.id);
    const ry = sum(r.filter((x) => x.mes <= lm).map((x) => x.valor));
    const oy = sum(o.map((x) => sum(MK.slice(0, lm).map((k) => x[k]))));
    const oa = sum(o.map(linhaTotal));
    const px = sum(d.prox.filter((x) => x.area_id === a.id).map(linhaTotal));
    return { a, ry, oy, oa, px };
  });
  const T = linhas.reduce((s, l) => ({ ry: s.ry + l.ry, oy: s.oy + l.oy, oa: s.oa + l.oa, px: s.px + l.px }), { ry: 0, oy: 0, oa: 0, px: 0 });

  const exportar = async () => {
    setExportando(true);
    try {
      const abas = [{ nome: 'RESUMO', linhas: [['Área', `Realizado até ${MESES[lm - 1]}`, 'Orçado no período', 'Desvio', '% consumido', `Orçado ${ano}`, `Orçado ${ano + 1}`],
        ...linhas.map((l) => [l.a.nome, l.ry, l.oy, l.ry - l.oy, l.oy ? l.ry / l.oy : null, l.oa, l.px])] }];
      for (const { a } of linhas) {
        const rows = juntar(d.real.filter((x) => x.area_id === a.id), d.orc.filter((x) => x.area_id === a.id));
        if (!rows.length) continue;
        const hd = ['Bloco', 'Classificação', 'Conta', 'Fornecedor / item'];
        MESES.forEach((m) => hd.push(m + ' Real', m + ' Orç', m + ' Desv'));
        hd.push('Total Real', 'Total Orç', 'Total Desv');
        abas.push({ nome: a.nome, linhas: [hd, ...rows.map((x) => { const l = [x.bloco, x.cls, x.conta, x.forn]; for (let i = 0; i < 12; i++) l.push(x.real[i], x.orc[i], x.real[i] - x.orc[i]); l.push(sum(x.real), sum(x.orc), sum(x.real) - sum(x.orc)); return l; })] });
      }
      const nome = Object.fromEntries(areas.map((a) => [a.id, a.nome]));
      abas.push({ nome: 'ORCADO ' + ano, linhas: [['Área', 'Departamento', 'Bloco', 'Classificação', 'Conta', 'Descrição da conta', 'Fornecedor', 'Item', ...MESES, 'Total', 'Observação'],
        ...d.orc.map((l) => [nome[l.area_id], l.departamento, l.bloco, l.classificacao, l.conta, l.descricao_conta, l.fornecedor, l.item, ...MK.map((k) => +l[k]), linhaTotal(l), l.observacao || ''])] });
      const prox = await buscarTudo(() => sb.from('orcamento').select('*').eq('ano', ano + 1));
      if (prox.length) abas.push({ nome: 'ORCADO ' + (ano + 1), linhas: [['Área', 'Bloco', 'Classificação', 'Conta', 'Fornecedor', 'Item', ...MESES, 'Total', 'Observação'],
        ...prox.map((l) => [nome[l.area_id], l.bloco, l.classificacao, l.conta, l.fornecedor, l.item, ...MK.map((k) => +l[k]), linhaTotal(l), l.observacao || ''])] });
      await exportarExcel(abas, `Orcamento ${ano} - todas as areas.xlsx`);
    } catch (e) { toast(erroMsg(e)); }
    setExportando(false);
  };

  return <>
    <div className="head">
      <div><h1>Visão geral {ano}</h1><p className="muted">Todas as áreas · realizado acumulado até {MESES[lm - 1]}. Clique numa área para abrir.</p></div>
      <div className="kpis">
        <div><b>{fk(T.ry)}</b><span>Realizado até {MESES[lm - 1]}</span></div>
        <div><b>{fk(T.oy)}</b><span>Orçado no período</span></div>
        <div><b className={T.ry > T.oy ? 'over' : 'under'}>{(T.ry > T.oy ? '+' : '') + fk(T.ry - T.oy)}</b><span>{pct(T.ry, T.oy)} consumido</span></div>
        <div><b>{fk(T.px)}</b><span>Orçado {ano + 1}</span></div>
      </div>
    </div>
    <div className="toolbar"><span className="grow" /><button className="btn" onClick={exportar} disabled={exportando}>{exportando ? 'Gerando…' : 'Exportar tudo para Excel'}</button></div>
    <div className="scroll">
      <table>
        <thead><tr><th>Área</th><th className="n">Realizado</th><th className="n">Orçado</th><th className="n">Desvio</th><th>Consumo</th><th className="n">%</th><th className="n">Orçado {ano}</th><th className="n">Orçado {ano + 1}</th></tr></thead>
        <tbody>
          {linhas.map((l) => { const u = l.oy ? l.ry / l.oy : 0; return <tr key={l.a.id} className="click" onClick={() => { setAreaSel(l.a.id); irPara('acompanhamento'); }}>
            <td>{l.a.nome}</td><td className="n">{f0(l.ry)}</td><td className="n">{f0(l.oy)}</td><td className={'n ' + (l.ry > l.oy ? 'over' : 'under')}>{f0(l.ry - l.oy)}</td>
            <td><div className="meter"><i className={u > 1 ? 'ov' : ''} style={{ width: Math.min(100, u * 100) + '%' }} /></div></td><td className="n">{pct(l.ry, l.oy)}</td><td className="n">{f0(l.oa)}</td><td className="n">{f0(l.px)}</td></tr>; })}
        </tbody>
        <tfoot><tr><td>Total</td><td className="n">{f0(T.ry)}</td><td className="n">{f0(T.oy)}</td><td className="n">{f0(T.ry - T.oy)}</td><td></td><td className="n">{pct(T.ry, T.oy)}</td><td className="n">{f0(T.oa)}</td><td className="n">{f0(T.px)}</td></tr></tfoot>
      </table>
    </div>
  </>;
}
