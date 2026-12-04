// Modo demonstração LOCAL (npm run demo). Simula o Supabase em memória.
// Nunca é usado no site publicado.
const MK = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12'];
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

export async function criarMock() {
  const papel = new URLSearchParams(location.search).get('papel') || 'admin';
  const AREAS = ['FOLKS', 'JURIDICO/GRC', 'DADOS/ENGENHARIA/CYBER', 'MISSION CONTROL/PF/CS', 'PRODUTO', 'PERFORMANCE/PM/CRM', 'DESIGN', 'RI', 'COMERCIAL', 'DIRETORIA', 'BITCOIN', 'DIR. FINANCEIRA', 'ESTRATEGIA', 'OPERAÇÕES'];
  const db = { areas: AREAS.map((n) => ({ id: slug(n), nome: n, ativa: true })), anos: [{ ano: 2026, aberto: true }, { ano: 2027, aberto: true }],
    perfis: [], convites: [], centros_custo: [], orcamento: [], lancamentos: [], comentarios: [], historico: [], solicitacoes: [] };
  const me = { user_id: 'u1', email: 'ana.lima@demo', nome: 'Ana Lima', papel, area_id: papel === 'area' ? 'performance-pm-crm' : null, criado_em: new Date().toISOString() };
  db.perfis.push(me, { user_id: 'u2', email: 'fulano@demo', nome: 'Fulano', papel: 'pendente', area_id: null, criado_em: new Date().toISOString() });
  db.perfis.push({ user_id: 'u3', email: 'maria@demo', nome: 'Maria Souza', papel: 'pendente', area_id: null, criado_em: new Date().toISOString() });
  if (papel === 'pendente') { me.papel = 'pendente'; }
  let seq = 1;
  db.solicitacoes.push({ id: 900, user_id: 'u3', email: 'maria@demo', nome: 'Maria Souza', area_id: 'dir-financeira', motivo: 'Sou analista de FP&A e vou cuidar do orçamento do financeiro.', status: 'pendente', criado_em: new Date().toISOString() });
  try {
    const d = await (await fetch('/demo/data.json')).json();
    const id = (n) => db.areas.find((a) => a.nome === n)?.id;
    for (const [a, b, c, k, f, it, dp, m] of d.orc) if (id(a)) db.orcamento.push({ id: seq++, ano: 2026, area_id: id(a), departamento: dp, bloco: /^N/.test(b) ? 'NÃO META' : 'META', classificacao: String(c).trim() || 'Outros', conta: k, descricao_conta: d.contas[k] || '', fornecedor: f, item: it, ...Object.fromEntries(MK.map((x, i) => [x, m[i]])), observacao: null, atualizado_em: new Date().toISOString() });
    // 2027 já planejado na demonstração: mesmo orçado com reajuste de 8%
    db.orcamento.filter((o) => o.ano === 2026).forEach((o) => db.orcamento.push({ ...o, id: seq++, ano: 2027, ...Object.fromEntries(MK.map((x) => [x, Math.round(o[x] * 1.08 * 100) / 100])) }));
    for (const [a, b, c, k, f, m] of d.real) m.forEach((v, i) => { if (v) db.lancamentos.push({ id: seq++, ano: 2026, mes: i + 1, data: `2026-${String(i + 1).padStart(2, '0')}-28`, conta: k, nome_conta: d.contas[k] || '', valor: v, historico: 'Lançamento consolidado (demo)', fornecedor: f, nome_centro: a, tipo: 'DRE', area_id: id(a) || null, area_original: a, bloco: b, classificacao: String(c).trim(), conta_final: k, ajustado: false }); });
  } catch (e) { console.warn('demo sem dados', e); }

  const view = () => {
    const m = new Map();
    for (const l of db.lancamentos) { if (!l.area_id || l.tipo !== 'DRE') continue; const k = [l.ano, l.mes, l.area_id, l.bloco || 'META', l.classificacao || 'Outros', l.conta_final, l.fornecedor || '(sem fornecedor)'].join('|');
      if (!m.has(k)) m.set(k, { ano: l.ano, mes: l.mes, area_id: l.area_id, bloco: l.bloco || 'META', classificacao: l.classificacao || 'Outros', conta: l.conta_final, fornecedor: l.fornecedor || '(sem fornecedor)', valor: 0 }); m.get(k).valor += +l.valor; }
    return [...m.values()];
  };
  const visivel = (t, r) => { if (me.papel === 'admin') return true; if (t === 'solicitacoes') return r.user_id === me.user_id; if (me.papel === 'pendente') return t === 'anos' || (t === 'perfis' && r.user_id === me.user_id); if (t === 'areas') return r.id === me.area_id; if (['orcamento', 'lancamentos', 'comentarios', 'historico', 'realizado_mensal'].includes(t)) return r.area_id === me.area_id; return true; };
  const tabela = (t) => (t === 'realizado_mensal' ? view() : db[t]).filter((r) => visivel(t, r));
  const hist = (t, acao, antes, depois) => { if (t === 'orcamento' || (t === 'lancamentos' && acao === 'UPDATE')) db.historico.push({ id: seq++, tabela: t, registro: (depois || antes).id, acao, area_id: (depois || antes).area_id, antes, depois, usuario: me.user_id, quando: new Date().toISOString() }); };

  function q(t) {
    const st = { filtros: [], ord: [], range: null, op: 'select', count: false, head: false, payload: null, ret: false, single: null };
    const api = {
      select(_s, o) { if (st.op === 'select') { st.count = !!o?.count; st.head = !!o?.head; } else st.ret = true; return api; },
      eq(c, v) { st.filtros.push((r) => String(r[c]) === String(v)); return api; },
      is(c, v) { st.filtros.push((r) => (r[c] ?? null) === v); return api; },
      or(s) { const parts = s.split(',').map((p) => p.split('.ilike.')); st.filtros.push((r) => parts.some(([c, v]) => String(r[c] || '').toLowerCase().includes(v.replace(/%/g, '').toLowerCase()))); return api; },
      order(c, o) { st.ord.push([c, o?.ascending === false ? -1 : 1]); return api; },
      range(a, b) { st.range = [a, b]; return api; },
      limit(n) { st.range = [0, n - 1]; return api; },
      single() { st.single = 'one'; return api; }, maybeSingle() { st.single = 'maybe'; return api; },
      insert(p) { st.op = 'insert'; st.payload = p; return api; },
      upsert(p) { st.op = 'upsert'; st.payload = p; return api; },
      update(p) { st.op = 'update'; st.payload = p; return api; },
      delete() { st.op = 'delete'; return api; },
      then(ok, ko) { return Promise.resolve(run()).then(ok, ko); },
    };
    const run = () => {
      const pass = (r) => st.filtros.every((f) => f(r));
      if (st.op === 'insert' || st.op === 'upsert') {
        const rows = (Array.isArray(st.payload) ? st.payload : [st.payload]).map((r) => ({ ...r }));
        const out = rows.map((r) => {
          const key = t === 'centros_custo' ? 'codigo' : t === 'convites' ? 'email' : t === 'anos' ? 'ano' : null;
          const ex = key && db[t].find((x) => x[key] === r[key]);
          if (ex) { Object.assign(ex, r); return ex; }
          const n = { ...(t === 'orcamento' ? Object.fromEntries(MK.map((k) => [k, 0])) : {}), id: seq++, criado_em: new Date().toISOString(), autor: me.user_id, atualizado_em: new Date().toISOString(), ...r };
          db[t].push(n); hist(t, 'INSERT', null, n); return n;
        });
        return { data: st.single ? out[0] : out, error: null };
      }
      if (st.op === 'update') {
        const alvo = tabela(t).filter(pass);
        alvo.forEach((r) => { const antes = { ...r }; Object.assign(r, st.payload, { atualizado_em: new Date().toISOString() }); hist(t, 'UPDATE', antes, { ...r }); });
        return { data: st.single ? alvo[0] : alvo, error: null };
      }
      if (st.op === 'delete') { const alvo = tabela(t).filter(pass); alvo.forEach((r) => hist(t, 'DELETE', r, null)); db[t] = db[t].filter((r) => !alvo.includes(r)); return { data: null, error: null }; }
      let rows = tabela(t).filter(pass);
      for (const [c, d] of [...st.ord].reverse()) rows = [...rows].sort((a, b) => (a[c] > b[c] ? d : a[c] < b[c] ? -d : 0));
      const count = rows.length;
      if (st.range) rows = rows.slice(st.range[0], st.range[1] + 1);
      if (st.single) return { data: rows[0] || null, error: null };
      return { data: st.head ? null : rows.map((r) => ({ ...r })), count: st.count ? count : null, error: null };
    };
    return api;
  }

  const sessao = { user: { id: me.user_id, email: me.email } };
  return {
    from: q,
    rpc: async (n, a) => {
      if (n === 'nomes_usuarios') return { data: db.perfis.filter((p) => a.ids.includes(p.user_id)).map((p) => ({ user_id: p.user_id, nome: p.nome })), error: null };
      if (n === 'importar_lancamentos') { if (a.p_limpar) db.lancamentos = db.lancamentos.filter((l) => l.ano !== a.p_ano); a.p_linhas.forEach((x) => db.lancamentos.push({ ...x, id: seq++, ano: a.p_ano, area_id: db.areas.find((y) => y.nome.toUpperCase() === x.area.toUpperCase())?.id || null, area_original: x.area })); return { data: a.p_linhas.length, error: null }; }
      if (n === 'importar_orcamento') { if (a.p_limpar) db.orcamento = db.orcamento.filter((l) => l.ano !== a.p_ano); let c = 0; a.p_linhas.forEach((x) => { const id = db.areas.find((y) => y.nome.toUpperCase() === x.area.toUpperCase())?.id; if (id) { c++; db.orcamento.push({ ...x, id: seq++, ano: a.p_ano, area_id: id, ...Object.fromEntries(MK.map((k, i) => [k, x.m[i]])) }); } }); return { data: c, error: null }; }
      if (n === 'areas_disponiveis') return { data: db.areas.map(({ id, nome }) => ({ id, nome })), error: null };
      if (n === 'pedir_acesso') { let s = db.solicitacoes.find((x) => x.user_id === me.user_id && x.status === 'pendente'); if (!s) { s = { id: seq++, user_id: me.user_id, email: me.email, nome: me.nome, status: 'pendente' }; db.solicitacoes.push(s); } Object.assign(s, { area_id: a.p_area, motivo: a.p_motivo, criado_em: new Date().toISOString() }); return { data: s.id, error: null }; }
      if (n === 'decidir_solicitacao') { const s = db.solicitacoes.find((x) => x.id === a.p_id); if (s.status !== 'pendente') return { error: { message: 'Esse pedido já foi decidido.' } }; const area = a.p_area || s.area_id; if (a.p_aprovar) Object.assign(db.perfis.find((p) => p.user_id === s.user_id), { papel: 'area', area_id: area }); Object.assign(s, { status: a.p_aprovar ? 'aprovada' : 'recusada', area_id: area, observacao: a.p_obs, decidido_em: new Date().toISOString() }); return { data: null, error: null }; }
      return { data: null, error: null };
    },
    auth: {
      getSession: async () => ({ data: { session: papel === 'login' ? null : sessao } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithOAuth: async () => ({}), signInWithOtp: async () => ({}), verifyOtp: async () => ({}), signOut: async () => location.reload(),
    },
  };
}
