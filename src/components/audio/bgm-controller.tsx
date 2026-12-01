"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { audio, type BgmName } from "@/lib/audio/engine";

function bgmFor(pathname: string): BgmName {
  if (/^\/trilha\/[^/]+\/sprint/.test(pathname)) return "bgm-sprint";
  if (pathname.startsWith("/licao")) return "bgm-study";
  if (pathname.startsWith("/revisao")) return "bgm-review";
  return "bgm-home";
}

/** Escolhe a trilha de fundo pela rota (crossfade de 800 ms; a mesma trilha não reinicia). */
export function BgmController() {
  const pathname = usePathname();

  useEffect(() => {
    audio.preload(["ui-tap", "ui-select", "correct-base", "wrong-soft", "combo-step"]);
  }, []);

  useEffect(() => {
    audio.setBgm(bgmFor(pathname));
  }, [pathname]);

  return null;
}
