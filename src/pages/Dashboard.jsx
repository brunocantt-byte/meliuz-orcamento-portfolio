import React, { useEffect, useState } from 'react';
import { sb, MESES, MK, f0, fk, sum, linhaTotal, buscarTudo, erroMsg, ORDEM_REAL } from '../lib.js';
import { useApp, toast } from '../App.jsx';
import { ultimoMes } from './Acompanhamento.jsx';

// Faixas de status do consumo (realizado ÷ orçado no período)
const status = (u, temOrc) => {
  if (!temOrc) return { k: 'sem', t: 'Sem orçado', i: '○' };
  if (u > 1) return { k: 'acima', t: 'Acima do orçado', i: '▲' };
  if (u >= 0.9) return { k: 'atencao', t: 'Atenção', i: '!' };
  return { k: 'ok', t: 'Dentro do orçado', i: '✓' };
};
const pctTxt = (u) => (u == null ? '–' : Math.round(u * 100) + '%');

export default function Dashboard() {
  const { areas, ano, setAreaSel, irPara } = useApp();
  const [d, setD] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [real, orc, prox] = await Promise.all([
          buscarTudo(() => sb.from('realizado_mensal').select('area_id,mes,valor').eq('ano', ano), ORDEM_REAL),
          buscarTudo(() => sb.from('orcamento').select('area_id,' + MK.join(',')).eq('ano', ano)),
          buscarTudo(() => sb.from('orcamento').select('area_id,' + MK.join(',')).eq('ano', ano + 1)),
        ]);
        setD({ real, orc, prox, lm: ultimoMes(real) || 12 });
      } catch (e) { toast(erroMsg(e)); setD({ real: [], orc: [], prox: [], lm: 12 }); }
    })();
  }, []);

  if (!d) return <div className="empty">Carregando dashboard…</div>;
  const { lm } = d;
  const abrir = (id) => { setAreaSel(id); irPara('acompanhamento'); };

  const linhas = areas.map((a) => {
    const r = d.real.filter((x) => x.area_id === a.id), o = d.orc.filter((x) => x.area_id === a.id);
    const ry = sum(r.filter((x) => x.mes <= lm).map((x) => x.valor));
    const oy = sum(o.map((x) => sum(MK.slice(0, lm).map((k) => x[k]))));
    const oa = sum(o.map(linhaTotal));
    const u = oy ? ry / oy : null;
    return { a, ry, oy, oa, dv: ry - oy, u, st: status(u, oy > 0) };
  });
  const T = { ry: sum(linhas.map((l) => l.ry)), oy: sum(linhas.map((l) => l.oy)), oa: sum(linhas.map((l) => l.oa)),
    px: sum(d.prox.map(linhaTotal)) };
  T.dv = T.ry - T.oy; T.u = T.oy ? T.ry / T.oy : null;
  const cont = { ok: 0, atencao: 0, acima: 0, sem: 0 };
  linhas.forEach((l) => cont[l.st.k]++);

  // Mês a mês (todas as áreas)
  const mensal = MESES.map((m, i) => ({ m, i, real: sum(d.real.filter((x) => x.mes === i + 1).map((x) => x.valor)), orc: sum(d.orc.map((x) => +x[MK[i]] || 0)) }));

  const estouros = linhas.filter((l) => l.dv > 0).sort((a, b) => b.dv - a.dv).slice(0, 5);
  const economias = linhas.filter((l) => l.dv < 0).sort((a, b) => a.dv - b.dv).slice(0, 5);
  const restante = T.oa - T.ry;

  return <div className="dash">
    <div className="head">
      <div><h1>Dashboard {ano}</h1>
        <p className="muted">Todas as áreas · realizado até {MESES[lm - 1]}. Clique num card para abrir a área.</p></div>
    </div>

    <section className="tiles">
      <Tile rot={`Realizado até ${MESES[lm - 1]}`} val={fk(T.ry)} sub={`${f0(T.ry)}`} />
      <Tile rot="Orçado no período" val={fk(T.oy)} sub={`Jan a ${MESES[lm - 1]}`} />
      <Tile rot="Desvio" val={(T.dv > 0 ? '+' : '') + fk(T.dv)} st={status(T.u, T.oy > 0)} sub={`${pctTxt(T.u)} do orçado consumido`} />
      <Tile rot={`Saldo do orçado ${ano}`} val={fk(restante)} sub={`de ${fk(T.oa)} no ano`} st={restante < 0 ? status(2, true) : null} />
      <Tile rot={`Orçado ${ano + 1}`} val={fk(T.px)} sub={T.px ? 'já planejado' : 'ainda não planejado'} />
    </section>

    <section className="statusbar card">
      <b>Áreas no período</b>
      <span className="st st-acima"><i>▲</i>{cont.acima} acima do orçado</span>
      <span className="st st-atencao"><i>!</i>{cont.atencao} em atenção (90–100%)</span>
      <span className="st st-ok"><i>✓</i>{cont.ok} dentro do orçado</span>
      {cont.sem > 0 && <span className="st st-sem"><i>○</i>{cont.sem} sem orçado</span>}
    </section>

    <section className="dash-row">
      <div className="card chart-card"><h2 className="h2">Realizado x orçado por mês</h2>
        <Mensal dados={mensal} lm={lm} /></div>
      <div className="card"><h2 className="h2">Maiores estouros</h2>
        <Ranking itens={estouros} cor="acima" vazio="Nenhuma área acima do orçado." abrir={abrir} />
        <h2 className="h2" style={{ marginTop: 18 }}>Maiores economias</h2>
        <Ranking itens={economias} cor="ok" vazio="Nenhuma área abaixo do orçado." abrir={abrir} /></div>
    </section>

    <h2 className="h2">Áreas</h2>
    <section className="area-cards">
      {[...linhas].sort((a, b) => b.ry - a.ry).map((l) => <button key={l.a.id} className={'area-card st-' + l.st.k} onClick={() => abrir(l.a.id)}>
        <div className="ac-top"><b>{l.a.nome}</b><span className={'chip-st st-' + l.st.k}><i>{l.st.i}</i>{l.st.t}</span></div>
        <div className="ac-val">{fk(l.ry)}<small> realizado</small></div>
        <div className="meter big" aria-label={`Consumo ${pctTxt(l.u)}`}><i className={l.st.k} style={{ width: Math.min(100, (l.u || 0) * 100) + '%' }} /></div>
        <div className="ac-foot"><span>{pctTxt(l.u)} de {fk(l.oy)}</span>
          <span className={l.dv > 0 ? 'over' : 'under'}>{l.oy || l.ry ? (l.dv > 0 ? '+' : '') + fk(l.dv) : ''}</span></div>
      </button>)}
    </section>
  </div>;
}

function Tile({ rot, val, sub, st }) {
  return <div className={'tile' + (st ? ' st-' + st.k : '')}>
    <span className="t-rot">{rot}</span>
    <b className="t-val">{val}</b>
    <span className="t-sub">{st && <span className={'chip-st st-' + st.k}><i>{st.i}</i>{st.t}</span>} {sub}</span>
  </div>;
}

function Ranking({ itens, cor, vazio, abrir }) {
  if (!itens.length) return <p className="muted small">{vazio}</p>;
  const max = Math.max(...itens.map((l) => Math.abs(l.dv)));
  return <ul className="rank">{itens.map((l) => <li key={l.a.id}>
    <button onClick={() => abrir(l.a.id)} title={`Abrir ${l.a.nome}`}>
      <span className="r-nome">{l.a.nome}</span>
      <span className="r-bar"><i className={cor} style={{ width: (Math.abs(l.dv) / max) * 100 + '%' }} /></span>
      <span className={'r-val ' + (cor === 'acima' ? 'over' : 'under')}>{(l.dv > 0 ? '+' : '') + fk(l.dv)}</span>
    </button></li>)}</ul>;
}

// Barras agrupadas: realizado (rosa) e orçado (azul) por mês — um eixo só
function Mensal({ dados, lm }) {
  const [hover, setHover] = useState(null);
  const W = 640, H = 230, pl = 52, pr = 8, pt = 10, pb = 26;
  const max = Math.max(1, ...dados.map((x) => Math.max(x.real, x.orc)));
  const passo = niceStep(max / 4);
  const topo = Math.ceil(max / passo) * passo;
  const y = (v) => pt + (H - pt - pb) * (1 - v / topo);
  const bw = (W - pl - pr) / 12, barra = Math.min(16, (bw - 10) / 2);
  const ticks = []; for (let v = 0; v <= topo + 1; v += passo) ticks.push(v);
  const h = hover != null ? dados[hover] : null;
  return <div className="mensal">
    <div className="legend"><span><i className="lr2" />Realizado</span><span><i className="lo2" />Orçado</span></div>
    <div className="mensal-plot">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Realizado e orçado por mês" onMouseLeave={() => setHover(null)}>
        {ticks.map((v) => <g key={v}><line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} className="gridl" />
          <text x={pl - 6} y={y(v) + 4} textAnchor="end" className="axl">{fkCurto(v)}</text></g>)}
        {dados.map((x) => { const cx = pl + bw * x.i + bw / 2; return <g key={x.m}>
          {hover === x.i && <rect x={pl + bw * x.i + 1} y={pt} width={bw - 2} height={H - pt - pb} className="hoverband" />}
          {x.real > 0 && <path d={barPath(cx - barra - 1, y(x.real), barra, y(0) - y(x.real))} className="b-real" />}
          {x.orc > 0 && <path d={barPath(cx + 1, y(x.orc), barra, y(0) - y(x.orc))} className="b-orc" />}
          <text x={cx} y={H - 8} textAnchor="middle" className={'axl' + (x.i + 1 > lm ? ' fut' : '')}>{x.m}</text>
          <rect x={pl + bw * x.i} y={pt} width={bw} height={H - pt} fill="transparent" onMouseEnter={() => setHover(x.i)} />
        </g>; })}
        <line x1={pl} x2={W - pr} y1={y(0)} y2={y(0)} className="base" />
      </svg>
      {h && <div className="tip" style={{ left: `${((pl + bw * h.i + bw / 2) / W) * 100}%` }}>
        <b>{h.m}</b>
        <div><i className="lr2" />Realizado <span>{f0(h.real)}</span></div>
        <div><i className="lo2" />Orçado <span>{f0(h.orc)}</span></div>
        <div className={h.real > h.orc ? 'over' : 'under'}>Desvio <span>{(h.real - h.orc > 0 ? '+' : '') + f0(h.real - h.orc)}</span></div>
      </div>}
    </div>
  </div>;
}

const barPath = (x, y, w, h) => { if (h <= 0) return ''; const r = Math.min(4, h, w / 2); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
const niceStep = (v) => { const p = 10 ** Math.floor(Math.log10(v || 1)); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };
const fkCurto = (v) => (v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : v >= 1e3 ? Math.round(v / 1e3) + ' mil' : String(v));
