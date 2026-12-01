"use client";

import { ChevronDown, ChevronUp, X } from "lucide-react";
import { playSelect, playTap } from "@/lib/audio/sound-effects";
import { useLessonStore } from "@/stores/lesson-store";
import { cn } from "@/lib/utils";
import { OptionCard } from "./option-card";
import type { PlayQuestion } from "../types";

export function OrderStepsQuestion({ question }: { question: Extract<PlayQuestion, { type: "order_steps" }> }) {
  const picks = useLessonStore((s) => s.orderPicks);
  const phase = useLessonStore((s) => s.phase);
  const togglePick = useLessonStore((s) => s.togglePick);
  const movePick = useLessonStore((s) => s.movePick);
  const revealed = phase !== "answering";
  const textOf = (pick: number) => question.itemsInCorrectOrder[question.shuffle[pick]];

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-extrabold uppercase text-mute">Sua ordem</p>
        <ol className="min-h-24 space-y-2 rounded-2xl border-2 border-dashed border-line p-2">
          {picks.length === 0 && (
            <li className="p-4 text-center text-sm font-semibold text-mute">Clique nos itens abaixo na ordem correta</li>
          )}
          {picks.map((pick, pos) => {
            const right = revealed && textOf(pick) === question.itemsInCorrectOrder[pos];
            return (
              <li
                key={pick}
                className={cn(
                  "flex animate-pop items-center gap-2 rounded-xl border-2 border-b-4 bg-surface p-2 font-bold",
                  !revealed && "border-info-line text-info-edge",
                  revealed && right && "border-success-line bg-success-soft text-success-ink",
                  revealed && !right && "border-danger-line bg-danger-soft text-danger-edge",
                )}
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-current/10 text-sm font-black">
                  {pos + 1}
                </span>
                <span className="flex-1">{textOf(pick)}</span>
                {!revealed && (
                  <span className="flex shrink-0 gap-0.5">
                    <IconButton label="Subir" disabled={pos === 0} onClick={() => {
                        playTap();
                        movePick(pos, -1);
                      }}>
                      <ChevronUp className="size-4" />
                    </IconButton>
                    <IconButton label="Descer" disabled={pos === picks.length - 1} onClick={() => {
                        playTap();
                        movePick(pos, 1);
                      }}>
                      <ChevronDown className="size-4" />
                    </IconButton>
                    <IconButton
                      label="Remover"
                      onClick={() => {
                        playTap();
                        togglePick(pick);
                      }}
                    >
                      <X className="size-4" />
                    </IconButton>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid gap-2">
        {question.shuffle.map((_, pick) => {
          const used = picks.includes(pick);
          return (
            <OptionCard
              key={pick}
              shortcut={pick + 1}
              status={used ? "dimmed" : "idle"}
              disabled={revealed}
              onClick={() => {
                playSelect();
                togglePick(pick);
              }}
              className={cn(used && "border-dashed")}
            >
              {textOf(pick)}
            </OptionCard>
          );
        })}
      </div>
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded-lg p-1.5 hover:bg-info-soft disabled:opacity-30"
    >
      {children}
    </button>
  );
}
