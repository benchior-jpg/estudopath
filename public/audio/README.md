# Áudio do EstudoPath

16 arquivos MP3 (48 kHz, 128 kbps, estéreo) gerados por `scripts/generate_audio_assets.py`
(Python stdlib + FFmpeg). Tudo em **Dó Maior**; os motivos melódicos usam a
**pentatônica de Dó (C–D–E–G–A)**. Quem toca os arquivos é o `AudioEngine`
(`src/lib/audio/engine.ts`), por meio de `src/lib/audio/sound-effects.ts` (SFX) e
`src/components/audio/bgm-controller.tsx` (BGM por rota).

## Regenerar

```powershell
python scripts/generate_audio_assets.py            # sobrescreve public/audio/sfx e bgm
python scripts/generate_audio_assets.py --keep-wav # também salva os .wav em raw-audio/
```

## Efeitos sonoros (`sfx/`)

Pico normalizado em −3 dBFS (−3,5 dBFS em `wrong-soft` e `heart-lost`), ataque abaixo de 3 ms.

| Arquivo | Duração | Notas / timbre | Função que toca |
|---|---|---|---|
| `ui-tap.mp3` | 0,07 s | pop de madeira C5 → C4 | `playTap()` (pitch ±2%) |
| `ui-select.mp3` | 0,12 s | marimba G4 | `playSelect()` (pitch ±2%) |
| `pair-match.mp3` | 0,24 s | marimba E5 → sino G5 | `playPairMatch()` |
| `correct-base.mp3` | 0,36 s | C5 → G5 (quinta justa) | `playCorrect(1)` |
| `combo-step.mp3` | 0,32 s | C5 + sino C6 | `playCorrect(n)` com n ≥ 2: pitch sobe pela pentatônica a cada acerto |
| `combo-milestone.mp3` | 0,82 s | arpejo C5–E5–G5–C6 + E6 + Rhodes C4 | `playCorrect(n)` com n múltiplo de 5 |
| `wrong-soft.mp3` | 0,30 s | E4 → E♭4 abafado (low-pass 850 Hz) | `playWrong()` |
| `heart-lost.mp3` | 0,42 s | felt piano G4–E4–C4 | `playHeartLost()` |
| `heart-recovered.mp3` | 0,78 s | escala C5–D5–E5–G5–C6 | `playHeartRecovered()` (abaixa a música) |
| `quest-complete.mp3` | 1,02 s | Fmaj7 → Cmaj9 (cadência plagal) | `playQuestComplete()` (abaixa a música) |
| `lesson-complete.mp3` | 1,95 s | C5–E5–G5–A5–C6 + Cmaj9 + baixo C3 | `playLessonComplete()` (abaixa a música) |
| `sprint-tick.mp3` | 0,06 s | woodblock G5 | `playSprintTick()` |

"Abaixa a música" (ducking): a BGM cai para 30% por 1,6 s.

## Trilhas de fundo (`bgm/`)

Loops sem emenda: as notas que passam do fim continuam no início, e o low-pass começa
com o estado do fim do buffer. O motor toca em loop com `AudioBufferSourceNode.loop` e
troca de trilha com crossfade de 800 ms.

| Arquivo | Rota | BPM | Compassos / duração | Progressão | Low-pass | Loudness medido |
|---|---|---|---|---|---|---|
| `bgm-home.mp3` | `/`, `/trilha/[id]` | 96 | 8 / 20,0 s | Cmaj7 – Am7 – Fmaj7 – G6 | 5,2 kHz | −18,0 LUFS · pico −5,1 dBFS |
| `bgm-study.mp3` | `/licao/[id]` | 86 | 8 / 22,3 s | Cadd9 – Fmaj7 – Am7 – Fmaj7 | 3,8 kHz | −18,0 LUFS · pico −4,1 dBFS |
| `bgm-sprint.mp3` | `/trilha/[id]/sprint` | 124 | 16 / 31,0 s | Am – F – C – G | 6,2 kHz | −18,0 LUFS · pico −3,7 dBFS |
| `bgm-review.mp3` | `/revisao` | 82 | 8 / 23,4 s | Fmaj7 – Cmaj7 – Dm9 – G6/9 | 4,2 kHz | −18,0 LUFS · pico −5,4 dBFS |

Os quatro loops ficam em **−18 LUFS integrado** (medido no MP3 final com o filtro
`ebur128` do FFmpeg). O gerador normaliza por RMS, então os alvos de RMS no script
(−19,4 / −19,4 / −19,1 / −19,5 dBFS) foram calibrados para dar −18 LUFS; se a composição
de uma trilha mudar, meça de novo e ajuste o alvo. O volume final é controlado no app
(`musicVolume`, padrão 35%).

Para medir:

```powershell
ffmpeg -hide_banner -nostats -i public/audio/bgm/bgm-home.mp3 -af ebur128=peak=true -f null -
```

## Trocar por exportações de uma DAW

1. Exporte com **o mesmo nome de arquivo** e coloque em `sfx/` ou `bgm/`. O código procura
   `/audio/<sfx|bgm>/<nome>.mp3`; não há nada mais para registrar.
2. SFX: pico em torno de −3 dBFS, ataque curto, sem silêncio no início.
3. BGM: mire em −18 LUFS integrado e pico abaixo de −1 dBTP. Para o loop não ter
   clique, exporte exatamente N compassos e deixe a cauda das notas do fim entrar no
   começo do arquivo (ou use o modo de exportação em loop da DAW).
4. Use MP3 com cabeçalho LAME/Xing (o padrão do FFmpeg e da maioria das DAWs) para o
   navegador remover o silêncio do encoder. Sem isso aparece um pequeno corte no loop.
5. Recarregue a página. O navegador pode guardar a versão antiga em cache; use um hard
   reload (Ctrl+Shift+R).

## Fallback quando falta um arquivo

Se um `.mp3` der 404 ou não decodificar, o motor avisa no console
(`[audio] … indisponível, usando som sintetizado`) e gera na hora uma versão simples em
Dó Maior (ondas senoidais com as mesmas notas do SFX, ou um arpejo da progressão da BGM).
O app nunca fica mudo nem quebra por falta de arquivo, mas o som sintetizado é bem mais
pobre: ele serve só como reserva.

## Reprodução no navegador

- Nada toca antes do primeiro clique ou tecla do usuário (política de autoplay dos
  navegadores). Efeitos pedidos antes disso são ignorados; a BGM da página começa no
  primeiro gesto.
- O áudio pausa quando a aba fica oculta e volta quando ela reaparece.
- Preferências (`soundEnabled`, `sfxVolume`, `musicEnabled`, `musicVolume`, de 0 a 100)
  chegam por `audio.setPrefs()`. `soundEnabled` desliga só os efeitos; a música tem o
  próprio `musicEnabled`.
