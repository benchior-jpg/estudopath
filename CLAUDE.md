# CLAUDE.md — EstudoPath (App Estilo Duolingo para Qualquer Tema ou PDF)

## 1. Objetivo do Produto
Aplicativo web estilo Duolingo que transforma qualquer assunto digitado ou PDF enviado em uma trilha gamificada (unidades → lições → 5 tipos de questão), com revisão espaçada automática (FSRS), missões diárias, Desafio Relâmpago de 60 s, áudio em Dó Maior e persistência em SQLite/libSQL. Pronto para web e para empacotamento PWA + Capacitor.

## 2. Princípios de Engenharia (Karpathy / Economia de Tokens)
- **Simplicidade primeiro:** o mínimo de código limpo, tipado (TypeScript strict) e sem código morto.
- **Escopo travado:** execute apenas o que foi pedido e pare para validação.
- **Mudanças cirúrgicas:** não refatore arquivos que não pertencem à tarefa atual.
- **Verificação real:** após alterar código, rode `npm run type-check` e `npm run lint` (e `npm run build` em mudanças amplas).

## 3. Stack Obrigatória
- **Core:** Next.js 16 (App Router, Turbopack), React 19, TypeScript strict, Tailwind CSS 4, shadcn/ui (Base UI), `lucide-react`.
- **Tema:** `next-themes` (`attribute="class"`, padrão `system`) + tokens CSS em `src/app/globals.css`.
- **Estado da sessão:** Zustand (`src/stores/lesson-store.ts`, sem persistência).
- **Banco:** Drizzle ORM + `@libsql/client`. SQLite local `file:./data/app.db` (pasta criada sozinha) ou Turso remoto quando `DATABASE_AUTH_TOKEN` estiver preenchido.
- **Validação:** Zod v4 (`z.toJSONSchema()` para structured output).
- **PDF:** `unpdf` só em Route Handlers com `export const runtime = "nodejs"`.
- **IA:** `@google/genai`. Chave `AIza…` (AI Studio) ou `AQ.…` (Vertex AI, detectada automaticamente; `GEMINI_VERTEXAI=true|false` força). Modelo em `GEMINI_MODEL` (padrão `gemini-3.8-flash`) + `GEMINI_FALLBACK_MODELS` (lista por vírgula). Toda chamada passa por `generateWithRetry` em `src/lib/ai/provider.ts`.
- **Sem chave (padrão):** `src/lib/ai/generator.ts` encadeia Gemini (se houver chave) → IA gratuita sem chave (`free-provider.ts`, Pollinations, 1 resposta/45 s por IP e saída cortada em ~6 mil caracteres, por isso pede só um resumo "termo | frase") → `local-generator.ts`, que monta as 5 questões a partir de texto real (fatos da IA, Wikipédia PT para temas ou o texto do PDF). PDF escaneado exige chave do Gemini.
- **Repetição espaçada:** `ts-fsrs` (Node ≥ 24 usa a v6; abaixo disso, `ts-fsrs@^5`).
- **Efeitos:** `canvas-confetti` (respeita animações reduzidas).

## 4. Arquitetura e Pastas
```
src/app/
  page.tsx                     Dashboard: Minhas Trilhas, Criador (Tema/PDF), Missões Diárias
  trilha/[id]/page.tsx         Mapa serpenteado + maestria + Acesso Livre + Exportar
  trilha/[id]/sprint/page.tsx  Desafio Relâmpago 60 s (?unidade=ID)
  licao/[id]/page.tsx          Player de lição
  revisao/page.tsx             Revisão do Dia (FSRS) com os mesmos renderizadores
  privacidade/ termos/ offline/  Páginas exigidas pelas lojas
  manifest.ts                  PWA (ícones em public/icons/)
  api/
    ai/status                  GET  { configured, primaryModel, keyType } (nunca a chave)
    courses                    GET  lista
    courses/[id]               GET  mapa | DELETE (cascata)
    courses/[id]/export        GET  ?format=json|md
    courses/generate           POST demo | tema (JSON) | PDF (FormData)
    courses/import             POST .json exportado
    pdf/inspect                POST FormData → páginas, escaneado?, fromCache
    lessons/[id]/complete      POST { attempts } → XP/precisão/combo/maestria/streak/missões/FSRS
    reviews/due                GET  ?courseId= → { count, estimatedMinutes, items }
    reviews/submit             POST { attempts } → FSRS + XP + missões + nextReviewDays
    sprint/complete            POST { unitId, attempts } → pontuação, recorde, XP
    quests                     GET  missões do dia
    settings                   GET | PATCH preferências
src/components/
  ui/            shadcn + duo-button (3D tátil: border-b-4 active:border-b-0 active:translate-y-1)
  layout/        navbar, nav-links, theme-switcher, settings-dialog (Personalização), audio-prefs (Mudo)
  dashboard/     daily-quests
  upload/        course-creator (abas Tema/PDF), course-import
  path/          course-path, lesson-node, course-card, course-menu, unit-colors
  lesson/        lesson-player (atalhos, resgate), feedback-bar, lesson-header, lesson-complete, review-session
  lesson/renderers/  MultipleChoice, TrueFalse, Cloze, OrderSteps, MatchPairs (+ option-card)
  sprint/        sprint-game
  audio/         bgm-controller (montado no layout)
  legal/         legal-page, offline-retry
  theme-provider.tsx
src/lib/
  api.ts                 jsonError / serverError / parseJson / parseId
  ai/                    provider (retry, fallback, timeout, status), generator, schemas, demo-course
  audio/                 engine (Web Audio, cache, fallback sintetizado), sound-effects
  db/                    schema, index, queries, courses, reviews, sprint, export
  gamification/quests.ts missões diárias + updateDailyQuestsProgress
  pdf/                   extractor (validação, escaneado, chunking), cache (SHA-256)
  security/              rate-limit (janela deslizante por IP), sanitize
  srs/fsrs.ts            agendador, computeAutoRating, scheduleQuestionReview (upsert)
  xp.ts                  regras de XP e sessionStats
src/stores/lesson-store.ts  fila, fila de erros, corações, combo, resgate, attempts
public/audio/{bgm,sfx}/     16 faixas (ver public/audio/README.md)
scripts/                    validate-demo.ts, test-ai.ts, generate_audio_assets.py
capacitor.config.ts         appId com.estudopath.app, server.url = NEXT_PUBLIC_APP_URL
electron/                   main.cjs (porta livre + server.js standalone, banco em %APPDATA%), preload.cjs, package.json do app
electron-builder.yml        .exe portátil (servidor em resources/standalone; node_modules via scripts/electron-after-pack.cjs)
```

## 5. Banco de Dados
- Schema criado sozinho em runtime por `src/lib/db/bootstrap.ts` (espelhe ali toda coluna nova de `schema.ts`).
- Tabelas: `user_stats` (XP, corações, streak, meta diária, `todayXp`/`todayDateKey`, preferências de tema/fonte/áudio/animações, `bestSprintScore`), `courses`, `units` (`masteryLevel` 0–3, `bestAccuracy` %), `lessons`, `questions`, `review_cards`, `pdf_cache` (`sha256` único), `daily_quests` (`dateKey`, `tier`).
- Índices: `units.courseId`, `lessons.unitId`, `questions.lessonId`, `reviewCards.dueAt`, `dailyQuests.dateKey` (+ único `dateKey,tier`).
- Cascata: `courses → units → lessons → questions → review_cards` (`PRAGMA foreign_keys = ON`).
- **Atenção ao `db:push`:** no SQLite o drizzle-kit gera `delete from <tabela>` ao adicionar coluna `NOT NULL` com padrão falso (`0`/`false`). Faça backup de `data/app.db`, leia o aviso e **nunca use `--force`** em banco com dados.

## 6. Regras de Negócio (sempre no servidor)
- O cliente envia só `attempts` (`questionId`, `isCorrect`, `responseTimeMs`); **nunca XP**.
- Lição: só conclui se todas as questões tiverem acerto. XP = base + combo (+2 a cada 3 seguidos, máx. +10) + 5 se perfeita (sem erros).
- Maestria da unidade: 1 = todas concluídas; 2 = média ≥ 80%; 3 = média ≥ 95%.
- Streak: no máximo +1 por dia calendário (data local `sv-SE`); volta a 1 se passou mais de 1 dia.
- Missões (3/dia, sorteadas pela data): Leve +15 (30 XP hoje ou 1 lição), Foco +30 (80%+ numa lição ou 8 revisões), Mestre +50 (combo 5 ou lição sem perder corações). Creditadas só pelo backend.
- FSRS: `request_retention 0.90`; errado → Again; certo < 4,5 s → Easy; 4,5–11 s → Good; > 11 s → Hard.
- Resgate de corações: com 0 corações, 2 acertos seguidos em perguntas rápidas devolvem 1 coração e a lição continua de onde parou (não contam como tentativas).
- Sprint: 60 s, tipos MC/VF/Lacuna, 2 XP por acerto (máx. 40), recorde em `bestSprintScore`; unidade precisa de 1 lição concluída.

## 7. Segurança
- Rate limit por IP: `generate` 6/10 min, `pdf/inspect` 15/10 min, demais POST/PATCH/DELETE 60/min → 429 + `Retry-After`.
- PDF: limite rígido de 10 MB (413) e magic bytes `%PDF-` (400); cache por SHA-256 antes do `unpdf`; escaneado (`< 40` caracteres/página) usa o modo multimodal do Gemini.
- `sanitize.ts`: nomes de arquivo sem `..`, `/`, `\` ou caracteres de controle; `topic` ≤ 200, objetivo ≤ 300.
- Todo POST/PATCH validado com Zod; erros em JSON `{ error }` sem stack trace.
- Headers em `next.config.ts`: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.

## 8. Design System e Personalização
- Tokens (`bg-surface`, `text-ink`, `border-line`, `bg-brand`, `text-info`, `bg-danger-soft`, `text-streak`, `bg-gold`, `text-grape-ink`…) definidos em `:root`/`.dark`. Não use hex fixo em componentes.
- Escuro em ardósia: fundo `#0f172a`, superfícies `#1e293b`, bordas `#334155` (nunca `#000`).
- `<html data-accent="emerald|sky|violet|amber" data-font-scale="normal|large" data-reduced-motion>` vem de `user_stats`; `prefers-reduced-motion` também é respeitado.
- Safe-area: utilitários `safe-top` / `safe-bottom`.

## 9. Áudio (Dó Maior / Pentatônica C-D-E-G-A)
- BGM: `bgm-home` (96 BPM), `bgm-study` (86), `bgm-sprint` (124), `bgm-review` (82). Crossfade de 800 ms por rota (`/`, `/licao`, `/trilha/[id]/sprint`, `/revisao`), sem reiniciar a mesma faixa.
- SFX: `ui-tap`, `ui-select` (pitch 0,98–1,02), `pair-match`, `correct-base`, `combo-step` (sobe na pentatônica), `combo-milestone` (múltiplos de 5), `wrong-soft`, `heart-lost`, `heart-recovered`, `quest-complete`, `lesson-complete`, `sprint-tick` (últimos 10 s).
- Ducking da BGM para 30% por 1,6 s em `lesson-complete`, `quest-complete` e `heart-recovered`; pausa com `visibilitychange`; `AudioContext` só após o primeiro gesto; arquivo ausente → síntese automática.
- Volumes e liga/desliga vêm de `user_stats` via `audio.setPrefs()`. Componentes usam só `src/lib/audio/sound-effects.ts`.

## 10. Regras Estritas (DO NOT)
- NÃO instalar `pdf-parse`, `better-sqlite3`, `clerk`, `stripe`, `prisma` ou `langchain`.
- NÃO usar `.positive()` ou `.negative()` em schemas Zod enviados ao Gemini (`exclusiveMinimum` → HTTP 400). Use `.int().min(0)` ou `.min(1)`.
- NÃO criar login/cadastro pago, feed social ou ranking global.
- NÃO inventar questões falsas quando um PDF falhar ou a chave faltar: erro explícito ou botão "Carregar Trilha Demo".
- NÃO quebrar a inicialização do servidor sem `GEMINI_API_KEY`; a Trilha Demo precisa funcionar.
- NÃO colocar acesso a banco em Client Components.
- NÃO expor stack traces, segredos ou variáveis de ambiente em respostas HTTP ou logs do cliente.
- Todo Route Handler que usa Drizzle/libSQL, sistema de arquivos ou `unpdf` declara `export const runtime = "nodejs"`.

## 11. Comandos Padrão
- `npm run dev` — servidor de desenvolvimento
- `npm run db:push` — aplica o schema (leia a seção 5 antes)
- `npm run type-check` — `next typegen && tsc --noEmit`
- `npm run lint` — ESLint
- `npm run build` — build de produção
- `npm run validate:demo` — valida a Trilha Demo e o JSON Schema enviado ao Gemini
- `npm run test:ai` — ping nos modelos (latência) + 1 geração real validada, gravada e apagada
- `npm run dist:win` — build + `electron-stage/` + `dist-electron/EstudoPath-<versão>-Setup.exe` (instalador, abre rápido) e `-Portable.exe` (sem chave embutida; o usuário cola a dele em Personalização → Chave de IA, salva em `user_stats.custom_gemini_api_key`)
