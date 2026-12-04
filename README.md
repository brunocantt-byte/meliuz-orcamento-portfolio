<div align="center">

<img src="docs/img/banner.png" alt="Méliuz Orçamento: orçamento por área, num lugar só" width="100%" />

<br />

# Méliuz · Orçamento por Área

**Sistema web que substituiu a planilha de orçamento da empresa.**
Cada área monta, edita e acompanha o próprio orçamento; a controladoria vê tudo em tempo real, com realizado x orçado mês a mês.

<br />

![React](https://img.shields.io/badge/React_18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_5-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_+_RLS-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Cloudflare Pages](https://img.shields.io/badge/Cloudflare_Pages-F38020?style=for-the-badge&logo=cloudflarepages&logoColor=white)
![Excel](https://img.shields.io/badge/Export_Excel-217346?style=for-the-badge&logo=microsoftexcel&logoColor=white)

![Status](https://img.shields.io/badge/status-em_produção-ff1f75?style=flat-square)
![Custo](https://img.shields.io/badge/infraestrutura-R%24_0%2Fmês-0a7a5c?style=flat-square)
![Mobile](https://img.shields.io/badge/responsivo-desktop_%2B_celular-1c1726?style=flat-square)

[Visão geral](#-visão-geral) •
[Telas](#-telas) •
[Funcionalidades](#-funcionalidades) •
[Arquitetura](#-arquitetura) •
[Segurança](#-segurança-e-permissões) •
[Rodar localmente](#-rodar-localmente) •
[Autor](#-autor)

</div>

---

> [!NOTE]
> **Projeto de portfólio.** Este repositório é uma cópia de vitrine de um sistema que desenvolvi e que está em uso na Méliuz. **Todos os números, fornecedores e pessoas que aparecem nas imagens e no modo demonstração são fictícios.** O código de produção, o banco de dados e os dados reais ficam em ambiente privado.

## 📌 Visão geral

O orçamento da empresa era controlado em uma planilha compartilhada: todas as áreas editando o mesmo arquivo, sem controle de quem mudou o quê, sem separação de acesso e com o realizado colado à mão todo mês.

Este sistema resolve isso com um site próprio:

| Antes (planilha) | Depois (sistema) |
|---|---|
| Todo mundo via e editava o orçamento de todas as áreas | **Cada área vê e edita só a própria área**, garantido pelo banco de dados |
| Não dava para saber quem alterou um valor | **Histórico** de cada alteração: quem, quando, antes e depois |
| Realizado colado manualmente, com fórmulas frágeis | **Importação da planilha** em um clique, com realizado x orçado calculado automaticamente |
| Acompanhamento só olhando célula por célula | **Dashboard** com status por área, ranking de estouros e gráfico mensal |
| Acesso por link compartilhado | **Login sem senha** por código no e-mail corporativo + aprovação de acesso |

## 🖼️ Telas

### Login sem senha
O acesso é pelo e-mail corporativo: a pessoa recebe um código (ou link) e entra. Só e-mails do domínio da empresa são aceitos.

<img src="docs/img/login.png" alt="Tela de login" width="100%" />

### Dashboard (administradores)
Visão estratégica de todas as áreas: realizado, orçado no período, desvio, saldo do ano, planejamento do ano seguinte, status de cada área e os maiores estouros e economias.

<img src="docs/img/dashboard.png" alt="Dashboard" width="100%" />

<table>
  <tr>
    <td width="50%"><b>Visão geral</b><br /><sub>Tabela consolidada por área, mês a mês, com exportação para Excel.</sub><br /><br /><img src="docs/img/visao-geral.png" alt="Visão geral" /></td>
    <td width="50%"><b>Orçado x realizado</b><br /><sub>Comparação por fornecedor, com gráfico mensal e justificativas de desvio.</sub><br /><br /><img src="docs/img/orcado-realizado.png" alt="Orçado x realizado" /></td>
  </tr>
  <tr>
    <td width="50%"><b>Orçamento editável</b><br /><sub>Edição direto na tabela, como numa planilha. Cada célula salva sozinha.</sub><br /><br /><img src="docs/img/orcamento.png" alt="Orçamento" /></td>
    <td width="50%"><b>Lançamentos</b><br /><sub>Cada despesa do razão contábil que compõe o realizado, com filtros e busca.</sub><br /><br /><img src="docs/img/lancamentos.png" alt="Lançamentos" /></td>
  </tr>
  <tr>
    <td width="50%"><b>Usuários e pedidos de acesso</b><br /><sub>Aprovação de quem pediu acesso, troca de área e criação de administradores.</sub><br /><br /><img src="docs/img/usuarios.png" alt="Usuários" /></td>
    <td width="50%"><b>Pedir acesso</b><br /><sub>No primeiro login, a pessoa escolhe a área e um administrador aprova.</sub><br /><br /><img src="docs/img/pedir-acesso.png" alt="Pedir acesso" /></td>
  </tr>
</table>

### No celular

<p align="center">
  <img src="docs/img/mobile-login.png" alt="Login no celular" width="30%" />
  &nbsp;&nbsp;&nbsp;
  <img src="docs/img/mobile-dashboard.png" alt="Dashboard no celular" width="30%" />
</p>

## ✨ Funcionalidades

<table>
<tr><td valign="top" width="50%">

**Para as áreas**
- ✏️ **Orçamento editável** na própria tabela: criar, duplicar e apagar linhas
- 📈 **Reajuste em %** de todas as linhas de uma vez
- 📋 **Copiar do ano anterior** para começar o planejamento
- 📊 **Orçado x realizado** por bloco, classificação e fornecedor
- 💬 **Justificativas** de desvio por mês
- 🧾 **Lançamentos** do razão que formam o realizado
- 🕓 **Histórico** de tudo que foi alterado
- 📥 **Exportar para Excel** nas telas de dados

</td><td valign="top" width="50%">

**Para a controladoria (admin)**
- 🧭 **Dashboard** com status por área (dentro, atenção, acima, sem orçado)
- 🗂️ **Visão geral** consolidada de todas as áreas
- 📤 **Importar a planilha** (orçado, realizado e parâmetros) em um clique
- 🔁 **Reclassificar lançamentos** de área, bloco e classificação
- 👥 **Aprovar pedidos de acesso** e definir a área de cada pessoa
- 🔒 **Abrir e fechar anos**: ano fechado trava a edição das áreas
- 🛡️ **Vários administradores** com o mesmo nível de acesso

</td></tr>
</table>

## 🏗️ Arquitetura

Site estático (sem servidor próprio) conversando direto com o Supabase. **Toda regra de acesso mora no banco**, não no navegador: mesmo que alguém manipule o site, o PostgreSQL só devolve o que aquela pessoa pode ver.

```mermaid
flowchart LR
    U["👤 Pessoa<br/>(navegador / celular)"] -->|HTTPS| CF["☁️ Cloudflare Pages<br/>site React estático"]
    U -->|"login por código<br/>no e-mail"| AUTH["🔐 Supabase Auth"]
    AUTH -->|"e-mail via SMTP"| MAIL["✉️ E-mail corporativo"]
    CF -->|"API REST + token JWT"| API["⚡ Supabase API"]
    API --> DB[("🐘 PostgreSQL<br/>Row Level Security")]
    ADM["🧑‍💼 Admin"] -->|"importa .xlsx<br/>(lido no navegador)"| CF
```

### Fluxo de acesso

```mermaid
sequenceDiagram
    autonumber
    actor P as Pessoa
    participant S as Site
    participant A as Supabase Auth
    participant B as Banco (RLS)
    actor Ad as Admin

    P->>S: Informa o e-mail @empresa
    S->>A: Pede código de acesso
    A-->>P: Envia código / link por e-mail
    P->>S: Digita o código
    S->>A: Valida o código
    A->>B: Cria o perfil como "pendente"
    P->>S: Escolhe a área e pede acesso
    S->>B: pedir_acesso(área, motivo)
    Ad->>S: Aprova o pedido (pode trocar a área)
    S->>B: decidir_solicitacao()
    B-->>P: A partir daqui, só enxerga a própria área
```

### Modelo de dados

```mermaid
erDiagram
    AREAS ||--o{ PERFIS : "pertence"
    AREAS ||--o{ ORCAMENTO : "tem"
    AREAS ||--o{ LANCAMENTOS : "recebe"
    AREAS ||--o{ COMENTARIOS : "justifica"
    AREAS ||--o{ SOLICITACOES : "é pedida em"
    PERFIS ||--o{ SOLICITACOES : "faz"
    ANOS ||--o{ ORCAMENTO : "organiza"
    ORCAMENTO ||--o{ HISTORICO : "auditado em"
    LANCAMENTOS }o--|| CENTROS_CUSTO : "mapeado por"

    PERFIS {
        uuid user_id PK
        text email
        text papel "admin, area ou pendente"
        text area_id FK
    }
    ORCAMENTO {
        bigint id PK
        int ano
        text area_id FK
        text classificacao
        text fornecedor
        numeric m1_a_m12
    }
    LANCAMENTOS {
        bigint id PK
        int ano
        int mes
        numeric valor
        text area_id FK
        text tipo "DRE ou outros"
    }
```

**No banco:** 11 tabelas, 1 view de agregação (`realizado_mensal`), 11 funções, 21 políticas de segurança (RLS) e 4 gatilhos (auditoria, data de alteração e validação de domínio).

## 🛡️ Segurança e permissões

| Papel | Vê | Edita |
|---|---|---|
| **Admin** | Todas as áreas, Dashboard, Visão geral, Usuários, Configurações | Tudo, inclusive anos fechados |
| **Área** | Só a própria área | Orçamento da própria área, enquanto o ano estiver aberto |
| **Pendente** | Só a tela de pedir acesso | Nada |

Como isso é garantido:
- **Row Level Security (RLS)** em todas as tabelas: as consultas são filtradas pelo PostgreSQL usando o usuário do token.
- **Funções `security definer`** para ações sensíveis (pedir e aprovar acesso, importar planilha), com verificação de papel dentro do banco.
- **Domínio de e-mail restrito**: um gatilho bloqueia cadastros fora do domínio da empresa.
- **Sem senhas**: login por código de uso único (OTP), enviado por SMTP próprio.
- **Auditoria automática**: gatilhos gravam antes e depois de cada alteração no orçamento e nos lançamentos.
- A única chave no front-end é a *anon key* pública do Supabase, que sozinha não dá acesso a nenhum dado.

## 🧠 Desafios técnicos

<details>
<summary><b>Números diferentes entre o site e o banco</b></summary>
<br />

O realizado aparecia inflado em algumas áreas e menor em outras, mesmo com o banco correto. A causa: a leitura era paginada de 1.000 em 1.000 linhas **sem ordem fixa**. Em consultas agregadas, o PostgreSQL pode devolver as linhas em ordens diferentes a cada página, repetindo umas e pulando outras. A correção foi exigir uma ordenação única e estável em toda leitura paginada (`buscarTudo(consulta, ordem)`), usando as colunas da chave da view.
</details>

<details>
<summary><b>Isolamento real entre áreas</b></summary>
<br />

Esconder botões no front-end não protege dados. Por isso todas as regras foram escritas como políticas RLS e testadas simulando usuários de cada papel diretamente no banco: um usuário de área recebe zero linhas de outras áreas, e tentativas de editar, apagar ou se promover a admin não afetam nenhum registro.
</details>

<details>
<summary><b>Importar a planilha sem servidor</b></summary>
<br />

O arquivo `.xlsx` é lido no próprio navegador com SheetJS (`src/importador.js`). As abas de orçado, realizado e parâmetros são convertidas e enviadas em lote para funções do banco, que validam o papel de quem importa e gravam tudo em uma transação.
</details>

<details>
<summary><b>Gráficos sem biblioteca</b></summary>
<br />

O gráfico mensal e as barras de ranking são SVG desenhado à mão em React, sem biblioteca de gráficos: o pacote fica menor, e o visual segue a identidade da marca. As cores foram validadas para contraste e daltonismo.
</details>

## 🧰 Tecnologias

| Camada | Ferramenta | Uso |
|---|---|---|
| Front-end | **React 18** + **Vite 5** | Interface (SPA com rotas por hash) |
| Estilo | **CSS puro** + fontes Inter e Nunito | Identidade visual da Méliuz, responsivo |
| Back-end | **Supabase** | API, autenticação por OTP e banco gerenciado |
| Banco | **PostgreSQL** | RLS, views, funções `plpgsql` e gatilhos de auditoria |
| Planilhas | **SheetJS (xlsx)** | Importar a planilha e exportar as tabelas para Excel |
| Hospedagem | **Cloudflare Pages** + **Wrangler** | Deploy do site estático |
| E-mail | **SMTP** | Envio dos códigos de login |
| Testes | **Node.js** (`node:assert`) | Teste do importador de planilhas |

## 📁 Estrutura do projeto

```text
.
├── src/
│   ├── App.jsx              # Login, pedido de acesso, menu e rotas
│   ├── lib.js               # Cliente Supabase, formatação, paginação segura, exportar Excel
│   ├── importador.js        # Leitura da planilha .xlsx (orçado, realizado, parâmetros)
│   ├── icons.jsx            # Ícones SVG do menu
│   ├── mock.js              # Supabase simulado em memória (modo demonstração)
│   ├── styles.css           # Estilos e identidade visual
│   └── pages/
│       ├── Dashboard.jsx    # Visão estratégica com cards, status e gráfico
│       ├── Painel.jsx       # Visão geral consolidada
│       ├── Orcamento.jsx    # Tabela editável do orçamento
│       ├── Acompanhamento.jsx  # Orçado x realizado + justificativas
│       ├── Lancamentos.jsx  # Razão contábil e reclassificação
│       ├── Historico.jsx    # Auditoria de alterações
│       ├── Usuarios.jsx     # Acessos e pedidos
│       ├── Configuracoes.jsx
│       └── Importar.jsx
├── supabase/
│   ├── schema.sql           # Tabelas, RLS, funções, gatilhos e view
│   └── 002_pedidos_acesso.sql
├── scripts/
│   └── gerar-dados-demo.mjs # Gera os dados fictícios da demonstração
├── test/
│   └── importador.test.mjs
└── docs/                    # Imagens deste README
```

## 🚀 Rodar localmente

O projeto tem um **modo demonstração** que simula o banco em memória, com dados fictícios. Não precisa de conta em nenhum serviço:

```bash
git clone https://github.com/brunocantt-byte/meliuz-orcamento-portfolio.git
cd meliuz-orcamento-portfolio
npm install
npm run demo
```

Abra o endereço que aparecer no terminal. Para ver o sistema pelos olhos de outros papéis:

| Endereço | Vê como |
|---|---|
| `http://localhost:5173/` | Administrador |
| `http://localhost:5173/?papel=area` | Usuário de uma área |
| `http://localhost:5173/?papel=pendente` | Pessoa aguardando aprovação |
| `http://localhost:5173/?papel=login` | Tela de login |

Outros comandos:

```bash
npm test                # testa o importador de planilhas
npm run gerar-demo      # recria os dados fictícios
npm run build           # gera o site para produção em dist/
```

<details>
<summary><b>Rodar com um Supabase real</b></summary>
<br />

1. Crie um projeto no [Supabase](https://supabase.com) e rode `supabase/schema.sql` no **SQL Editor**. Antes, ajuste no topo do arquivo o domínio de e-mail permitido e o e-mail do primeiro administrador.
2. Em **Authentication → Emails**, configure um SMTP próprio para os códigos de login chegarem a qualquer pessoa do domínio.
3. Copie `.env.example` para `.env` e preencha com a URL e a *anon key* do projeto.
4. `npm run dev` para desenvolver, `npm run build` para publicar a pasta `dist/` em qualquer hospedagem estática.
</details>

## 👤 Autor

Desenvolvido por **Bruno** ([@brunocantt-byte](https://github.com/brunocantt-byte)), da concepção à produção: levantamento com as áreas, modelagem do banco, regras de segurança, interface e publicação.

<sub>© Todos os direitos reservados. Repositório publicado apenas para fins de portfólio; o código não é licenciado para uso, cópia ou distribuição. Méliuz e a marca méliuz pertencem aos seus respectivos donos.</sub>
