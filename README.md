# Emberfall Duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/devilblessu6-afk/emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/devilblessu6-afk/emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall Duel** is a pocket card duel against the Ash Warden, played
on a lamplit table at dusk. Every card, sound and ember is drawn and
synthesised in code — no assets, no network, no build step.

- **Four suits, four jobs** — ▲ Ember deals damage, ● Tide draws and
  heals, ◆ Thorn raises shield, ★ Star is wild and keeps any chain alive.
- **Combo chains** — play the same suit back to back and each step past
  the first adds +2 damage; break the chain to guard or heal instead.
- **A readable opponent** — the Warden telegraphs its intent every
  round ("heavy strike for 11 — guard!"), computed from the cards it
  will actually play, so every hand is a decision: race it or block it.
- **A complete duel** — title screen, both hands on the table, energy
  pips, life totals, shield badges, deck counts, score, round counter,
  and win and loss screens with a final score.
- **Feel** — cards fan, lift and glow on hover, slam into the arena,
  damage numbers float, panels shake, embers drift up, and WebAudio
  chimes rise in pitch with your combo. Keys 1–7 play, Space ends the
  turn, M mutes.

## Run it

```sh
# Play: open game/index.html in a desktop browser, or serve it:
python3 -m http.server 8080 --directory game
# Hand-in dossier (what make.fun's grader runs):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
