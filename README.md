# 維港龍舟競渡 3D · Dragon Boat HK 3D

> 一槳一鼓，划出維港。跟住鼓點划龍舟，喺夕陽同中環天際線前面衝線。

**Play now → [dragon-boat-hk-3d.vercel.app](https://dragon-boat-hk-3d.vercel.app)**

A one-touch 3D rhythm racer across Victoria Harbour at sunset. Hit the drum on the beat to
drive your dragon boat, steer around buoys and ferry wash, collect golden lanterns, and hold
a combo long enough to trigger a Fever Burst. Built with Next.js 15, TypeScript and Three.js;
every model, texture and sound is generated at runtime — no external assets, no CDN.

![Dragon Boat HK 3D](docs/desktop.png)

## 玩法 · How to play

| 動作 | 鍵盤 | 觸控 |
| --- | --- | --- |
| 划槳（跟鼓點） | `Space` | 點畫面中央大鼓 |
| 向左／右閃避 | `A` / `D` 或 `←` / `→` | 左下／右下槳掣 |
| 暫停 | `Esc` 或 `P` | 右上暫停掣 |

- **鼓點環**：中央嘅環每一拍收窄，環到嗰刻撳鼓。`PERFECT`（±75ms）划得最遠，`GOOD`
  （±155ms）都算數，`MISS` 會斷連擊。
- **連擊與狂熱**：連擊提升倍率（×1.5 → ×3）。儲滿狂熱計會進入 6 秒 `FEVER`，速度、分數
  雙倍，畫面泛金光。
- **賽道**：紅色浮標會減速兼斷連擊，渡輪橫浪拖慢你，金色燈籠俾你加速同額外分數。

## 三個模式 · Three modes

1. **維港錦標賽 Championship** — 600 米，四條龍舟同場競速。三名 AI 對手各有速度節奏與
   橡皮筋追趕，計名次與完成時間。
2. **60 秒衝刺 60s Time Attack** — 一分鐘內划得最遠，儲最高分。
3. **無盡巡遊 Endless Harbour** — 難度隨距離遞增，三條船身，閃避越嚟越密嘅浮標同橫浪。

三款龍舟塗裝（傳統赤紅、翡翠青龍、黃金帝皇）可以即時喺主頁切換，成績以
`localStorage` 記低。

## 技術 · Tech

- **Next.js 15 + React 19 + TypeScript**, static export-friendly app router page.
- **Three.js** scene: procedural sky with sunset gradient and clouds, a custom water shader
  (Gerstner-ish swell, sun glitter, fresnel and distance haze), a hand-built Hong Kong
  skyline (IFC, Bank of China, Central Plaza, The Center, HSBC, Convention Centre), the
  Tsim Sha Tsui promenade, clock tower, neon board and a red-sail junk.
- **Procedural content**: the dragon boat hull is a lofted mesh with a painted hull texture
  (gold scales, lacquer), a sculpted dragon head, drum and drummer, and a crew of paddlers
  whose stroke follows the beat. Rival boats use a lighter cut of the same builder.
- **Web Audio API** synthesises the big drum, paddle splashes, gong, gold chimes and a
  harbour ambience bed. One mute switch silences everything.
- **Performance**: every splash, wake, float and obstacle comes from a pool; no per-frame
  geometry or material allocation. A 120-second endless run holds a flat geometry, texture
  and shader-program count, and the WebGL context is never lost. `webglcontextlost` and
  `webglcontextrestored` are handled, and `dispose()` releases every GPU resource.

## 開發 · Development

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm start
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm test           # Vitest unit tests (rhythm, combos, AI, course, storage)
npm run test:e2e   # Playwright: 1440x900, 980x1400, 390x844 + 120s stability run
```

The Playwright suite drives the game through `window.__dragonBoat`, a small test API exposed
by the scene (snapshot, press, steer, advance, sample, debug). It checks that the canvas is
actually drawing (pixel statistics, not just a DOM node), that there is no horizontal
overflow at any viewport, that a race can be finished, and that two minutes of racing keep
`contextLost === false` with no growth in GPU resources.

## 專案結構 · Project layout

```
src/app            layout, page, global design system
src/components     title screen, HUD, result, pause and how-to panels
src/lib/game       pure simulation: constants, seeded RNG, rhythm/scoring, engine, storage
src/lib/scene      Three.js: sky, water, skyline, boat, course, particles, audio, director
tests              Vitest unit tests
e2e                Playwright end-to-end and stability tests
```

## 授權 · License

MIT © 2026 Jacky — see [LICENSE](LICENSE).
