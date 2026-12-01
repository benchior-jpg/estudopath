"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Volume2, VolumeX } from "lucide-react";
import { audio } from "@/lib/audio/engine";
import type { Settings } from "@/lib/db/queries";

type AudioSettings = Pick<Settings, "soundEnabled" | "sfxVolume" | "musicEnabled" | "musicVolume">;

/** Mantém o motor de áudio com as preferências salvas no servidor e oferece o Mudo rápido (efeitos + música). */
export function QuickMute({ settings }: { settings: AudioSettings }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [prefs, setPrefs] = useState(settings);
  const serverKey = JSON.stringify(settings);
  const [synced, setSynced] = useState(serverKey);

  // Preferência do servidor mudou (ex.: modal de Personalização): adota a nova.
  if (synced !== serverKey) {
    setSynced(serverKey);
    setPrefs(settings);
  }

  useEffect(() => {
    audio.setPrefs(prefs);
  }, [prefs]);

  const muted = !prefs.soundEnabled && !prefs.musicEnabled;

  async function toggle() {
    const patch = { soundEnabled: muted, musicEnabled: muted };
    setPrefs((p) => ({ ...p, ...patch }));
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (res?.ok) startTransition(() => router.refresh());
  }

  const label = muted ? "Ativar sons" : "Silenciar sons";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-pressed={muted}
      title={label}
      className="flex size-9 items-center justify-center rounded-xl text-mute transition-colors hover:bg-subtle hover:text-soft"
    >
      {muted ? <VolumeX className="size-5" strokeWidth={2.5} /> : <Volume2 className="size-5 text-info" strokeWidth={2.5} />}
    </button>
  );
}
