"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, KeyRound, Settings2, Volume2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DuoButton } from "@/components/ui/duo-button";
import { audio } from "@/lib/audio/engine";
import { playCorrect } from "@/lib/audio/sound-effects";
import type { Settings, SettingsPatch } from "@/lib/db/queries";
import type { AccentColor } from "@/lib/db/schema";
import { cn } from "@/lib/utils";
import { ThemeSwitcher } from "./theme-switcher";

const ACCENTS: { value: AccentColor; label: string; swatch: string }[] = [
  { value: "emerald", label: "Esmeralda", swatch: "#58cc02" },
  { value: "sky", label: "Céu", swatch: "#1cb0f6" },
  { value: "violet", label: "Violeta", swatch: "#a560e8" },
  { value: "amber", label: "Âmbar", swatch: "#ff9600" },
];

const GOALS = [20, 50, 100, 150];

/** Aplica no <html> na hora, sem esperar a resposta do servidor. */
function applyToDocument(s: Settings) {
  const root = document.documentElement;
  root.dataset.accent = s.accentColor;
  root.dataset.fontScale = s.fontScale;
  root.dataset.reducedMotion = s.reducedMotion ? "true" : "false";
  audio.setPrefs({
    soundEnabled: s.soundEnabled,
    sfxVolume: s.sfxVolume,
    musicEnabled: s.musicEnabled,
    musicVolume: s.musicVolume,
  });
}

/** Modal de Personalização: tema, cor de destaque, fonte, meta diária, animações e áudio. */
export function SettingsDialog({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [draft, setDraft] = useState(settings);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function save(patch: SettingsPatch) {
    const next = { ...draft, ...patch };
    setDraft(next);
    applyToDocument(next);
    setError(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (!res?.ok) {
      setError("Não foi possível salvar a preferência.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <Dialog onOpenChange={(open) => open && setDraft(settings)}>
      <DialogTrigger
        className="flex size-9 items-center justify-center rounded-xl text-mute transition-colors hover:bg-subtle hover:text-soft"
        aria-label="Personalização"
        title="Personalização"
      >
        <Settings2 className="size-5" strokeWidth={2.5} />
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] gap-5 overflow-y-auto rounded-2xl p-6">
        <DialogTitle className="text-xl font-extrabold text-ink">Personalização</DialogTitle>
        <DialogDescription className="sr-only">Ajuste aparência, meta diária e sons.</DialogDescription>

        <Field label="Tema">
          <ThemeSwitcher className="w-fit" />
        </Field>

        <Field label="Cor de destaque">
          <div className="flex gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a.value}
                type="button"
                onClick={() => save({ accentColor: a.value })}
                aria-label={a.label}
                aria-pressed={draft.accentColor === a.value}
                title={a.label}
                className={cn(
                  "size-9 rounded-full border-b-4 border-black/20 transition-transform",
                  draft.accentColor === a.value && "ring-4 ring-info/40 ring-offset-2 ring-offset-surface",
                )}
                style={{ backgroundColor: a.swatch }}
              />
            ))}
          </div>
        </Field>

        <Field label="Tamanho da fonte">
          <Segmented
            value={draft.fontScale}
            options={[
              { value: "normal", label: "Normal" },
              { value: "large", label: "Grande" },
            ]}
            onChange={(fontScale) => save({ fontScale })}
          />
        </Field>

        <Field label="Meta diária de XP">
          <Segmented
            value={String(draft.dailyGoalXp)}
            options={GOALS.map((g) => ({ value: String(g), label: `${g}` }))}
            onChange={(v) => save({ dailyGoalXp: Number(v) })}
          />
        </Field>

        <Toggle label="Animações reduzidas" checked={draft.reducedMotion} onChange={(reducedMotion) => save({ reducedMotion })} />

        <div className="space-y-3 rounded-2xl border-2 border-line p-4">
          <Toggle label="Música de fundo" checked={draft.musicEnabled} onChange={(musicEnabled) => save({ musicEnabled })} />
          <Range
            label="Volume da música"
            value={draft.musicVolume}
            disabled={!draft.musicEnabled}
            onChange={(musicVolume) => setDraft((d) => ({ ...d, musicVolume }))}
            onCommit={(musicVolume) => save({ musicVolume })}
          />
          <Toggle label="Efeitos sonoros" checked={draft.soundEnabled} onChange={(soundEnabled) => save({ soundEnabled })} />
          <Range
            label="Volume dos efeitos"
            value={draft.sfxVolume}
            disabled={!draft.soundEnabled}
            onChange={(sfxVolume) => setDraft((d) => ({ ...d, sfxVolume }))}
            onCommit={(sfxVolume) => save({ sfxVolume })}
          />
          <DuoButton variant="outline" size="sm" onClick={() => playCorrect(3)} disabled={!draft.soundEnabled}>
            <Volume2 className="size-4" /> Testar som
          </DuoButton>
        </div>

        <AiKeySection settings={settings} />

        {error && <p className="text-sm font-bold text-danger-edge">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}

/** Chave Gemini do próprio usuário, salva só no banco local. O valor nunca volta do servidor. */
function AiKeySection({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [model, setModel] = useState(settings.customGeminiModel ?? "");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function submit(patch: SettingsPatch, success: string) {
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      setStatus({ ok: false, text: body?.error ?? "Não foi possível salvar." });
      return;
    }
    setKey("");
    setStatus({ ok: true, text: success });
    startTransition(() => router.refresh());
  }

  return (
    <section className="space-y-3 rounded-2xl border-2 border-line p-4">
      <div className="flex items-center gap-2">
        <KeyRound className="size-5 text-info" strokeWidth={2.5} />
        <p className="font-extrabold text-ink">Chave de IA (Opcional)</p>
      </div>
      <p className="text-sm text-soft">
        Sem chave, o app já gera trilhas de qualquer assunto ou PDF com uma <strong>IA gratuita</strong>. Se quiser mais
        qualidade e leitura de PDFs escaneados, cole uma chave gratuita do Google AI Studio. Ela fica salva só neste
        computador.
      </p>
      <a
        href="https://aistudio.google.com/apikey"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-sm font-extrabold text-info hover:underline"
      >
        Obter chave gratuita <ExternalLink className="size-3.5" />
      </a>

      {settings.envApiKeyConfigured && (
        <p className="rounded-xl bg-info-soft p-2 text-xs font-bold text-info-edge">
          Este servidor já tem uma chave configurada no ambiente; ela tem prioridade sobre a chave salva aqui.
        </p>
      )}
      {settings.hasCustomApiKey && (
        <p className="text-sm font-bold text-ink">
          Chave salva: <span className="font-mono">{settings.maskedKeyHint}</span>
        </p>
      )}

      <input
        type="password"
        autoComplete="off"
        spellCheck={false}
        placeholder={settings.hasCustomApiKey ? "Colar nova chave para substituir" : "AIza…"}
        value={key}
        onChange={(e) => setKey(e.target.value)}
        className="w-full rounded-xl border-2 border-line bg-surface px-3 py-2 font-mono text-sm text-ink outline-none focus:border-info-line"
        aria-label="Chave da API Gemini"
      />
      <input
        type="text"
        autoComplete="off"
        spellCheck={false}
        placeholder="Modelo (opcional, ex.: gemini-2.5-flash)"
        value={model}
        onChange={(e) => setModel(e.target.value)}
        className="w-full rounded-xl border-2 border-line bg-surface px-3 py-2 font-mono text-sm text-ink outline-none focus:border-info-line"
        aria-label="Modelo Gemini"
      />
      <div className="flex flex-wrap gap-2">
        <DuoButton
          size="sm"
          disabled={busy || (!key.trim() && model.trim() === (settings.customGeminiModel ?? ""))}
          onClick={() =>
            submit(
              { ...(key.trim() ? { customGeminiApiKey: key.trim() } : {}), customGeminiModel: model.trim() || null },
              "Configuração de IA salva.",
            )
          }
        >
          Salvar
        </DuoButton>
        {settings.hasCustomApiKey && (
          <DuoButton
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setModel("");
              void submit({ customGeminiApiKey: null, customGeminiModel: null }, "Chave removida.");
            }}
          >
            Remover
          </DuoButton>
        )}
      </div>
      {status && (
        <p className={cn("text-sm font-bold", status.ok ? "text-brand" : "text-danger-edge")}>{status.text}</p>
      )}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-extrabold uppercase text-mute">{label}</p>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            "rounded-xl border-2 border-b-4 px-3 py-1.5 text-sm font-extrabold transition-colors",
            value === o.value ? "border-info-line bg-info-soft text-info-edge" : "border-line text-soft hover:bg-subtle",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 font-bold text-ink">
      {label}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn("relative h-7 w-12 rounded-full transition-colors", checked ? "bg-brand" : "bg-line-strong")}
      >
        <span
          className={cn(
            "absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform",
            checked && "translate-x-5",
          )}
        />
      </button>
    </label>
  );
}

function Range({
  label,
  value,
  disabled,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  onCommit: (value: number) => void;
}) {
  return (
    <label className={cn("block text-sm font-bold text-soft", disabled && "opacity-50")}>
      <span className="flex justify-between">
        {label} <span className="tabular-nums">{value}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={(e) => onCommit(Number(e.currentTarget.value))}
        onKeyUp={(e) => onCommit(Number(e.currentTarget.value))}
        className="mt-1 w-full accent-[var(--brand)]"
      />
    </label>
  );
}
