import React, { useEffect, useState } from 'react';
import { sb, erroMsg } from '../lib.js';
import { useApp, toast } from '../App.jsx';

export default function Usuarios() {
  const { areas, perfil, recarregarBase } = useApp();
  const [pedidos, setPedidos] = useState([]);
  const [decisao, setDecisao] = useState({});
  const [lista, setLista] = useState(null);
  const [convites, setConvites] = useState([]);
  const [novo, setNovo] = useState({ email: '', papel: 'area', area_id: '' });
  const [busca, setBusca] = useState('');

  const carregar = async () => {
    const [p, c, s] = await Promise.all([sb.from('perfis').select('*').order('papel').order('nome'), sb.from('convites').select('*').order('email'),
      sb.from('solicitacoes').select('*').order('criado_em', { ascending: false }).limit(200)]);
    setPedidos(s.data || []);
    if (p.error) toast(erroMsg(p.error));
    setLista(p.data || []);
    setConvites(c.data || []);
  };
  useEffect(() => { carregar(); }, []);

  const atualizar = async (u, patch) => {
    if (u.user_id === perfil.user_id && patch.papel && patch.papel !== 'admin') return toast('Você não pode tirar o seu próprio acesso de admin.');
    const p = { ...patch };
    if (p.papel === 'area' && !u.area_id && !p.area_id) p.area_id = areas[0]?.id;
    const { error } = await sb.from('perfis').update(p).eq('user_id', u.user_id);
    if (error) return toast('Erro: ' + erroMsg(error));
    toast('Acesso atualizado');
    carregar();
  };
  const convidar = async (e) => {
    e.preventDefault();
    const email = novo.email.trim().toLowerCase();
    if (!email.includes('@')) return toast('Informe um e-mail válido');
    if (novo.papel === 'area' && !novo.area_id) return toast('Escolha a área');
    const existente = lista.find((u) => u.email === email);
    if (existente) { await atualizar(existente, { papel: novo.papel, area_id: novo.area_id || null }); }
    else {
      const { error } = await sb.from('convites').upsert({ email, papel: novo.papel, area_id: novo.area_id || null });
      if (error) return toast('Erro: ' + erroMsg(error));
      toast('Pré-cadastro salvo: a pessoa já entra com o acesso certo');
      carregar();
    }
    setNovo({ email: '', papel: 'area', area_id: novo.area_id });
  };
  const decidir = async (s, aprovar) => {
    const d = decisao[s.id] || {};
    const area = d.area || s.area_id;
    if (!aprovar && !confirm('Recusar o pedido de ' + (s.nome || s.email) + '?')) return;
    const { error } = await sb.rpc('decidir_solicitacao', { p_id: s.id, p_aprovar: aprovar, p_area: area, p_obs: d.obs || null });
    if (error) return toast('Erro: ' + erroMsg(error));
    toast(aprovar ? 'Acesso liberado para ' + (areas.find((a) => a.id === area)?.nome || area) : 'Pedido recusado');
    carregar(); recarregarBase();
  };
  const removerConvite = async (email) => { await sb.from('convites').delete().eq('email', email); carregar(); };

  if (!lista) return <div className="empty">Carregando…</div>;
  const q = busca.trim().toLowerCase();
  const vis = lista.filter((u) => !q || (u.nome + ' ' + u.email).toLowerCase().includes(q));
  const pend = lista.filter((u) => u.papel === 'pendente').length;
  const abertos = pedidos.filter((s) => s.status === 'pendente');
  const decididos = pedidos.filter((s) => s.status !== 'pendente').slice(0, 30);
  const nomeArea = (id) => areas.find((a) => a.id === id)?.nome || id;

  return <>
    <div className="head"><div><h1>Usuários e acessos</h1>
      <p className="muted">Cada pessoa de área vê e edita só a própria área. Admins veem e editam tudo. {pend > 0 && <b className="over">{pend} aguardando liberação.</b>}</p></div></div>

    <section className="card pedidos">
      <h2 className="h2" style={{ marginTop: 0 }}>Pedidos de acesso {abertos.length > 0 ? <span className="badge">{abertos.length}</span> : null}</h2>
      {abertos.length === 0 ? <p className="muted">Nenhum pedido aguardando. Quem entrar sem pré-cadastro escolhe a área e o pedido aparece aqui.</p> :
      <div className="scroll"><table>
        <thead><tr><th>Pessoa</th><th>Área pedida</th><th>Motivo</th><th>Pedido em</th><th>Observação (opcional)</th><th></th></tr></thead>
        <tbody>{abertos.map((s) => { const d = decisao[s.id] || {}; const set = (x) => setDecisao({ ...decisao, [s.id]: { ...d, ...x } }); return <tr key={s.id}>
          <td><b>{s.nome}</b><div className="small muted">{s.email}</div></td>
          <td><select aria-label="Área a liberar" value={d.area || s.area_id} onChange={(e) => set({ area: e.target.value })}>{areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></td>
          <td className="motivo small">{s.motivo || <span className="muted">—</span>}</td>
          <td className="small muted nowrap">{new Date(s.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td>
          <td><input aria-label="Observação" placeholder="Ex.: fale com seu gestor" value={d.obs || ''} onChange={(e) => set({ obs: e.target.value })} /></td>
          <td className="nowrap"><button className="btn" onClick={() => decidir(s, true)}>Aprovar</button> <button className="btn ghost" onClick={() => decidir(s, false)}>Recusar</button></td>
        </tr>; })}</tbody>
      </table></div>}
      {decididos.length > 0 && <details><summary className="small muted">Pedidos já decididos ({decididos.length})</summary>
        <div className="scroll"><table><tbody>{decididos.map((s) => <tr key={s.id}>
          <td>{s.nome || s.email}<div className="small muted">{s.email}</div></td><td>{nomeArea(s.area_id)}</td>
          <td className={s.status === 'aprovada' ? 'under' : 'over'}>{s.status === 'aprovada' ? 'Aprovado' : 'Recusado'}</td>
          <td className="small muted">{s.decidido_em && new Date(s.decidido_em).toLocaleDateString('pt-BR')}</td><td className="small muted">{s.observacao}</td></tr>)}</tbody></table></div></details>}
    </section>

    <form className="card toolbar" onSubmit={convidar}>
      <b title="Para quem pediu por e-mail ou outro canal: a pessoa já entra liberada">Dar acesso direto</b>
      <input type="email" className="grow" placeholder="email@empresa.com.br" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} />
      <select value={novo.papel} onChange={(e) => setNovo({ ...novo, papel: e.target.value })}><option value="area">Área</option><option value="admin">Admin</option></select>
      {novo.papel === 'area' && <select value={novo.area_id} onChange={(e) => setNovo({ ...novo, area_id: e.target.value })}><option value="">Escolha a área…</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>}
      <button className="btn">Salvar</button>
    </form>

    <div className="toolbar"><input type="search" className="grow" placeholder="Buscar pessoa…" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
    <div className="scroll"><table>
      <thead><tr><th>Pessoa</th><th>Papel</th><th>Área</th><th>Desde</th></tr></thead>
      <tbody>{vis.map((u) => <tr key={u.user_id} className={u.papel === 'pendente' ? 'pend' : ''}>
        <td><b>{u.nome}</b><div className="small muted">{u.email}</div></td>
        <td><select value={u.papel} onChange={(e) => atualizar(u, { papel: e.target.value })}><option value="pendente">Pendente (sem acesso)</option><option value="area">Área</option><option value="admin">Admin</option></select></td>
        <td>{u.papel === 'area' ? <select value={u.area_id || ''} onChange={(e) => atualizar(u, { area_id: e.target.value })}>{areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select> : <span className="muted">{u.papel === 'admin' ? 'Todas' : '—'}</span>}</td>
        <td className="small muted">{new Date(u.criado_em).toLocaleDateString('pt-BR')}</td>
      </tr>)}</tbody>
    </table></div>

    {convites.length > 0 && <>
      <h2 className="h2">Pré-cadastros (ainda não entraram)</h2>
      <div className="scroll"><table><tbody>{convites.filter((c) => !lista.some((u) => u.email === c.email)).map((c) => <tr key={c.email}>
        <td>{c.email}</td><td>{c.papel === 'admin' ? 'Admin' : areas.find((a) => a.id === c.area_id)?.nome}</td>
        <td><button className="ic del" title="Remover" onClick={() => removerConvite(c.email)}>×</button></td></tr>)}</tbody></table></div>
    </>}
  </>;
}
