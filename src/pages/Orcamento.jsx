import React, { useEffect, useMemo, useState } from 'react';
import { sb, MESES, MK, f0, fk, sum, linhaTotal, num, buscarTudo, exportarExcel, erroMsg } from '../lib.js';
import { useApp, toast } from '../App.jsx';

const CLASSES_PADRAO = ['Depreciação e amortização', 'Marketing', 'Outros', 'Pessoal', 'Serviços de terceiros', 'Softwares', 'Viagens'];
const CAMPOS_TXT = ['bloco', 'classificacao', 'conta', 'descricao_conta', 'fornecedor', 'item', 'observacao'];

export default function Orcamento() {
  const { areaSel, area, ano, anoAberto, admin } = useApp();
  const [linhas, setLinhas] = useState(null);
  const [busca, setBusca] = useState('');
  const [reaj, setReaj] = useState('5');
  const [ocupado, setOcupado] = useState(false);
  const ro = !anoAberto;

  const carregar = async () => {
    try {
      const d = await buscarTudo(() => sb.from('orcamento').select('*').eq('area_id', areaSel).eq('ano', ano).order('bloco').order('classificacao').order('id'), []);
      setLinhas(d);
    } catch (e) { toast(erroMsg(e)); setLinhas([]); }
  };
  useEffect(() => { carregar(); }, []);

  const filtradas = useMemo(() => {
    if (!linhas) return [];
    const q = busca.trim().toLowerCase();
    return q ? linhas.filter((l) => CAMPOS_TXT.some((c) => String(l[c] || '').toLowerCase().includes(q))) : linhas;
  }, [linhas, busca]);

  const classes = useMemo(() => [...new Set([...CLASSES_PADRAO, ...(linhas || []).map((l) => l.classificacao)].filter(Boolean))].sort(), [linhas]);
  const contas = useMemo(() => {
    const m = new Map();
    (linhas || []).forEach((l) => l.conta && m.set(l.conta, l.descricao_conta || ''));
    return [...m].sort();
  }, [linhas]);

  const alterarLocal = (id, campo, valor) => setLinhas((ls) => ls.map((l) => (l.id === id ? { ...l, [campo]: valor } : l)));
  const salvar = async (id, campo, valor) => {
    const patch = { [campo]: valor };
    if (campo === 'conta') { const d = contas.find((c) => c[0] === valor); if (d && d[1]) patch.descricao_conta = d[1]; }
    const { data, error } = await sb.from('orcamento').update(patch).eq('id', id).select().single();
    if (error) { toast('Não salvou: ' + erroMsg(error)); carregar(); return; }
    setLinhas((ls) => ls.map((l) => (l.id === id ? data : l)));
  };

  const nova = async (base = {}) => {
    const row = { ano, area_id: areaSel, bloco: 'META', classificacao: 'Outros', ...base };
    delete row.id; delete row.atualizado_em; delete row.atualizado_por;
    const { data, error } = await sb.from('orcamento').insert(row).select().single();
    if (error) return toast('Não criou: ' + erroMsg(error));
    setLinhas((ls) => [...ls, data]);
    setTimeout(() => document.querySelector(`[data-row="${data.id}"] input`)?.focus(), 50);
  };
  const apagar = async (l) => {
    if (!window.confirm(`Apagar a linha "${l.fornecedor || l.item || l.classificacao}"?`)) return;
    const { error } = await sb.from('orcamento').delete().eq('id', l.id);
    if (error) return toast('Não apagou: ' + erroMsg(error));
    setLinhas((ls) => ls.filter((x) => x.id !== l.id));
  };
  const repetir = (l) => salvarVarios([l], (x) => Object.fromEntries(MK.map((k) => [k, x.m1])));

  async function salvarVarios(alvo, fn) {
    setOcupado(true);
    try {
      for (let i = 0; i < alvo.length; i += 20) {
        const res = await Promise.all(alvo.slice(i, i + 20).map((l) => sb.from('orcamento').update(fn(l)).eq('id', l.id).select().single()));
        const err = res.find((r) => r.error);
        if (err) throw err.error;
        const novos = new Map(res.map((r) => [r.data.id, r.data]));
        setLinhas((ls) => ls.map((l) => novos.get(l.id) || l));
      }
    } catch (e) { toast('Erro: ' + erroMsg(e)); }
    setOcupado(false);
  }
  const reajustar = () => {
    const p = num(reaj);
    if (!filtradas.length || !p) return;
    if (!window.confirm(`Aplicar ${p}% em ${filtradas.length} linha(s)${busca ? ' filtradas' : ''}?`)) return;
    salvarVarios(filtradas, (l) => Object.fromEntries(MK.map((k) => [k, Math.round((+l[k] || 0) * (1 + p / 100) * 100) / 100]))).then(() => toast(`Reajuste de ${p}% aplicado`));
  };
  const copiarAnoAnterior = async () => {
    setOcupado(true);
    try {
      const ant = await buscarTudo(() => sb.from('orcamento').select('*').eq('area_id', areaSel).eq('ano', ano - 1));
      if (!ant.length) { toast(`Não há orçamento de ${ano - 1} para copiar`); setOcupado(false); return; }
      const rows = ant.map(({ id, atualizado_em, atualizado_por, ...r }) => ({ ...r, ano }));
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await sb.from('orcamento').insert(rows.slice(i, i + 500));
        if (error) throw error;
      }
      toast(`${rows.length} linhas copiadas de ${ano - 1}`);
      await carregar();
    } catch (e) { toast('Erro: ' + erroMsg(e)); }
    setOcupado(false);
  };

  const exportar = () => {
    const hd = ['Área', 'Ano', 'Bloco', 'Classificação', 'Conta', 'Descrição da conta', 'Fornecedor', 'Item', ...MESES, 'Total', 'Observação'];
    exportarExcel([{ nome: 'Orçamento ' + ano, linhas: [hd, ...(linhas || []).map((l) => [area?.nome, ano, l.bloco, l.classificacao, l.conta, l.descricao_conta, l.fornecedor, l.item, ...MK.map((k) => +l[k]), linhaTotal(l), l.observacao || ''])] }],
      `Orcamento ${ano} - ${(area?.nome || '').replace(/[\/\\]/g, '-')}.xlsx`);
  };

  if (!linhas) return <div className="empty">Carregando orçamento…</div>;

  const tot = MK.map((k) => sum(filtradas.map((l) => l[k])));
  const porClasse = {};
  filtradas.forEach((l) => (porClasse[l.classificacao] = (porClasse[l.classificacao] || 0) + linhaTotal(l)));
  let ultimoGrupo = '';

  return <>
    <div className="head">
      <div><h1>Orçamento {ano} · {area?.nome}</h1>
        <p className="muted">{ro ? 'Este ano está fechado para edição.' : 'Edite direto na tabela — cada célula salva sozinha ao sair dela.'}</p></div>
      <div className="kpis"><div><b>{fk(sum(tot))}</b><span>Total {busca ? 'filtrado' : 'do ano'}</span></div><div><b>{filtradas.length}</b><span>linhas</span></div></div>
    </div>

    <div className="toolbar">
      <input type="search" placeholder="Buscar fornecedor, conta, classificação…" value={busca} onChange={(e) => setBusca(e.target.value)} className="grow" />
      {!ro && <>
        <button className="btn" onClick={() => nova()} disabled={ocupado}>+ Nova linha</button>
        {linhas.length === 0 && <button className="btn ghost" onClick={copiarAnoAnterior} disabled={ocupado}>Copiar de {ano - 1}</button>}
        <span className="inline"><input type="text" inputMode="decimal" value={reaj} onChange={(e) => setReaj(e.target.value)} style={{ width: 64 }} aria-label="Reajuste %" />%
          <button className="btn ghost" onClick={reajustar} disabled={ocupado}>Reajustar</button></span>
      </>}
      <button className="btn ghost" onClick={exportar}>Exportar Excel</button>
    </div>

    {Object.keys(porClasse).length > 0 && <div className="chips">{Object.entries(porClasse).sort((a, b) => b[1] - a[1]).map(([c, v]) => <span key={c} className="chip" onClick={() => setBusca(c)}>{c} <b>{fk(v)}</b></span>)}</div>}

    <datalist id="contas">{contas.map(([k, d]) => <option key={k} value={k}>{d}</option>)}</datalist>
    <div className="scroll grid-wrap">
      <table className="grid">
        <thead><tr><th>Bloco</th><th>Classificação</th><th>Conta</th><th>Fornecedor</th><th>Item / descrição</th>{MESES.map((m) => <th key={m} className="n">{m}</th>)}<th className="n">Total</th><th>Obs.</th><th></th></tr></thead>
        <tbody>
          {filtradas.length === 0 && <tr><td colSpan={20} className="empty">{busca ? 'Nada encontrado.' : `Nenhuma linha em ${ano}. Use "+ Nova linha"${!ro ? ` ou "Copiar de ${ano - 1}"` : ''}.`}</td></tr>}
          {filtradas.map((l) => {
            const g = l.bloco + ' · ' + l.classificacao;
            const head = g !== ultimoGrupo ? (ultimoGrupo = g) : null;
            return <React.Fragment key={l.id}>
              {head && <tr className="grp"><td colSpan={20}>{head}</td></tr>}
              <tr data-row={l.id}>
                <td><select disabled={ro} value={l.bloco} onChange={(e) => { alterarLocal(l.id, 'bloco', e.target.value); salvar(l.id, 'bloco', e.target.value); }}><option>META</option><option>NÃO META</option></select></td>
                <td><select disabled={ro} value={l.classificacao} onChange={(e) => { alterarLocal(l.id, 'classificacao', e.target.value); salvar(l.id, 'classificacao', e.target.value); }}>{classes.map((c) => <option key={c}>{c}</option>)}</select></td>
                <Txt l={l} c="conta" w={76} ro={ro} list="contas" title={l.descricao_conta} on={[alterarLocal, salvar]} />
                <Txt l={l} c="fornecedor" w={290} ro={ro} on={[alterarLocal, salvar]} />
                <Txt l={l} c="item" w={270} ro={ro} on={[alterarLocal, salvar]} />
                {MK.map((k, i) => <Num key={k} l={l} c={k} rot={MESES[i]} ro={ro} on={[alterarLocal, salvar]} />)}
                <td className="n"><b>{f0(linhaTotal(l))}</b></td>
                <Txt l={l} c="observacao" w={230} ro={ro} on={[alterarLocal, salvar]} />
                <td className="acts">{!ro && <>
                  <button className="ic" title="Repetir o valor de Jan em todos os meses" onClick={() => repetir(l)}>⇉</button>
                  <button className="ic" title="Duplicar linha" onClick={() => nova(l)}>⧉</button>
                  <button className="ic del" title="Apagar linha" onClick={() => apagar(l)}>×</button></>}</td>
              </tr>
            </React.Fragment>;
          })}
        </tbody>
        {filtradas.length > 0 && <tfoot><tr><td colSpan={5}>Total</td>{tot.map((v, i) => <td key={i} className="n">{f0(v)}</td>)}<td className="n">{f0(sum(tot))}</td><td colSpan={2}></td></tr></tfoot>}
      </table>
    </div>
    {admin && <p className="muted small">Como administrador você pode editar mesmo com o ano fechado.</p>}
  </>;
}

function Txt({ l, c, w, ro, list, title, on: [alt, salvar] }) {
  const [orig, setOrig] = useState(l[c] ?? '');
  useEffect(() => setOrig(l[c] ?? ''), [l.id]);
  return <td><input className="cell" style={{ width: w, minWidth: w }} disabled={ro} list={list} title={title || l[c] || ''} value={l[c] ?? ''}
    onFocus={() => setOrig(l[c] ?? '')}
    onChange={(e) => alt(l.id, c, e.target.value)}
    onBlur={(e) => { const v = e.target.value.trim(); if (v !== String(orig)) salvar(l.id, c, v || null); }}
    onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { alt(l.id, c, orig); setTimeout(() => e.target.blur()); } }} /></td>;
}

function Num({ l, c, rot, ro, on: [alt, salvar] }) {
  const [txt, setTxt] = useState(null);
  const cancel = React.useRef(false);
  const recemFocado = React.useRef(false);
  const v = +l[c] || 0;
  return <td><input className="cell num" inputMode="decimal" disabled={ro} aria-label={rot}
    value={txt ?? (v ? v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '')}
    onFocus={(e) => { setTxt(v ? String(v).replace('.', ',') : ''); recemFocado.current = true; const el = e.target; requestAnimationFrame(() => el.select()); }}
    onMouseUp={(e) => { if (recemFocado.current) { e.preventDefault(); e.target.select(); } recemFocado.current = false; }}
    onChange={(e) => setTxt(e.target.value)}
    onBlur={() => { const n = Math.round(num(txt) * 100) / 100; setTxt(null); if (cancel.current) { cancel.current = false; return; } if (n !== v) { alt(l.id, c, n); salvar(l.id, c, n); } }}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const td = e.target.closest('td'), tr = td.closest('tr'), idx = [...tr.children].indexOf(td);
        let alvo = e.key === 'ArrowUp' ? tr.previousElementSibling : tr.nextElementSibling;
        while (alvo && !alvo.dataset.row) alvo = e.key === 'ArrowUp' ? alvo.previousElementSibling : alvo.nextElementSibling;
        (alvo?.children[idx]?.querySelector('input') || e.target).focus();
      }
      if (e.key === 'Escape') { cancel.current = true; e.target.blur(); }
    }} /></td>;
}
