import React, { useState } from 'react';
import { sb, erroMsg } from '../lib.js';
import { useApp, toast } from '../App.jsx';
import { lerPlanilha as ler } from '../importador.js';

const lerPlanilha = async (file) => ler(await import('xlsx'), await file.arrayBuffer());

const LOTE = 1000;


export default function Importar() {
  const { areas, ANO_ATUAL, recarregarBase } = useApp();
  const [ano, setAno] = useState(ANO_ATUAL);
  const [lido, setLido] = useState(null);
  const [opc, setOpc] = useState({ lanc: true, orc: false, par: true });
  const [log, setLog] = useState([]);
  const [rodando, setRodando] = useState(false);
  const [prog, setProg] = useState('');
  const diz = (t) => setLog((l) => [...l, t]);

  const abrir = async (f) => {
    setLog([]); setLido(null);
    try {
      diz('Lendo ' + f.name + '…');
      const d = await lerPlanilha(f);
      const { count } = await sb.from('orcamento').select('id', { count: 'exact', head: true }).eq('ano', ano);
      setLido({ ...d, orcExistente: count || 0 });
      setOpc({ lanc: true, orc: !count, par: true });
      diz(`Encontrei ${d.lancamentos.length.toLocaleString('pt-BR')} lançamentos, ${d.orcamento.length} linhas de orçamento e ${d.parametros.length} centros de custo.`);
    } catch (e) { diz('Erro: ' + erroMsg(e)); }
  };

  const importar = async () => {
    setRodando(true);
    try {
      if (opc.par) {
        const porNome = Object.fromEntries(areas.map((a) => [a.nome.toUpperCase(), a.id]));
        const rows = lido.parametros.map((p) => ({ codigo: p.codigo, nome: lido.centros.get(p.codigo) || null, area_id: porNome[p.area.toUpperCase()] || null }));
        const { error } = await sb.from('centros_custo').upsert(rows);
        if (error) throw error;
        diz(`✓ ${rows.length} centros de custo atualizados`);
      }
      if (opc.lanc) {
        const L = lido.lancamentos;
        let n = 0;
        for (let i = 0; i < L.length; i += LOTE) {
          const { data, error } = await sb.rpc('importar_lancamentos', { p_ano: ano, p_linhas: L.slice(i, i + LOTE), p_limpar: i === 0 });
          if (error) throw error;
          n += data;
          setProg(`Gravando lançamentos: ${n.toLocaleString('pt-BR')} de ${L.length.toLocaleString('pt-BR')}…`);
        }
        setProg('');
        diz(`✓ ${n.toLocaleString('pt-BR')} lançamentos de ${ano} gravados`);
      }
      if (opc.orc) {
        const { data, error } = await sb.rpc('importar_orcamento', { p_ano: ano, p_linhas: lido.orcamento, p_limpar: true });
        if (error) throw error;
        diz(`✓ ${data} linhas de orçamento ${ano} gravadas`);
      }
      diz('Pronto! Os dados já aparecem para todas as áreas.');
      toast('Importação concluída');
      recarregarBase();
    } catch (e) { diz('Erro: ' + erroMsg(e)); }
    setRodando(false);
  };

  return <>
    <div className="head"><div><h1>Importar planilha</h1>
      <p className="muted">No Google Sheets do acompanhamento: <b>Arquivo → Fazer download → Microsoft Excel (.xlsx)</b>. Depois envie o arquivo aqui.</p></div></div>
    <div className="card narrow-l">
      <div className="toolbar">
        <label className="inline">Ano dos dados <input type="number" value={ano} onChange={(e) => setAno(+e.target.value)} style={{ width: 100 }} /></label>
        <input type="file" accept=".xlsx" onChange={(e) => e.target.files[0] && abrir(e.target.files[0])} disabled={rodando} />
      </div>
      {lido && <>
        <label className="opt"><input type="checkbox" checked={opc.par} onChange={(e) => setOpc({ ...opc, par: e.target.checked })} />
          <span><b>Centros de custo</b> (aba PARAMETROS) — {lido.parametros.length} itens</span></label>
        <label className="opt"><input type="checkbox" checked={opc.lanc} onChange={(e) => setOpc({ ...opc, lanc: e.target.checked })} />
          <span><b>Realizado</b> (aba BASE) — {lido.lancamentos.length.toLocaleString('pt-BR')} lançamentos. Substitui os lançamentos de {ano}; reclassificações feitas no sistema serão refeitas a partir da planilha.</span></label>
        <label className="opt"><input type="checkbox" checked={opc.orc} onChange={(e) => setOpc({ ...opc, orc: e.target.checked })} />
          <span><b>Orçado</b> (aba ORCADO) — {lido.orcamento.length} linhas.
            {lido.orcExistente > 0 ? <b className="over"> Atenção: já existem {lido.orcExistente} linhas de {ano} no sistema, com as edições das áreas. Marcar isto APAGA essas linhas e volta ao que está na planilha.</b> : ' Primeira carga do orçamento deste ano.'}</span></label>
        <button className="btn big" onClick={importar} disabled={rodando || !(opc.lanc || opc.orc || opc.par)}>{rodando ? 'Importando…' : 'Importar agora'}</button>
      </>}
      {(log.length > 0 || prog) && <pre className="log">{[...log, prog].filter(Boolean).join('\n')}</pre>}
    </div>
    <p className="muted small">Dica: depois da primeira carga, o orçamento passa a ser editado só aqui no sistema. Nas atualizações mensais, importe apenas o <b>Realizado</b>.</p>
  </>;
}
