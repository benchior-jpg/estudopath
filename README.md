<div align="center">

<img src="docs/assets/banner.svg" alt="EstudoPath: transforme qualquer assunto ou PDF em trilhas interativas estilo Duolingo" width="100%">

<br>

[![Download Windows .exe](https://img.shields.io/badge/Download-Windows%20.exe-58cc02?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/benchior-jpg/estudopath/releases/latest)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Electron](https://img.shields.io/badge/Electron-desktop-47848F?style=for-the-badge&logo=electron&logoColor=white)](https://www.electronjs.org)
[![Drizzle + SQLite](https://img.shields.io/badge/Drizzle-SQLite%20%2F%20libSQL-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team)
[![FSRS](https://img.shields.io/badge/FSRS-repeti%C3%A7%C3%A3o%20espa%C3%A7ada-8B5CF6?style=for-the-badge)](https://github.com/open-spaced-repetition/ts-fsrs)
[![Licença MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-F59E0B?style=for-the-badge)](LICENSE)

**Digite um assunto ou envie um PDF e o EstudoPath monta uma trilha gamificada, com unidades, lições,
5 tipos de exercício e revisão espaçada automática.**

</div>

---

## ⬇️ Baixar e testar agora (Windows)

> ### [**Baixar EstudoPath-1.0.0-Portable.exe**](https://github.com/benchior-jpg/estudopath/releases/latest)
>
> 1. **Baixe** o `EstudoPath-1.0.0-Portable.exe` na página de [Releases](https://github.com/benchior-jpg/estudopath/releases/latest). Não precisa instalar nem ter permissão de administrador.
> 2. **Dê dois cliques.** Na primeira abertura, o app leva alguns segundos para se preparar. Clique em **Carregar Trilha Demo** e já pode estudar, sem chave nenhuma.
> 3. **Gere trilhas de qualquer assunto ou PDF na hora**, sem cadastro, sem chave e sem pagar nada: o app já vem com uma IA gratuita embutida (e, se ela estiver fora do ar, monta a trilha a partir da Wikipédia ou do texto do próprio PDF).
> 4. **(Opcional)** Para mais qualidade e para ler **PDFs escaneados**, cole uma [chave gratuita do Gemini](https://aistudio.google.com/apikey) em **Personalização ⚙️ → Chave de IA**. A chave fica salva só no seu computador.

> [!NOTE]
> **Aviso do Windows SmartScreen:** o `.exe` é open-source e não tem certificado de assinatura pago, então o Windows pode mostrar *"O Windows protegeu o computador"*. Clique em **Mais informações → Executar assim mesmo**. O código-fonte completo está neste repositório e o hash SHA-256 do arquivo vem nas notas da Release.

Seus dados (trilhas, XP, streak, revisões) ficam em `%APPDATA%\EstudoPath\data\estudopath.db`. Se algo der errado, o log fica em `%APPDATA%\EstudoPath\estudopath.log`.

---

## ✨ Recursos principais

<table>
<tr>
<td width="50%" valign="top">

### 📄 Tema livre ou PDF
Digite um assunto ou envie um PDF de até 10 MB. Escolha as páginas e o app reaproveita PDFs que já viu (cache por **SHA-256**). PDFs escaneados também funcionam, pelo modo multimodal do Gemini.

</td>
<td width="50%" valign="top">

### 🧩 5 tipos de exercício
**Múltipla escolha**, **Verdadeiro/Falso**, **Lacuna (cloze)**, **Ordenar passos** e **Conectar pares**, com atalhos de teclado (`1`–`4`, `Enter`, `Esc`).

</td>
</tr>
<tr>
<td valign="top">

### 🔥 Gamificação
**Streak** diário, **combo**, **corações** com **Modo Resgate**, **Desafio Relâmpago** de 60 s, **Missões Diárias** em três níveis e **Maestria** por unidade (🥉 Bronze · 🥈 Prata · 🥇 Ouro).

</td>
<td valign="top">

### 🧠 Repetição espaçada real
Agendamento com **FSRS** (`ts-fsrs`). A nota de cada revisão sai do tempo de resposta (Again / Hard / Good / Easy), sem você precisar se autoavaliar.

</td>
</tr>
<tr>
<td valign="top">

### 🎵 Áudio em Dó Maior
12 efeitos sonoros e 4 trilhas de fundo. Os acertos em sequência sobem pela escala pentatônica, as faixas mudam com *crossfade* entre telas e a música abaixa sozinha nas comemorações.

</td>
<td valign="top">

### 🎨 Personalização
Modo **claro / escuro** (ardósia), **4 cores de destaque**, fonte ampliada e **animações reduzidas**. Também respeita a configuração `prefers-reduced-motion` do sistema.

</td>
</tr>
</table>

---

## 🏗️ Arquitetura

```mermaid
flowchart LR
    A["✍️ Tema livre"] --> C
    B["📄 PDF"] --> P["unpdf<br/>+ cache SHA-256"]
    P --> C["🤖 Gemini<br/>JSON Schema (Zod v4)"]
    C --> D[("🗄️ SQLite / libSQL<br/>Drizzle ORM")]
    D --> E["🎮 Player de lições"]
    E --> F["🧠 FSRS<br/>revisão espaçada"]
    E --> G["🎵 AudioEngine<br/>Web Audio"]
    F --> D

    subgraph Desktop["🖥️ Windows .exe (Electron)"]
      direction TB
      H["main.cjs"] -->|porta livre 127.0.0.1| I["Next.js standalone"]
    end
    I -.-> D
```

Todas as regras de negócio (XP, maestria, streak, missões, FSRS) rodam **no servidor**. O cliente envia só as tentativas (`questionId`, `isCorrect`, `responseTimeMs`).

---

## 🧰 Stack tecnológica

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack) · React 19 |
| Linguagem | TypeScript strict |
| UI | Tailwind CSS 4 · shadcn/ui (Base UI) · lucide-react · next-themes |
| Estado | Zustand |
| Banco | Drizzle ORM · `@libsql/client` (SQLite local ou Turso) |
| IA | `@google/genai` (Google AI Studio ou Vertex AI) · Zod v4 → JSON Schema |
| PDF | `unpdf` |
| Repetição espaçada | `ts-fsrs` |
| Desktop | Electron · electron-builder (portable `.exe`) |

---

## 👩‍💻 Guia rápido para desenvolvedores

Requisitos: **Node.js 24+** e npm.

```bash
git clone https://github.com/benchior-jpg/estudopath.git
cd estudopath
npm install
cp .env.example .env.local   # opcional: cole sua GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

O banco SQLite (`data/app.db`) é criado sozinho na primeira execução. Sem chave de IA, a **Trilha Demo** funciona normalmente.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção (`output: "standalone"`) |
| `npm run type-check` | `next typegen` + `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run validate:demo` | Valida a Trilha Demo e o JSON Schema enviado ao Gemini |
| `npm run test:ai` | Testa os modelos Gemini configurados |
| `npm run dist:win` | Gera `dist-electron/EstudoPath-<versão>-Portable.exe` |

### Como o `.exe` funciona

1. `scripts/prepare-electron.mjs` roda `npm run build` e monta `electron-stage/standalone` com o servidor Next.js, os arquivos estáticos, `public/` e os binários nativos do libSQL. Antes de terminar, remove qualquer `.env*` ou banco local e verifica que nenhum segredo do `.env.local` entrou no pacote.
2. O `electron-builder` empacota `electron/main.cjs` e coloca o servidor em `resources/standalone`.
3. Ao abrir, o app escolhe uma porta livre em `127.0.0.1` e sobe o servidor com o Node embutido no Electron (`ELECTRON_RUN_AS_NODE`). Na primeira consulta, as tabelas do SQLite são criadas automaticamente (`src/lib/db/bootstrap.ts`).

Nenhuma chave de API vai dentro do `.exe`: cada pessoa usa a própria chave, salva só no banco local dela.

---

## 🤝 Contribuindo

Contribuições são bem-vindas! Leia o [CONTRIBUTING.md](CONTRIBUTING.md) e abra uma [issue](https://github.com/benchior-jpg/estudopath/issues) para relatar bugs ou sugerir recursos.

## 📜 Licença

[MIT](LICENSE) © 2026 Gabriel Benício Santos Almeida
