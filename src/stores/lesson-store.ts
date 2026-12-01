import { create } from "zustand";
import type { PlayLesson, PlayQuestion } from "@/components/lesson/types";

export const MAX_HEARTS = 5;

export type Attempt = { questionId: number; isCorrect: boolean; responseTimeMs: number };

export type Phase = "answering" | "feedback" | "out_of_hearts" | "complete";

/** Acertos seguidos exigidos no Modo Resgate para recuperar 1 coração. */
export const RESCUE_STREAK = 2;

/** Modo Resgate: perguntas rápidas da própria lição, fora da contagem de tentativas. */
type Rescue = { order: number[]; pos: number; streak: number };

type MatchState = {
  left: number | null;
  right: number | null;
  /** Índices (da coluna esquerda / direita) já conectados. */
  matchedLeft: number[];
  matchedRight: number[];
  wrong: [number, number] | null;
  mistakes: number;
};

type AnswerState = {
  /** multiple_choice/cloze: índice da opção. true_false: 0 = verdadeiro, 1 = falso. */
  selected: number | null;
  /** order_steps: posições (na lista embaralhada) na ordem escolhida. */
  orderPicks: number[];
  match: MatchState;
};

type SessionState = AnswerState & {
  lesson: PlayLesson | null;
  /** Índices de questões a responder; erros são reenfileirados no final. */
  queue: number[];
  position: number;
  phase: Phase;
  hearts: number;
  rescue: Rescue | null;
  /** Quantas vezes um coração foi resgatado nesta sessão. */
  heartsRecovered: number;
  combo: number;
  maxCombo: number;
  answered: number;
  correct: number;
  /** ids de questões já acertadas (base da barra de progresso). */
  solved: number[];
  lastCorrect: boolean | null;
  startedAt: number;
  finishedAt: number;
  /** Início da questão atual (base do responseTimeMs usado pelo FSRS). */
  questionStartedAt: number;
  /** Cada resposta verificada, na ordem; o servidor usa a primeira tentativa de cada questão. */
  attempts: Attempt[];
};

type LessonActions = {
  init: (lesson: PlayLesson) => void;
  select: (index: number) => void;
  togglePick: (shuffledIndex: number) => void;
  movePick: (position: number, delta: -1 | 1) => void;
  selectMatch: (side: "left" | "right", index: number) => void;
  clearWrongMatch: () => void;
  check: () => void;
  next: () => void;
  startRescue: () => void;
  restart: () => void;
  reset: () => void;
};

type LessonState = SessionState & LessonActions;

const emptyAnswer = (): AnswerState => ({
  selected: null,
  orderPicks: [],
  match: { left: null, right: null, matchedLeft: [], matchedRight: [], wrong: null, mistakes: 0 },
});

export function currentQuestion(s: Pick<LessonState, "lesson" | "queue" | "position" | "rescue">): PlayQuestion | null {
  if (!s.lesson) return null;
  const idx = s.rescue ? s.rescue.order[s.rescue.pos % s.rescue.order.length] : s.queue[s.position];
  return idx === undefined ? null : s.lesson.questions[idx];
}

export function canCheck(s: SessionState): boolean {
  const q = currentQuestion(s);
  if (!q || s.phase !== "answering") return false;
  switch (q.type) {
    case "multiple_choice":
    case "cloze":
    case "true_false":
      return s.selected !== null;
    case "order_steps":
      return s.orderPicks.length === q.itemsInCorrectOrder.length;
    case "match_pairs":
      return false; // verificado automaticamente ao completar todos os pares
  }
}

function isCorrect(q: PlayQuestion, a: AnswerState): boolean {
  switch (q.type) {
    case "multiple_choice":
      return a.selected === q.correctIndex;
    case "true_false":
      return (a.selected === 0) === q.correctAnswer;
    case "cloze":
      return a.selected !== null && q.options[a.selected] === q.correctAnswer;
    case "order_steps":
      return a.orderPicks.every((pick, i) => q.itemsInCorrectOrder[q.shuffle[pick]] === q.itemsInCorrectOrder[i]);
    case "match_pairs":
      return a.match.mistakes === 0;
  }
}

function freshSession(lesson: PlayLesson): SessionState {
  return {
    ...emptyAnswer(),
    lesson,
    queue: lesson.questions.map((_, i) => i),
    position: 0,
    phase: "answering",
    hearts: MAX_HEARTS,
    rescue: null,
    heartsRecovered: 0,
    combo: 0,
    maxCombo: 0,
    answered: 0,
    correct: 0,
    solved: [],
    lastCorrect: null,
    startedAt: Date.now(),
    finishedAt: 0,
    questionStartedAt: Date.now(),
    attempts: [],
  };
}

const idle: SessionState = {
  ...emptyAnswer(),
  lesson: null,
  queue: [],
  position: 0,
  phase: "answering",
  hearts: MAX_HEARTS,
  rescue: null,
  heartsRecovered: 0,
  combo: 0,
  maxCombo: 0,
  answered: 0,
  correct: 0,
  solved: [],
  lastCorrect: null,
  startedAt: 0,
  finishedAt: 0,
  questionStartedAt: 0,
  attempts: [],
};

export const useLessonStore = create<LessonState>()((set, get) => ({
  ...idle,

  init: (lesson) => set(freshSession(lesson)),

  select: (index) => {
    if (get().phase === "answering") set({ selected: index });
  },

  togglePick: (shuffledIndex) => {
    const { phase, orderPicks } = get();
    if (phase !== "answering") return;
    set({
      orderPicks: orderPicks.includes(shuffledIndex)
        ? orderPicks.filter((p) => p !== shuffledIndex)
        : [...orderPicks, shuffledIndex],
    });
  },

  movePick: (position, delta) => {
    const { phase, orderPicks } = get();
    const target = position + delta;
    if (phase !== "answering" || target < 0 || target >= orderPicks.length) return;
    const picks = [...orderPicks];
    [picks[position], picks[target]] = [picks[target], picks[position]];
    set({ orderPicks: picks });
  },

  selectMatch: (side, index) => {
    const state = get();
    const q = currentQuestion(state);
    if (!q || q.type !== "match_pairs" || state.phase !== "answering") return;
    const m = state.match;
    if ((side === "left" ? m.matchedLeft : m.matchedRight).includes(index)) return;

    const left = side === "left" ? index : m.left;
    const right = side === "right" ? index : m.right;
    if (left === null || right === null) {
      set({ match: { ...m, left, right, wrong: null } });
      return;
    }

    // Compara pelo texto: respostas repetidas (ex.: duas "Conclusão") valem para qualquer par equivalente.
    const ok = q.pairs[left].right === q.pairs[q.shuffle[right]].right;
    if (!ok) {
      set({ match: { ...m, left: null, right: null, wrong: [left, right], mistakes: m.mistakes + 1 } });
      return;
    }
    const match = {
      ...m,
      left: null,
      right: null,
      wrong: null,
      matchedLeft: [...m.matchedLeft, left],
      matchedRight: [...m.matchedRight, right],
    };
    set({ match });
    if (match.matchedLeft.length === q.pairs.length) get().check();
  },

  clearWrongMatch: () => set((s) => ({ match: { ...s.match, wrong: null } })),

  check: () => {
    const state = get();
    const q = currentQuestion(state);
    if (!q || state.phase !== "answering") return;
    const ok = isCorrect(q, state);

    if (state.rescue) {
      set({
        phase: "feedback",
        lastCorrect: ok,
        rescue: { ...state.rescue, streak: ok ? state.rescue.streak + 1 : 0 },
      });
      return;
    }

    const attempts = [
      ...state.attempts,
      { questionId: q.id, isCorrect: ok, responseTimeMs: Math.max(0, Date.now() - state.questionStartedAt) },
    ];

    if (ok) {
      const combo = state.combo + 1;
      set({
        phase: "feedback",
        attempts,
        lastCorrect: true,
        answered: state.answered + 1,
        correct: state.correct + 1,
        combo,
        maxCombo: Math.max(state.maxCombo, combo),
        solved: state.solved.includes(q.id) ? state.solved : [...state.solved, q.id],
      });
    } else {
      set({
        phase: "feedback",
        attempts,
        lastCorrect: false,
        answered: state.answered + 1,
        combo: 0,
        hearts: Math.max(0, state.hearts - 1),
        // Retenção: a questão errada volta no final da própria lição.
        queue: [...state.queue, state.queue[state.position]],
      });
    }
  },

  next: () => {
    const s = get();
    if (s.phase !== "feedback") return;
    const fresh = { ...emptyAnswer(), phase: "answering" as const, lastCorrect: null, questionStartedAt: Date.now() };

    if (s.rescue) {
      if (s.rescue.streak < RESCUE_STREAK) {
        set({ ...fresh, rescue: { ...s.rescue, pos: s.rescue.pos + 1 } });
        return;
      }
      // Resgate concluído: +1 coração e a lição continua exatamente de onde parou.
      set({ rescue: null, hearts: 1, heartsRecovered: s.heartsRecovered + 1 });
    } else if (s.hearts === 0) {
      set({ phase: "out_of_hearts" });
      return;
    }

    const position = s.position + 1;
    if (position >= s.queue.length) {
      set({ phase: "complete", finishedAt: Date.now() });
      return;
    }
    set({ ...fresh, position });
  },

  startRescue: () => {
    const { lesson, phase } = get();
    if (!lesson || phase !== "out_of_hearts") return;
    const quick = lesson.questions
      .map((q, i) => ({ q, i }))
      .filter(({ q }) => q.type === "multiple_choice" || q.type === "true_false" || q.type === "cloze")
      .map(({ i }) => i);
    const pool = quick.length > 0 ? quick : lesson.questions.map((_, i) => i);
    const order = [...pool].sort(() => Math.random() - 0.5);
    set({
      ...emptyAnswer(),
      rescue: { order, pos: 0, streak: 0 },
      phase: "answering",
      lastCorrect: null,
      questionStartedAt: Date.now(),
    });
  },

  restart: () => {
    const { lesson } = get();
    if (lesson) set(freshSession(lesson));
  },

  reset: () => set(idle),
}));
