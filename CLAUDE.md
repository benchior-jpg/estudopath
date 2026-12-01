# CLAUDE.md — EstudoPath (App Estilo Duolingo para Qualquer Tema ou PDF)

## 1. Objetivo do Produto
Aplicativo web estilo Duolingo que transforma qualquer assunto digitado ou arquivo PDF enviado em uma trilha gamificada de unidades e lições interativas, com revisão espaçada automática (FSRS) e persistência local em SQLite.

## 2. Princípios de Engenharia (Karpathy / Economia de Tokens)
- **Simplicidade primeiro:** escreva o mínimo de código limpo que resolve a tarefa atual. Não antecipe funcionalidades de fases futuras.
- **Escopo travado:** execute apenas o que foi pedido no prompt atual e pare para validação.
- **Mudanças cirúrgicas:** não refatore arquivos que não pertencem à tarefa atual.
- **Verificação real:** após alterações de código, rode `npm run type-check` (ou `npx tsc --noEmit`) e `npm run lint` antes de concluir.

## 3. Stack Obrigatória
- **Core:** Next.js (App Router), React, TypeScript strict, Tailwind CSS, shadcn/ui, `lucide-react`
- **Estado da Sessão:** Zustand (`src/stores/`)
- **Banco de Dados:** Drizzle ORM + `@libsql/client` (SQLite local em `file:./data/app.db`)
- **Validação:** Zod v4 (`z.toJSONSchema()` para structured output)
- **PDF:** `unpdf` (sempre em Route Handlers com `export const runtime = "nodejs"`)
- **IA:** `@google/genai` (modelo padrão `gemini-2.5-flash` via `process.env.GEMINI_API_KEY`)
- **Repetição Espaçada:** `ts-fsrs` (se `node -v` for menor que 24, instalar `ts-fsrs@^5`)

## 4. Estrutura de Pastas
- `src/app/` — Rotas Next.js (`/` dashboard e criador, `/trilha/[id]` mapa de unidades, `/licao/[id]` player interativo, `/revisao` fila FSRS, `/api/*` endpoints)
- `src/components/ui/` — Componentes base shadcn/ui + botão tátil 3D estilo Duolingo
- `src/components/path/` — Mapa serpenteado de unidades e nós de lição
- `src/components/lesson/` — Player de lição, barra de progresso, corações e renderizadores dos 5 tipos de questão
- `src/components/upload/` — Criador de trilha por tema ou upload de PDF (com preview de páginas)
- `src/lib/db/` — `schema.ts`, `index.ts`, `seed.ts`
- `src/lib/ai/` — `schemas.ts` (Zod), `generator.ts`, `provider.ts`, `demo-course.ts`
- `src/lib/pdf/` — `extractor.ts` (wrapper `unpdf` + detecção de PDF escaneado + chunking)
- `src/lib/srs/` — `fsrs.ts` (agendador + auto-avaliação por tempo de resposta)
- `src/stores/` — `lesson-store.ts`

## 5. Regras Estritas (DO NOT)
- NÃO instalar `pdf-parse`, `better-sqlite3`, `clerk`, `stripe`, `prisma` ou `langchain`.
- NÃO usar `.positive()` ou `.negative()` em schemas Zod enviados ao Gemini `responseJsonSchema` (causa erro 400 por `exclusiveMinimum`). Use `.int().min(0)` ou `.min(1)`.
- NÃO criar sistema de login, cadastro, pagamentos, feed social ou ranking global.
- NÃO inventar questões falsas silenciosamente quando um PDF falhar ou a API key estiver ausente: retorne erro explícito ou ofereça o botão explícito "Carregar Trilha Demo".
- NÃO deixar o servidor Next.js quebrar se `GEMINI_API_KEY` estiver vazia; a aplicação deve subir normalmente e permitir testar o modo demo.
- NÃO colocar lógica de banco dentro de Client Components.

## 6. Comandos Padrão
- `npm run dev` — servidor de desenvolvimento
- `npm run db:push` — aplica o schema Drizzle no SQLite local
- `npm run type-check` — `tsc --noEmit`
- `npm run build` — valida build de produção
