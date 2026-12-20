# 化蝶：梦者千寻 · Huadie: A Dreamer's Meander

> 子曰：吾十有五而志于学，三十而立，四十而不惑，五十而知天命，六十而耳顺，七十而从心所欲，不逾矩。

A side-scrolling journey through the stations of a life, from a crawling infant to the old one who becomes a butterfly (化蝶逍遥游). The world's order is constant; what grows is the player's ability to feel its contours. 中文 / English.

A SONG Labs × Pine+Rain Studio production.

## Develop

```sh
npm install
npm run dev       # local dev server
npm run build     # typecheck + production build to dist/
npm run preview   # serve dist/ (service worker active)
```

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml` (repo Settings → Pages → Source: GitHub Actions).

## Controls

- Hold **→** (or hold the screen) to move · **Space** / tap to jump
- Any key or tap skips the opening
- **L** or the corner button toggles 中 / EN (also `?lang=zh|en`)

## Stack

Vite · TypeScript · Phaser 4 · procedural ink rendering · Web Audio guqin synthesis · offline-capable PWA (build-time service worker in `sw/sw.js`).
