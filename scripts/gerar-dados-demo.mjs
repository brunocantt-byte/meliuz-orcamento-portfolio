// Gera demo/data.json com dados 100% FICTÍCIOS para o modo demonstração (npm run demo).
// Valores, fornecedores e itens são inventados; nenhum número real da empresa é usado.
// Uso: node scripts/gerar-dados-demo.mjs
import { writeFileSync, mkdirSync } from 'node:fs';

// Gerador pseudoaleatório com semente fixa: o resultado é sempre o mesmo
let s = 20260401;
const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const entre = (a, b) => a + rnd() * (b - a);
const arred = (v) => Math.round(v * 100) / 100;

const contas = {
  2100: 'Salários e encargos', 2110: 'Benefícios', 2140: 'Licenças de software', 2141: 'Infraestrutura em nuvem',
  2200: 'Consultorias', 2210: 'Serviços jurídicos', 2220: 'Auditoria', 2300: 'Mídia online', 2310: 'Eventos e patrocínios',
  2320: 'Produção de conteúdo', 2400: 'Viagens', 2410: 'Treinamentos', 2500: 'Depreciação de equipamentos', 2600: 'Despesas gerais',
};

// Catálogo fictício: [classificação, conta, fornecedor, item, valor mensal base]
const C = {
  soft: [['Softwares', 2140, 'Nuvem Clara Tecnologia', 'Licenças de colaboração', 9_000], ['Softwares', 2141, 'Orbital Cloud Serviços', 'Servidores e banco de dados', 85_000],
    ['Softwares', 2140, 'DataLume Analytics', 'Plataforma de BI', 14_000], ['Softwares', 2140, 'Pixelforma Apps', 'Ferramentas de design', 3_500]],
  serv: [['Serviços de terceiros', 2200, 'Rumo Consultoria', 'Consultoria de processos', 40_000], ['Serviços de terceiros', 2210, 'Lima & Prado Advogados', 'Assessoria jurídica', 55_000],
    ['Serviços de terceiros', 2220, 'Auditax Auditores', 'Auditoria anual', 30_000], ['Serviços de terceiros', 2200, 'Talento Já RH', 'Recrutamento e seleção', 22_000]],
  pub: [['Publicidade e propaganda', 2300, 'Agência Faísca', 'Mídia paga em redes sociais', 420_000], ['Publicidade e propaganda', 2310, 'Palco Eventos', 'Patrocínio de eventos', 60_000],
    ['Publicidade e propaganda', 2320, 'Estúdio Lumen', 'Produção de vídeos', 35_000]],
  pes: [['Pessoal', 2100, '(folha)', 'Folha de pagamento', 2_600_000], ['Pessoal', 2110, 'Bem Mais Benefícios', 'Plano de saúde e benefícios', 380_000], ['Pessoal', 2410, 'Academia Saber', 'Treinamentos', 18_000]],
  out: [['Outros', 2400, 'Rota Viagens Corporativas', 'Viagens', 12_000], ['Outros', 2600, 'Papel & Cia', 'Materiais e despesas gerais', 4_000]],
  dep: [['Depreciação e amortização', 2500, '(contábil)', 'Notebooks e equipamentos', 8_000]],
};

// Área: [categorias, escala do orçado, fator realizado ÷ orçado]
const AREAS = {
  'FOLKS': [['pes', 'serv', 'out'], 0.55, 1.08], 'JURIDICO/GRC': [['serv', 'soft', 'out'], 1.2, 0.78], 'DADOS/ENGENHARIA/CYBER': [['soft', 'dep', 'serv'], 1.6, 0.9],
  'MISSION CONTROL/PF/CS': [['soft', 'out'], 0.8, 1.03], 'PRODUTO': [['soft', 'serv', 'out'], 0.9, 1.16], 'PERFORMANCE/PM/CRM': [['pub', 'soft'], 1.3, 1.06],
  'DESIGN': [['soft', 'out'], 0.7, 0.82], 'RI': [['serv', 'out'], 0.6, 0.95], 'COMERCIAL': [['pub', 'out', 'serv'], 0.4, 0.86], 'DIRETORIA': [['serv', 'out'], 0.9, 0.97],
  'BITCOIN': [['soft', 'serv'], 0.5, 0], 'DIR. FINANCEIRA': [['serv', 'soft', 'out'], 1.4, 0.92], 'ESTRATEGIA': [['serv', 'out'], 0.5, 0.64], 'OPERAÇÕES': [['out', 'soft'], 0.6, 1.12],
};

const orc = [], real = [];
for (const [area, [cats, escala, fator]] of Object.entries(AREAS)) {
  for (const cat of cats) for (const [cls, conta, forn, item, base] of C[cat]) {
    if (rnd() < 0.25) continue; // nem toda área tem todos os itens
    const bloco = cls === 'Pessoal' || rnd() < 0.4 ? 'NÃO META' : 'META';
    const m = Array.from({ length: 12 }, () => arred(base * escala * entre(0.85, 1.15)));
    const semOrcado = area === 'BITCOIN';
    orc.push([area, bloco, cls, String(conta), forn, item, area, semOrcado ? m.map(() => 0) : m]);
    // Realizado só até outubro
    const r = m.map((v, i) => (i < 10 ? arred(v * (semOrcado ? entre(0.2, 0.5) : fator) * entre(0.85, 1.15)) : 0));
    real.push([area, bloco, cls, String(conta), forn, r]);
  }
}

mkdirSync('demo', { recursive: true });
writeFileSync('demo/data.json', JSON.stringify({ orc, real, contas }));
const tot = (rows, k) => rows.reduce((a, r) => a + r[k].reduce((x, y) => x + y, 0), 0);
console.log(`demo/data.json: ${orc.length} linhas de orçado (R$ ${Math.round(tot(orc, 7)).toLocaleString('pt-BR')}), ${real.length} de realizado (R$ ${Math.round(tot(real, 5)).toLocaleString('pt-BR')})`);
