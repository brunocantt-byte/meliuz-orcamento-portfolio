import React, { useEffect, useMemo, useState, createContext, useContext, useCallback } from 'react';
import { sb, configurado, erroMsg } from './lib.js';
import Painel from './pages/Painel.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Icon from './icons.jsx';
import Orcamento from './pages/Orcamento.jsx';
import Acompanhamento from './pages/Acompanhamento.jsx';
import Lancamentos from './pages/Lancamentos.jsx';
import Usuarios from './pages/Usuarios.jsx';
import Configuracoes from './pages/Configuracoes.jsx';
import Importar from './pages/Importar.jsx';
import Historico from './pages/Historico.jsx';

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const ANO_ATUAL = 2026;

function useHash() {
  const [h, setH] = useState(() => location.hash.slice(1));
  useEffect(() => {
    const f = () => setH(location.hash.slice(1));
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return [h, (v) => (location.hash = v)];
}

export function Toast() {
  const [m, setM] = useState('');
  useEffect(() => {
    let t;
    const f = (e) => { setM(e.detail); clearTimeout(t); t = setTimeout(() => setM(''), 3000); };
    addEventListener('toast', f);
    return () => removeEventListener('toast', f);
  }, []);
  return <div className={'toast' + (m ? ' on' : '')} role="status">{m}</div>;
}
export const toast = (m) => dispatchEvent(new CustomEvent('toast', { detail: m }));

export default function App() {
  const [sessao, setSessao] = useState(undefined);
  const [perfil, setPerfil] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSessao(s));
    // erro vindo do login (ex.: e-mail fora do domínio)
    const p = new URLSearchParams(location.hash.slice(1) || location.search.slice(1));
    if (p.get('error_description')) { setErro(p.get('error_description')); history.replaceState(null, '', location.pathname); }
    return () => data.subscription.unsubscribe();
  }, []);

  const carregarPerfil = useCallback(async () => {
    if (!sessao) { setPerfil(null); return; }
    const { data, error } = await sb.from('perfis').select('*').eq('user_id', sessao.user.id).maybeSingle();
    if (error) setErro(erroMsg(error));
    setPerfil(data || { papel: 'pendente', email: sessao.user.email });
  }, [sessao]);
  useEffect(() => { carregarPerfil(); }, [carregarPerfil]);

  if (!configurado) return <Tela titulo="Falta configurar o Supabase">
    <p>Crie o arquivo <code>.env</code> a partir do <code>.env.example</code> com a URL e a anon key do seu projeto e rode de novo.</p></Tela>;
  if (sessao === undefined || (sessao && !perfil)) return <Tela titulo="Carregando…" />;
  if (!sessao) return <Login erro={erro} />;
  if (perfil.papel === 'pendente' || (perfil.papel === 'area' && !perfil.area_id)) return <PedirAcesso perfil={perfil} verificar={carregarPerfil} />;
  return <Shell perfil={perfil} />;
}

const dataBR = (d) => new Date(d).toLocaleDateString('pt-BR');

function PedirAcesso({ perfil, verificar }) {
  const [areas, setAreas] = useState([]);
  const [pedido, setPedido] = useState(undefined);
  const [form, setForm] = useState({ area: '', motivo: '' });
  const [editando, setEditando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const carregar = useCallback(async () => {
    const [a, s] = await Promise.all([
      sb.rpc('areas_disponiveis'),
      sb.from('solicitacoes').select('*').eq('user_id', perfil.user_id).order('criado_em', { ascending: false }).limit(1),
    ]);
    setAreas(a.data || []);
    const ult = s.data?.[0] || null;
    setPedido(ult);
    if (ult?.status === 'pendente') setForm({ area: ult.area_id, motivo: ult.motivo || '' });
  }, [perfil.user_id]);
  useEffect(() => { carregar(); }, [carregar]);

  const enviar = async (e) => {
    e.preventDefault();
    if (!form.area) return toast('Escolha a área');
    setEnviando(true);
    const { error } = await sb.rpc('pedir_acesso', { p_area: form.area, p_motivo: form.motivo });
    setEnviando(false);
    if (error) return toast(erroMsg(error));
    toast('Pedido enviado');
    setEditando(false);
    carregar();
  };
  const nomeArea = (id) => areas.find((a) => a.id === id)?.nome || id;
  const sair = <button className="btn ghost" onClick={() => sb.auth.signOut()}>Sair</button>;

  if (pedido === undefined) return <Tela titulo="Carregando…" />;

  if (pedido?.status === 'pendente' && !editando) return <Tela titulo="Pedido enviado">
    <p>Você pediu acesso à área <b>{nomeArea(pedido.area_id)}</b> em {dataBR(pedido.criado_em)}.</p>
    {pedido.motivo && <p className="muted">“{pedido.motivo}”</p>}
    <p>Um administrador vai analisar. Quando for aprovado, clique em <b>Verificar de novo</b>.</p>
    <div className="row"><button className="btn" onClick={() => { verificar(); carregar(); }}>Verificar de novo</button>
      <button className="btn ghost" onClick={() => setEditando(true)}>Alterar pedido</button>{sair}</div>
  </Tela>;

  return <Tela titulo="Pedir acesso">
    <p>Você entrou como <b>{perfil.email}</b>. Escolha a sua área. Um administrador vai aprovar, e você só verá os dados dela.</p>
    {pedido?.status === 'recusada' && <p className="alert">Seu pedido anterior ({nomeArea(pedido.area_id)}) foi recusado{pedido.observacao ? `: “${pedido.observacao}”` : '.'} Você pode pedir de novo.</p>}
    <form onSubmit={enviar} className="login">
      <label>Área
        <select required value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>
          <option value="">Escolha a área…</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>
      </label>
      <label>Motivo / cargo (opcional)
        <textarea rows={3} maxLength={1000} value={form.motivo} placeholder="Ex.: Sou analista de FP&A e cuido do orçamento da área" onChange={(e) => setForm({ ...form, motivo: e.target.value })} />
      </label>
      <button className="btn big" disabled={enviando}>{enviando ? 'Enviando…' : 'Pedir acesso'}</button>
      <div className="row">{editando && <button type="button" className="btn ghost" onClick={() => setEditando(false)}>Cancelar</button>}{sair}</div>
    </form>
  </Tela>;
}

function Tela({ titulo, children }) {
  return <div className="center"><div className="card narrow"><div className="brand"><span className="logo">méliuz</span><span className="sub">Orçamento</span></div><h1>{titulo}</h1>{children}</div><Toast /></div>;
}

const DOMINIO = 'meliuz.com.br';
const msgLogin = (e) => {
  const m = erroMsg(e);
  if (/domínio|Database error/i.test(m)) return `Use o seu e-mail @${DOMINIO} para entrar.`;
  if (/expired|invalid|Token has/i.test(m)) return 'Código inválido ou expirado. Peça um novo código.';
  if (/rate limit|security purposes|seconds/i.test(m)) return 'Aguarde um minuto antes de pedir outro código.';
  return m;
};

function Login({ erro }) {
  const [email, setEmail] = useState(() => localStorage.getItem('ultimoEmail') || '');
  const [etapa, setEtapa] = useState('email'); // 'email' | 'codigo'
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState(erro ? msgLogin(erro) : '');

  const pedirCodigo = async (ev) => {
    ev?.preventDefault();
    const e = email.trim().toLowerCase();
    if (!e.endsWith('@' + DOMINIO)) { setMsg(`Use o seu e-mail @${DOMINIO}.`); return; }
    setEnviando(true); setMsg('');
    const { error } = await sb.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true, emailRedirectTo: location.origin } });
    setEnviando(false);
    if (error) { setMsg(msgLogin(error)); return; }
    localStorage.setItem('ultimoEmail', e);
    setEmail(e); setCodigo(''); setEtapa('codigo');
  };

  const confirmar = async (ev) => {
    ev.preventDefault();
    const token = codigo.replace(/\D/g, '');
    if (token.length < 6) { setMsg('Digite o código que chegou no seu e-mail.'); return; }
    setEnviando(true); setMsg('');
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    setEnviando(false);
    if (error) setMsg(msgLogin(error));
  };

  const passo2 = etapa === 'codigo';
  return <div className="auth">
    <div className="auth-bg" aria-hidden="true"><i className="s1" /><i className="s2" /><i className="s3" /><span className="m">m</span></div>
    <AuthHero />
    <main className="auth-side">
      <div className="auth-box">
        <i className="auth-box-blob" aria-hidden="true" />
        <div className="auth-logo"><span className="logo">méliuz</span><span className="sub">Orçamento</span></div>
        <div className="auth-steps" aria-label={passo2 ? 'Passo 2 de 2' : 'Passo 1 de 2'}>
          <span className={passo2 ? 'feito' : 'on'}>1. E-mail</span><i /><span className={passo2 ? 'on' : ''}>2. Código</span>
        </div>
        <h1>{passo2 ? 'Confira seu e-mail' : 'Entrar'}</h1>
        {!passo2 && <p className="auth-lead">Sem senha: enviamos um código para o seu e-mail <b>@{DOMINIO}</b>.</p>}
        {msg && <p className="alert">{msg}</p>}
        {!passo2 ? (
          <form onSubmit={pedirCodigo} className="login">
            <label>Seu e-mail da empresa
              <span className="inp"><IcoEmail />
                <input type="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={'nome@' + DOMINIO} autoComplete="email" /></span>
            </label>
            <button className="btn big rosa" disabled={enviando}>{enviando ? 'Enviando…' : <>Receber código por e-mail <Seta /></>}</button>
          </form>
        ) : (
          <form onSubmit={confirmar} className="login">
            <p className="auth-lead">Enviamos um e-mail para <b>{email}</b>. <b>Clique no link “Entrar”</b> do e-mail ou digite abaixo o código que vier nele. Vale por 1 hora; se não chegar, veja a caixa de spam.</p>
            <label>Código (se vier no e-mail)
              <span className="inp"><input inputMode="numeric" autoComplete="one-time-code" autoFocus value={codigo} maxLength={10}
                onChange={(e) => setCodigo(e.target.value)} placeholder="000000" className="codigo" /></span>
            </label>
            <button className="btn big rosa" disabled={enviando}>{enviando ? 'Entrando…' : <>Entrar <Seta /></>}</button>
            <div className="row">
              <button type="button" className="btn ghost" onClick={() => { setEtapa('email'); setMsg(''); }}>Trocar e-mail</button>
              <button type="button" className="btn ghost" onClick={pedirCodigo} disabled={enviando}>Reenviar código</button>
            </div>
          </form>
        )}
        <p className="auth-foot"><IcoInfo /><span>Primeiro acesso? Entre com seu e-mail e escolha a sua área. Um administrador libera o acesso.</span></p>
      </div>
      <Toast />
    </main>
  </div>;
}

const IcoEmail = () => <svg className="ico-mail" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4.5" width="20" height="15" rx="3" fill="#ff1f75" /><path d="M3.5 7l8.5 6 8.5-6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const IcoInfo = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M12 11v6M12 7.5v.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
const Seta = () => <svg className="seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;

// Lado esquerdo do login: marca, chamada e ilustração do produto (só decoração)
function AuthHero() {
  const barras = [[20, 34], [28, 46], [34, 52], [48, 62], [60, 70]];
  return <aside className="auth-hero">
    <div className="auth-brand"><span className="logo">méliuz</span><i /><span className="sub">Orçamento</span></div>
    <div className="auth-copy">
      <h2>O orçamento da sua área, <em>num lugar só.</em></h2>
      <p>Monte, acompanhe e ajuste o orçamento com o realizado atualizado mês a mês.</p>
    </div>
    <div className="auth-mock" aria-hidden="true">
      <div className="mk mk-chart">
        <b className="mk-t">Realizado x Orçado</b>
        <div className="mk-leg"><span><i className="r" />Realizado</span><span><i className="o" />Orçado</span></div>
        <svg viewBox="0 0 200 78">{barras.map(([r, o], i) => <g key={i}>
          <rect x={14 + i * 38} y={76 - o} width="13" height={o} rx="4" fill="#ffd0df" />
          <rect x={23 + i * 38} y={76 - r - 6} width="9" height={r + 6} rx="4" fill="#ff1f75" /></g>)}</svg>
      </div>
      <div className="mk mk-stat"><b className="mk-t">Consumido no ano</b><b className="num">87%</b><div className="mk-meter"><i /></div></div>
      <div className="mk mk-xls"><span className="xls">X</span>Exportar para Excel</div>
      <div className="mk mk-chip"><svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>Dentro do orçamento</div>
    </div>
  </aside>;
}


function Shell({ perfil }) {
  const admin = perfil.papel === 'admin';
  const [rota, irPara] = useHash();
  const [areas, setAreas] = useState([]);
  const [anos, setAnos] = useState([]);
  const [areaSel, setAreaSel] = useState(admin ? null : perfil.area_id);
  const [ano, setAno] = useState(ANO_ATUAL);
  const [pedidos, setPedidos] = useState(0);

  const recarregarBase = useCallback(async () => {
    const [a, y] = await Promise.all([sb.from('areas').select('*').order('nome'), sb.from('anos').select('*').order('ano')]);
    setAreas(a.data || []);
    setAnos(y.data || []);
    if (admin) {
      setAreaSel((s) => s || a.data?.[0]?.id || null);
      const { count } = await sb.from('solicitacoes').select('id', { count: 'exact', head: true }).eq('status', 'pendente');
      setPedidos(count || 0);
    }
  }, [admin]);
  useEffect(() => { recarregarBase(); }, [recarregarBase]);

  const menu = [
    admin && ['dashboard', 'Dashboard', 'home'],
    admin && ['painel', 'Visão geral', 'bars'],
    ['orcamento', 'Orçamento', 'layers'],
    ['acompanhamento', 'Orçado x realizado', 'trend'],
    ['lancamentos', 'Lançamentos', 'file'],
    ['historico', 'Histórico', 'clock'],
    admin && ['usuarios', 'Usuários', 'users'],
    admin && ['config', 'Configurações', 'gear'],
    admin && ['importar', 'Importar planilha', 'upload'],
  ].filter(Boolean);
  const atual = menu.find((m) => m[0] === rota)?.[0] || menu[0][0];
  const area = areas.find((a) => a.id === areaSel);
  const anoInfo = anos.find((a) => a.ano === ano);
  const ctx = useMemo(() => ({ perfil, admin, areas, anos, areaSel, area, setAreaSel, ano, setAno, anoAberto: admin || !!anoInfo?.aberto, recarregarBase, irPara, ANO_ATUAL }),
    [perfil, admin, areas, anos, areaSel, area, ano, anoInfo, recarregarBase]);

  const Pagina = { dashboard: Dashboard, painel: Painel, orcamento: Orcamento, acompanhamento: Acompanhamento, lancamentos: Lancamentos, historico: Historico, usuarios: Usuarios, config: Configuracoes, importar: Importar }[atual];
  const semArea = ['orcamento', 'acompanhamento', 'lancamentos', 'historico'].includes(atual) && !area;

  return <Ctx.Provider value={ctx}>
    <div className="shell">
      <aside className="side">
        <i className="side-blob a" aria-hidden="true" /><i className="side-blob b" aria-hidden="true" /><i className="side-blob c" aria-hidden="true" />
        <div className="brand"><span className="logo">méliuz</span><span className="sub">Orçamento</span></div>
        <nav>{menu.map(([k, l, ic]) => <a key={k} href={'#' + k} aria-current={k === atual ? 'page' : undefined}>
          <Icon n={ic} /><span className="nl">{l}</span>{k === 'usuarios' && pedidos > 0 && <span className="badge" title={pedidos + ' pedido(s) de acesso'}>{pedidos}</span>}</a>)}</nav>
        <div className="me">
          <span className="avatar" aria-hidden="true">{(perfil.nome || perfil.email || '?').trim()[0].toUpperCase()}</span>
          <div className="me-t"><div title={perfil.email}>{perfil.nome || perfil.email.split('@')[0]}</div>
            <small>{admin ? 'Administrador' : area?.nome || ''}</small></div>
          <button className="ic-btn sair" onClick={() => sb.auth.signOut()} title="Sair" aria-label="Sair"><Icon n="logout" /></button>
        </div>
      </aside>
      <div className="content">
        <header className="topbar">
          {admin && !['dashboard', 'painel', 'usuarios', 'config', 'importar'].includes(atual) && <label className="pick">Área
            <select value={areaSel || ''} onChange={(e) => setAreaSel(e.target.value)}>{areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></label>}
          {!admin && <div className="pick"><b>{area?.nome}</b></div>}
          {!['usuarios', 'config', 'importar'].includes(atual) && <label className="pick">Ano
            <select value={ano} onChange={(e) => setAno(+e.target.value)}>{(anos.length ? anos : [{ ano }]).map((a) => <option key={a.ano} value={a.ano}>{a.ano}{a.aberto === false ? ' (fechado)' : ''}</option>)}</select></label>}
        </header>
        <main>{semArea ? <div className="empty">Nenhuma área disponível.</div> : <Pagina key={atual + (areaSel || '') + ano} />}</main>
      </div>
    </div>
    <Toast />
  </Ctx.Provider>;
}
