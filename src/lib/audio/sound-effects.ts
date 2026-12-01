import { audio } from "./engine";

/** Combos múltiplos deste valor tocam o arpejo comemorativo. */
const COMBO_MILESTONE = 5;
/** Semitons da pentatônica maior: cada acerto seguido sobe um degrau no combo-step. */
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

/** Variação mínima de pitch para toques repetidos não soarem mecânicos. */
const jitter = () => 0.98 + Math.random() * 0.04;

export const playTap = () => audio.playSfx("ui-tap", { rate: jitter() });
export const playSelect = () => audio.playSfx("ui-select", { rate: jitter() });
export const playPairMatch = () => audio.playSfx("pair-match");

/** `combo` = acertos seguidos incluindo este (1 = primeiro acerto). */
export function playCorrect(combo: number) {
  if (combo < 2) return audio.playSfx("correct-base");
  if (combo % COMBO_MILESTONE === 0) return audio.playSfx("combo-milestone");
  const step = Math.min(PENTATONIC.length - 1, combo - 2);
  audio.playSfx("combo-step", { rate: 2 ** (PENTATONIC[step] / 12) });
}

export const playWrong = () => audio.playSfx("wrong-soft");
export const playHeartLost = () => audio.playSfx("heart-lost");
export const playHeartRecovered = () => audio.playSfx("heart-recovered", { duck: true });
export const playQuestComplete = () => audio.playSfx("quest-complete", { duck: true });
export const playLessonComplete = () => audio.playSfx("lesson-complete", { duck: true });
export const playSprintTick = () => audio.playSfx("sprint-tick");
