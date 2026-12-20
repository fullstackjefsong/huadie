# 化蝶：梦者千寻 · Huadie: A Dreamer's Meander

> 子曰：吾十有五而志于学，三十而立，四十而不惑，五十而知天命，六十而耳顺，七十而从心所欲，不逾矩。

A side-scrolling journey through the stations of a life, from a crawling infant to the old one who becomes a butterfly (化蝶逍遥游). The world's order is constant; what grows is the player's ability to feel its contours. 中文 / English.

A SONG Labs × Pine+Rain Studio production.

Time carries the traveler forward at a steady pace, as in the original dino game: there is no forward key. The hardware starts at 100% charge and loses about 1% a year. A stumble never stops time. It costs extra charge (hardware) and leaves a software bug: input lag, fog on the road ahead, jittering obstacles, or a weaker jump.

- **0–15:** Parents lift the baby over dreamlike shapes. Once the child stands, everyday obstacles teach jumping and crouching.
- **Stations (15, 30, 40, 50, 60):** Each station offers two evenly presented paths: the Analects station, or the modern ideal of freedom, independence and staying young. Card order is shuffled. Either choice walks on; the difference shows only in the road that follows.
- **Each station taken installs a software update:**
  - 志 1.0: stumbles cost half, and bugs self-repair within seconds
  - 立 2.0: lower drain
  - 不惑 3.0: phones, comparison, peers and likes dissolve into mist
  - 知命 4.0: red foresight seals mark what is coming
  - 耳顺 5.0: words turn into music, and drain halves
- **The other path** is fully playable:
  - The road runs a little faster, and a ♥ highlights counter rises steadily.
  - No updates are installed, so nothing patches the software: bugs persist from leg to leg and stack (up to six). Taking a station later installs the missed updates, and self-repair clears the lingering bugs, but spent charge never returns.
  - A structural drain runs with time itself, and the path has its own obstacles:
    - trends that flip from ground to air at the last moment
    - an unjumpable midlife-crisis wall and restarts in the 30s
    - mirage pairs in the 40s, where only one of the two is real
    - tides of fate too wide to jump and anti-aging in the 50s
    - filters and anti-aging in the 60s
  - Their cost is booked as 路径 (path), not 失误 (stumbles), so even flawless timing reaches 70 with only a few percent of charge. Simulated perfect play: about 7%, versus 40% on the stations' path.
  - Taking a station later installs the missed updates late, but spent charge never returns.
- **Endings:**
  - With every station taken, 70 opens into the free leg and the butterfly.
  - If the 60 station was declined, the road ends quietly at seventy.
  - If the charge runs out first, the traveler rests where the road goes on.
  - Every ending shows a 人生账本 (life ledger): time, stumbles, path, charge left, software version and highlights.
- **Pace:** The road quickens through the 30s–50s, which are the longest stretches, and slows from 60 on.
- **70, 从心所欲:** A free leg with multi-jumps, gliding and blossoms. Old obstacles appear only as ghosts that bloom when touched. The sage becomes a butterfly, and the journey closes with 化蝶逍遥游.
- **Music:** Sparse guqin music in D 宫 pentatonic is synthesized live with Web Audio. Each stage has its own mood, from the misty infant dream to the free melody of 70. The plucked strings use Karplus–Strong synthesis with 吟 vibrato; harmonics (泛音), a stone chime (磬) at stations, and breath noise fill out the palette. Jumps, landings, parent carries, choices and blossoms each have their own sound, and at 耳顺 words turn into notes. No audio files are used.

## Develop

```sh
npm install
npm run dev       # local dev server
npm run build     # typecheck + production build to dist/
npm run preview   # serve dist/ (service worker active)
npm run simulate  # perfect-timing bots on each path + zh/en key check
```

In dev, `?leg=N&path=abba` starts at leg N with the earlier stations already chosen.

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml` (repo Settings → Pages → Source: GitHub Actions).

## Controls

- Time moves the traveler forward automatically. As a baby, simply watch.
- Once standing, press **↑** or **Space** to jump and hold **↓** to crouch. Hold the jump for more height and release it early for a short hop. At 70, you can jump again in mid-air, hold to glide, and press ↓ to dive. On touch screens, tap anywhere to jump and hold the **Crouch** button to crouch.
- At a station choice, press **1** / **2**, or use **←** / **→** with **Enter**, or click or tap a card.
- After a choice, press **Enter** to walk on, **R** to start again from birth, or **Esc** to return to the title
- Any key or tap skips the opening; then hold any key (or touch the screen) to set out
- **L** or the corner button toggles 中 / EN (also `?lang=zh|en`)
- **M** or the ♪ button mutes or unmutes the music and sound (remembered across visits). Sound starts after the first key press or tap.

## Stack

Vite · TypeScript · Phaser 4 · procedural ink rendering · Web Audio guqin synthesis · offline-capable PWA (build-time service worker in `sw/sw.js`).
