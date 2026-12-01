# Contribuindo com o EstudoPath

Obrigado pelo interesse! Algumas orientações para manter o projeto simples e estável.

## Antes de começar

- Para mudanças grandes, abra uma [issue](https://github.com/benchior-jpg/estudopath/issues) primeiro e descreva a ideia.
- Leia o [CLAUDE.md](CLAUDE.md): ele descreve a arquitetura, as regras de negócio e o que **não** deve entrar no projeto.

## Ambiente

```bash
npm install
cp .env.example .env.local   # opcional
npm run dev
```

## Checklist do pull request

- [ ] `npm run type-check` passa
- [ ] `npm run lint` passa
- [ ] `npm run build` passa (para mudanças amplas)
- [ ] Mudanças pequenas e focadas, sem refatorar arquivos fora do escopo
- [ ] Nenhum segredo (`.env*`, chaves `AIza…`/`AQ.…`) ou banco (`data/*.db`) commitado
- [ ] Regras de XP, maestria, streak, missões e FSRS continuam no servidor

## Estilo

- TypeScript strict, sem código morto.
- Cores só por tokens (`bg-surface`, `text-ink`…), nunca hex fixo em componentes.
- Mensagens de commit curtas e no imperativo (ex.: `fix: corrige streak na virada do dia`).
