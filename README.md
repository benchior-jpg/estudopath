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

> ### [**Baixar EstudoPath-1.0.0-Setup.exe**](https://github.com/benchior-jpg/estudopath/releases/latest)
>
> 1. **Baixe** o `EstudoPath-1.0.0-Setup.exe` na página de [Releases](https://github.com/benchior-jpg/estudopath/releases/latest). Não precisa de permissão de administrador.
> 2. **Dê dois cliques.** Ele instala em poucos segundos, cria um atalho na área de trabalho e já abre. Clique em **Carregar Trilha Demo** e comece a estudar, sem chave nenhuma.
> 3. **Gere trilhas de qualquer assunto ou PDF na hora**, sem cadastro, sem chave e sem pagar nada: o app já vem com uma IA gratuita embutida (e, se ela estiver fora do ar, monta a trilha a partir da Wikipédia ou do texto do próprio PDF).
> 4. **(Opcional)** Para mais qualidade e para ler **PDFs escaneados**, cole uma [chave gratuita do Gemini](https://aistudio.google.com/apikey) em **Personalização ⚙️ → Chave de IA**. A chave fica salva só no seu computador.

> Prefere não instalar? Use o `EstudoPath-1.0.0-Portable.exe`. Ele roda direto, mas **demora mais para abrir** (descompacta o app inteiro a cada execução).

> [!NOTE]
> **Aviso do Windows SmartScreen:** o `.exe` é open-source e não tem certificado de assinatura pago, então o Windows pode mostrar *"O Windows protegeu o computador"*. Clique em **Mais informações → Executar assim mesmo**. O código-fonte completo está neste repositório e o hash SHA-256 do arquivo vem nas notas da Release.

Seus dados (trilhas, XP, streak, revisões) ficam em `%APPDATA%\EstudoPath\data\estudopath.db`. Se algo der errado, o log fica em `%APPDATA%\EstudoPath\estudopath.log`.

---

## ✨ Como o EstudoPath ajuda você a aprender

<table>
<tr>
<td width="50%" valign="top">

### 📄 Seu material vira aula
Digite qualquer assunto ou envie a apostila, o resumo ou o livro em PDF que você precisa estudar. Em segundos ele vira uma trilha organizada em unidades e lições curtas, do básico ao avançado.

</td>
<td width="50%" valign="top">

### 🧩 Você pratica, não só relê
Em vez de reler o conteúdo, você responde: **múltipla escolha**, **verdadeiro ou falso**, **completar lacunas**, **ordenar passos** e **conectar pares**. Lembrar ativamente é o que fixa a matéria na memória.

</td>
</tr>
<tr>
<td valign="top">

### 🧠 Revisão na hora certa
O app acompanha o que você está esquecendo e traz cada pergunta de volta no momento ideal. Você revisa menos e lembra por mais tempo, sem precisar montar cronograma.

</td>
<td valign="top">

### 🎯 Foco nos seus erros
Perguntas que você erra voltam no fim da lição até você acertar. Uma lição só termina quando tudo foi entendido, e a maestria de cada unidade mostra onde ainda falta reforçar.

</td>
</tr>
<tr>
<td valign="top">

### 🔥 Constância sem esforço
Lições de poucos minutos, sequência diária, missões do dia e um desafio rápido de 60 segundos ajudam a transformar estudo em hábito, que é o que realmente dá resultado.

</td>
<td valign="top">

### 🔒 Funciona no seu computador
Suas trilhas e seu progresso ficam salvos só no seu PC, sem cadastro. Gerar trilhas não exige cadastro, chave nem pagamento, e a trilha de demonstração funciona até sem internet.

</td>
</tr>
</table>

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
| `npm run dist:win` | Gera `dist-electron/EstudoPath-<versão>-Setup.exe` e `-Portable.exe` |

### Como o `.exe` funciona

1. `scripts/prepare-electron.mjs` roda `npm run build` e monta `electron-stage/standalone` com o servidor Next.js, os arquivos estáticos, `public/` e os binários nativos do libSQL. Antes de terminar, remove qualquer `.env*` ou banco local e verifica que nenhum segredo do `.env.local` entrou no pacote.
2. O `electron-builder` empacota `electron/main.cjs` e coloca o servidor em `resources/standalone`.
3. Ao abrir, o app escolhe uma porta livre em `127.0.0.1` e sobe o servidor com o Node embutido no Electron (`ELECTRON_RUN_AS_NODE`). Na primeira consulta, as tabelas do SQLite são criadas automaticamente (`src/lib/db/bootstrap.ts`).

Nenhuma chave de API vai dentro do `.exe`. Sem chave, o app usa a IA gratuita; quem quiser pode colar a própria chave do Gemini, salva só no banco local.

---

## 🤝 Contribuindo

Contribuições são bem-vindas! Leia o [CONTRIBUTING.md](CONTRIBUTING.md) e abra uma [issue](https://github.com/benchior-jpg/estudopath/issues) para relatar bugs ou sugerir recursos.

## 📜 Licença

[MIT](LICENSE) © 2026 Gabriel Benício Santos Almeida
