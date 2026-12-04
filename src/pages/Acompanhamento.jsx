import React, { useEffect, useMemo, useState } from 'react';
import { sb, MESES, MK, f0, fk, pct, sum, z12, buscarTudo, exportarExcel, erroMsg, ORDEM_REAL } from '../lib.js';
import { useApp, toast } from '../App.jsx';

/** Junta realizado (view) e orçado por bloco/classificação/conta/fornecedor */
export function juntar(real, orc) {
  const m = new Map();
  const pega = (b, c, k, f) => {
    const key = [b, c, k, f].join('|');
    if (!m.has(key)) m.set(key, { bloco: b || 'META', cls: c || 'Outros', conta: k || '', forn: f || '(sem fornecedor)', real: z12(), orc: z12() });
    return m.get(key);
  };
  real.forEach((r) => { pega(r.bloco, r.classificacao, r.conta, r.fornecedor).real[r.mes - 1] += +r.valor; });
  orc.forEach((o) => { const x = pega(o.bloco, o.classificacao, o.conta, o.fornecedor || o.item); MK.forEach((k, i) => (x.orc[i] += +o[k] || 0)); });
  return [...m.values()];
}
export const ultimoMes = (real) => real.reduce((a, r) => (Math.abs(+r.valor) > 0.005 ? Math.max(a, r.mes) : a), 0);

export default function Acompanhamento() {
  const { areaSel, area, ano, perfil } = useApp();
  const [dados, setDados] = useState(null);
  const [periodo, setPeriodo] = useState('acum');
  const [busca, setBusca] = useState('');
  const [coments, setComents] = useState([]);
  const [nomes, setNomes] = useState({});

  const carregarComentarios = async () => {
    const { data } = await sb.from('comentarios').select('*').eq('area_id', areaSel).eq('ano', ano).order('criado_em', { ascending: false });
    setComents(data || []);
    const ids = [...new Set((data || []).map((c) => c.autor))];
    if (ids.length) { const { data: n } = await sb.rpc('nomes_usuarios', { ids }); setNomes(Object.fromEntries((n || []).map((x) => [x.user_id, x.nome]))); }
  };
  useEffect(() => {
    (async () => {
      try {
        const [real, orc] = await Promise.all([
          buscarTudo(() => sb.from('realizado_mensal').select('*').eq('area_id', areaSel).eq('ano', ano), ORDEM_REAL),
          buscarTudo(() => sb.from('orcamento').select('*').eq('area_id', areaSel).eq('ano', ano)),
        ]);
        setDados({ rows: juntar(real, orc), lm: ultimoMes(real) || 12 });
      } catch (e) { toast(erroMsg(e)); setDados({ rows: [], lm: 12 }); }
    })();
    carregarComentarios();
  }, []);

  const tot = useMemo(() => {
    const r = z12(), o = z12();
    dados?.rows.forEach((x) => x.real.forEach((v, i) => { r[i] += v; o[i] += x.orc[i]; }));
    return { r, o };
  }, [dados]);

  if (!dados) return <div className="empty">Carregando…</div>;
  const { rows, lm } = dados;
  const mi = periodo === 'acum' ? null : +periodo;
  const val = (x) => (mi === null ? [sum(x.real.slice(0, lm)), sum(x.orc.slice(0, lm))] : [x.real[mi], x.orc[mi]]);
  const q = busca.trim().toLowerCase();
  const vis = rows.filter((x) => !q || `${x.forn} ${x.cls} ${x.conta}`.toLowerCase().includes(q));
  const ry = sum(tot.r.slice(0, lm)), oy = sum(tot.o.slice(0, lm));
  const max = Math.max(1, ...tot.r, ...tot.o);

  const blocos = ['META', 'NÃO META'].map((b) => {
    const rb = vis.filter((x) => x.bloco === b);
    const classes = [...new Set(rb.map((x) => x.cls))].sort().map((c) => {
      const itens = rb.filter((x) => x.cls === c).map((x) => ({ x, v: val(x) })).filter((i) => Math.abs(i.v[0]) + Math.abs(i.v[1]) >= 0.5).sort((a, b) => b.v[0] - a.v[0]);
      return { c, itens, t: itens.reduce((s, i) => [s[0] + i.v[0], s[1] + i.v[1]], [0, 0]) };
    }).filter((g) => g.itens.length);
    return { b, classes, t: classes.reduce((s, g) => [s[0] + g.t[0], s[1] + g.t[1]], [0, 0]) };
  }).filter((b) => b.classes.length);

  const exportar = () => {
    const hd = ['Bloco', 'Classificação', 'Conta', 'Fornecedor / item'];
    MESES.forEach((m) => hd.push(m + ' Real', m + ' Orç', m + ' Desv'));
    hd.push('Total Real', 'Total Orç', 'Total Desv');
    const linhas = [hd, ...rows.map((x) => { const l = [x.bloco, x.cls, x.conta, x.forn]; for (let i = 0; i < 12; i++) l.push(x.real[i], x.orc[i], x.real[i] - x.orc[i]); l.push(sum(x.real), sum(x.orc), sum(x.real) - sum(x.orc)); return l; })];
    const cm = [['Data', 'Autor', 'Mês', 'Classificação', 'Comentário'], ...coments.map((c) => [new Date(c.criado_em).toLocaleString('pt-BR'), nomes[c.autor] || '', c.mes ? MESES[c.mes - 1] : '', c.classificacao || '', c.texto])];
    exportarExcel([{ nome: 'Orçado x realizado', linhas }, { nome: 'Comentários', linhas: cm }], `Acompanhamento ${ano} - ${(area?.nome || '').replace(/[\/\\]/g, '-')}.xlsx`);
  };

  return <>
    <div className="head">
      <div><h1>Orçado x realizado {ano} · {area?.nome}</h1><p className="muted">Realizado = razão contábil até {MESES[lm - 1]}. Desvio positivo = acima do orçado.</p></div>
      <div className="kpis">
        <div><b>{fk(ry)}</b><span>Realizado até {MESES[lm - 1]}</span></div>
        <div><b>{fk(oy)}</b><span>Orçado no período</span></div>
        <div><b className={ry > oy ? 'over' : 'under'}>{(ry > oy ? '+' : '') + fk(ry - oy)}</b><span>{pct(ry, oy)} consumido</span></div>
      </div>
    </div>

    <div className="card">
      <div className="chart">{MESES.map((m, i) => <div key={m} className="mcol" title={`${m}: real ${f0(tot.r[i])} · orçado ${f0(tot.o[i])}`}>
        <i className={'r' + (tot.r[i] > tot.o[i] ? ' ov' : '')} style={{ height: (Math.max(0, tot.r[i]) / max) * 100 + '%' }} />
        <i className="o" style={{ height: (Math.max(0, tot.o[i]) / max) * 100 + '%' }} /></div>)}</div>
      <div className="mlab">{MESES.map((m) => <span key={m}>{m}</span>)}</div>
      <div className="legend"><span><i className="lr" />Realizado</span><span><i className="lov" />Acima do orçado</span><span><i className="lo" />Orçado</span></div>
    </div>

    <div className="toolbar">
      <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} aria-label="Período">
        <option value="acum">Acumulado até {MESES[lm - 1]}</option>{MESES.map((m, i) => <option key={m} value={i}>{m}/{ano}</option>)}</select>
      <input type="search" className="grow" placeholder="Buscar fornecedor, conta…" value={busca} onChange={(e) => setBusca(e.target.value)} />
      <button className="btn ghost" onClick={exportar}>Exportar Excel</button>
    </div>

    <div className="split">
      <div className="scroll">
        <table>
          <thead><tr><th>Fornecedor / item</th><th>Conta</th><th className="n">Realizado</th><th className="n">Orçado</th><th className="n">Desvio</th><th className="n">%</th></tr></thead>
          <tbody>
            {blocos.length === 0 && <tr><td colSpan={6} className="empty">Sem valores neste período.</td></tr>}
            {blocos.map(({ b, classes, t }) => <React.Fragment key={b}>
              <tr className="blk"><td colSpan={2}>{b}</td><td className="n">{f0(t[0])}</td><td className="n">{f0(t[1])}</td><td className="n">{f0(t[0] - t[1])}</td><td className="n">{pct(t[0], t[1])}</td></tr>
              {classes.map(({ c, itens, t: ct }) => <React.Fragment key={c}>
                <tr className="grp"><td colSpan={2}>{c}</td><td className="n">{f0(ct[0])}</td><td className="n">{f0(ct[1])}</td><td className={'n' + (ct[0] > ct[1] + 0.5 ? ' over' : '')}>{f0(ct[0] - ct[1])}</td><td className="n">{pct(ct[0], ct[1])}</td></tr>
                {itens.map(({ x, v }, i) => <tr key={i}><td>{x.forn}</td><td className="muted">{x.conta}</td><td className="n">{f0(v[0])}</td><td className="n">{f0(v[1])}</td><td className={'n' + (v[0] > v[1] + 0.5 ? ' over' : '')}>{f0(v[0] - v[1])}</td><td className="n">{pct(v[0], v[1])}</td></tr>)}
              </React.Fragment>)}
            </React.Fragment>)}
          </tbody>
        </table>
      </div>
      <Comentarios coments={coments} nomes={nomes} classes={[...new Set(rows.map((r) => r.cls))].sort()} recarregar={carregarComentarios} perfil={perfil} />
    </div>
  </>;
}

function Comentarios({ coments, nomes, classes, recarregar, perfil }) {
  const { areaSel, ano, admin } = useApp();
  const [txt, setTxt] = useState('');
  const [mes, setMes] = useState('');
  const [cls, setCls] = useState('');
  const enviar = async (e) => {
    e.preventDefault();
    if (!txt.trim()) return;
    const { error } = await sb.from('comentarios').insert({ area_id: areaSel, ano, mes: mes ? +mes : null, classificacao: cls || null, texto: txt.trim() });
    if (error) return toast('Não salvou: ' + erroMsg(error));
    setTxt(''); recarregar();
  };
  const apagar = async (id) => { await sb.from('comentarios').delete().eq('id', id); recarregar(); };
  return <aside className="card coments">
    <h3>Justificativas e comentários</h3>
    <form onSubmit={enviar}>
      <textarea rows={3} placeholder="Explique um desvio, registre uma decisão…" value={txt} onChange={(e) => setTxt(e.target.value)} maxLength={4000} />
      <div className="row">
        <select value={mes} onChange={(e) => setMes(e.target.value)} aria-label="Mês"><option value="">Ano todo</option>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        <select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Classificação"><option value="">Geral</option>{classes.map((c) => <option key={c}>{c}</option>)}</select>
        <button className="btn">Comentar</button>
      </div>
    </form>
    <ul>{coments.map((c) => <li key={c.id}>
      <div className="meta"><b>{nomes[c.autor] || 'Alguém'}</b> · {new Date(c.criado_em).toLocaleDateString('pt-BR')}{c.mes ? ' · ' + MESES[c.mes - 1] : ''}{c.classificacao ? ' · ' + c.classificacao : ''}
        {(admin || c.autor === perfil.user_id) && <button className="ic del" title="Apagar" onClick={() => apagar(c.id)}>×</button>}</div>
      <p>{c.texto}</p></li>)}
      {!coments.length && <li className="muted">Nenhum comentário ainda.</li>}</ul>
  </aside>;
}
