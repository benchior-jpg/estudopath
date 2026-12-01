"use client";

import { useEffect, useRef } from "react";
import { playPairMatch, playSelect, playWrong } from "@/lib/audio/sound-effects";
import { useLessonStore } from "@/stores/lesson-store";
import { OptionCard, type OptionStatus } from "./option-card";
import type { PlayQuestion } from "../types";

/** Atalhos: 1..N selecionam a coluna esquerda, N+1..2N a direita. */
export function MatchPairsQuestion({ question }: { question: Extract<PlayQuestion, { type: "match_pairs" }> }) {
  const match = useLessonStore((s) => s.match);
  const phase = useLessonStore((s) => s.phase);
  const selectMatch = useLessonStore((s) => s.selectMatch);
  const clearWrongMatch = useLessonStore((s) => s.clearWrongMatch);
  const n = question.pairs.length;
  const matchedCount = match.matchedLeft.length;
  const prevMatched = useRef(matchedCount);

  // Feedback sonoro por par: acerto toca pair-match; conexão errada, o erro suave.
  useEffect(() => {
    if (matchedCount > prevMatched.current) playPairMatch();
    prevMatched.current = matchedCount;
  }, [matchedCount]);
  useEffect(() => {
    if (match.wrong) playWrong();
  }, [match.wrong]);

  const pick = (side: "left" | "right", i: number) => {
    playSelect();
    selectMatch(side, i);
  };

  useEffect(() => {
    if (!match.wrong) return;
    const t = setTimeout(clearWrongMatch, 600);
    return () => clearTimeout(t);
  }, [match.wrong, clearWrongMatch]);

  const status = (side: "left" | "right", i: number): OptionStatus => {
    const matched = side === "left" ? match.matchedLeft : match.matchedRight;
    if (matched.includes(i)) return "correct";
    if (match.wrong && match.wrong[side === "left" ? 0 : 1] === i) return "wrong";
    if ((side === "left" ? match.left : match.right) === i) return "selected";
    return "idle";
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-3">
          {question.pairs.map((pair, i) => (
            <OptionCard
              key={i}
              shortcut={i + 1}
              status={status("left", i)}
              disabled={phase !== "answering" || match.matchedLeft.includes(i)}
              onClick={() => pick("left", i)}
              className="min-h-16"
            >
              {pair.left}
            </OptionCard>
          ))}
        </div>
        <div className="space-y-3">
          {question.shuffle.map((pairIndex, i) => (
            <OptionCard
              key={i}
              shortcut={n + i + 1}
              status={status("right", i)}
              disabled={phase !== "answering" || match.matchedRight.includes(i)}
              onClick={() => pick("right", i)}
              className="min-h-16"
            >
              {question.pairs[pairIndex].right}
            </OptionCard>
          ))}
        </div>
      </div>
      {match.mistakes > 0 && phase === "answering" && (
        <p className="text-center text-sm font-bold text-danger-edge">
          {match.mistakes} {match.mistakes === 1 ? "conexão errada" : "conexões erradas"}: a questão voltará no final.
        </p>
      )}
    </div>
  );
}
