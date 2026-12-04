import React, { useEffect, useState } from 'react';
import { sb, erroMsg } from '../lib.js';
import { useApp, toast } from '../App.jsx';

const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

export default function Configuracoes() {
  const { areas, anos, recarregarBase } = useApp();
  const [cc, setCc] = useState([]);
  const [novaArea, setNovaArea] = useState('');
  const [novoAno, setNovoAno] = useState('');

  const carregarCc = async () => { const { data } = await sb.from('centros_custo').select('*').order('codigo'); setCc(data || []); };
  useEffect(() => { carregarCc(); }, []);

  const exec = async (p, ok) => { const { error } = await p; if (error) return toast('Erro: ' + erroMsg(error)); if (ok) toast(ok); recarregarBase(); };

  return <>
    <div className="head"><div><h1>Configurações</h1><p className="muted">Anos de orçamento, áreas e centros de custo.</p></div></div>
    <div className="cols">
      <section className="card">
        <h3>Anos</h3>
        <p className="muted small">Ano <b>fechado</b>: as áreas só consultam; apenas admins editam.</p>
        <table><tbody>{anos.map((a) => <tr key={a.ano}><td><b>{a.ano}</b></td>
          <td><label className="inline"><input type="checkbox" checked={a.aberto} onChange={(e) => exec(sb.from('anos').update({ aberto: e.target.checked }).eq('ano', a.ano), e.target.checked ? `${a.ano} aberto para edição` : `${a.ano} fechado`)} /> Aberto para as áreas</label></td></tr>)}</tbody></table>
        <form className="row" onSubmit={(e) => { e.preventDefault(); const y = +novoAno; if (y > 2000) exec(sb.from('anos').insert({ ano: y, aberto: true }), `Ano ${y} criado`); setNovoAno(''); }}>
          <input type="number" placeholder="Novo ano" value={novoAno} onChange={(e) => setNovoAno(e.target.value)} style={{ width: 120 }} /><button className="btn ghost">Adicionar ano</button></form>
      </section>

      <section className="card">
        <h3>Áreas</h3>
        <table><tbody>{areas.map((a) => <tr key={a.id}><td><input className="cell" defaultValue={a.nome} onBlur={(e) => e.target.value.trim() && e.target.value !== a.nome && exec(sb.from('areas').update({ nome: e.target.value.trim() }).eq('id', a.id), 'Área renomeada')} /></td></tr>)}</tbody></table>
        <form className="row" onSubmit={(e) => { e.preventDefault(); const n = novaArea.trim(); if (n) exec(sb.from('areas').insert({ id: slug(n), nome: n }), 'Área criada'); setNovaArea(''); }}>
          <input placeholder="Nova área" value={novaArea} onChange={(e) => setNovaArea(e.target.value)} /><button className="btn ghost">Adicionar área</button></form>
      </section>

      <section className="card">
        <h3>Centros de custo → área</h3>
        <p className="muted small">Vem da aba PARAMETROS na importação. Usado para alocar lançamentos novos.</p>
        <div className="scroll" style={{ maxHeight: 420 }}><table><tbody>{cc.map((c) => <tr key={c.codigo}><td>{c.codigo}</td><td className="small">{c.nome}</td>
          <td><select value={c.area_id || ''} onChange={async (e) => { await exec(sb.from('centros_custo').update({ area_id: e.target.value || null }).eq('codigo', c.codigo), 'Centro de custo atualizado'); carregarCc(); }}>
            <option value="">(sem área)</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></td></tr>)}
          {!cc.length && <tr><td className="muted">Nenhum centro de custo — importe a planilha.</td></tr>}</tbody></table></div>
      </section>
    </div>
  </>;
}
