import { expect, test, type Page } from "@playwright/test";

/**
 * End-to-end checks: the title screen, a real race driven through the game's
 * own input path, responsive layout at all three viewports, and a two-minute
 * play session that must not lose the WebGL context or grow GPU resources.
 */

const DOWNLOADS = "/workspace/downloads";

async function captureErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  return errors;
}

async function waitForGame(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean(window.__dragonBoat), undefined, { timeout: 30_000 });
}

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.document.documentElement.clientWidth);
}

test("title screen shows the harbour and fits the viewport", async ({ page }, testInfo) => {
  const errors = await captureErrors(page);
  await page.goto("/");
  await waitForGame(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("維港龍舟");
  await expect(page.getByRole("button", { name: /落槳開賽/ })).toBeVisible();
  await expect(page.getByRole("radio", { name: /維港錦標賽/ })).toHaveAttribute("aria-checked", "true");
  await page.waitForTimeout(1_500);

  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  const sample = await page.evaluate(() => window.__dragonBoat?.sample() ?? null);
  expect(sample).not.toBeNull();
  expect(sample!.mean).toBeGreaterThan(24);
  expect(sample!.colours).toBeGreaterThan(40);
  expect(sample!.white).toBeLessThan(0.5);
  expect(sample!.nan).toBe(false);

  if (testInfo.project.name === "desktop") {
    await page.screenshot({ path: `${DOWNLOADS}/dragon-boat-hk-3d-title.png` });
  }
  expect(errors).toEqual([]);
});

test("starts a race, scores a perfect stroke and steers", async ({ page }, testInfo) => {
  const errors = await captureErrors(page);
  await page.goto("/");
  await waitForGame(page);
  await page.evaluate(() => window.__dragonBoat?.start("championship", "crimson"));
  await expect(page.getByRole("button", { name: "划槳" })).toBeVisible();
  await expect(page.getByText("維港錦標賽").first()).toBeVisible();

  const opening = await page.evaluate(() => {
    const api = window.__dragonBoat!;
    const current = api.snapshot()!;
    const interval = 60 / current.bpm;
    const beatsIn = Math.max(0, Math.ceil((current.elapsed - 2.6) / interval + 0.05));
    const target = 2.6 + beatsIn * interval;
    api.advance(Math.max(0, target - current.elapsed));
    const before = api.snapshot()!;
    api.press();
    const after = api.snapshot()!;
    return { before, after };
  });
  expect(opening.after.lastJudgement).toBe("perfect");
  expect(opening.after.combo).toBe(1);
  expect(opening.after.speed).toBeGreaterThan(opening.before.speed);

  const combo = await page.evaluate(() => {
    const api = window.__dragonBoat!;
    for (let i = 0; i < 8; i += 1) {
      const current = api.snapshot()!;
      const interval = 60 / current.bpm;
      const beatsIn = Math.max(0, Math.ceil((current.elapsed - 2.6) / interval + 0.05));
      const target = 2.6 + beatsIn * interval;
      api.advance(Math.max(0, target - current.elapsed));
      api.press();
    }
    return api.snapshot()!;
  });
  expect(combo.combo).toBeGreaterThanOrEqual(8);
  expect(combo.multiplier).toBeGreaterThanOrEqual(1.5);
  expect(combo.score).toBeGreaterThan(0);
  expect(combo.perfects).toBeGreaterThanOrEqual(8);
  expect(combo.bestCombo).toBeGreaterThanOrEqual(combo.combo);

  const steered = await page.evaluate(() => {
    const api = window.__dragonBoat!;
    const startLane = api.snapshot()!.lane;
    api.steer(1);
    const right = api.snapshot()!.lane;
    api.steer(-1);
    api.steer(-1);
    const left = api.snapshot()!.lane;
    return { startLane, right, left };
  });
  expect(steered.right).toBe(Math.min(4, steered.startLane + 1));
  expect(steered.left).toBe(Math.max(0, steered.right - 2));

  // The HUD must reflect the run: combo badge and a live stroke rate.
  await expect(page.locator(".combo-badge")).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.locator(".progress-knob")).toBeVisible();

  const debug = await page.evaluate(() => window.__dragonBoat?.debug() ?? null);
  expect(debug!.contextLost).toBe(false);
  expect(debug!.programs).toBeGreaterThan(3);

  await page.evaluate(() => {
    const api = window.__dragonBoat!;
    api.advance(30);
  });
  await page.waitForTimeout(800);

  if (testInfo.project.name === "desktop") {
    await page.screenshot({ path: `${DOWNLOADS}/dragon-boat-hk-3d-desktop.png` });
  }
  if (testInfo.project.name === "mobile") {
    await page.screenshot({ path: `${DOWNLOADS}/dragon-boat-hk-3d-mobile.png` });
  }

  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("finishes a race and shows the result panel", async ({ page }) => {
  const errors = await captureErrors(page);
  await page.goto("/");
  await waitForGame(page);
  await page.evaluate(() => window.__dragonBoat?.start("championship", "golden"));
  await page.waitForTimeout(400);
  const final = await page.evaluate(() => {
    const api = window.__dragonBoat!;
    const bpm = api.snapshot()!.bpm;
    let next = 2.6;
    for (let i = 0; i < 1600; i += 1) {
      api.advance(0.1);
      const snapshot = api.snapshot()!;
      if (snapshot.finished) break;
      if (snapshot.elapsed >= next - 1e-9) {
        api.press();
        next += 60 / bpm;
      }
    }
    return api.snapshot()!;
  });
  expect(final.finished).toBe(true);
  expect(final.reason).toBe("finish");
  expect(final.distance).toBeGreaterThanOrEqual(600);
  expect(final.place).toBeGreaterThanOrEqual(1);
  expect(final.place).toBeLessThanOrEqual(4);
  expect(final.score).toBeGreaterThan(1000);
  await expect(page.getByText(/RACE COMPLETE/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: /再嚟一次/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("two minutes of racing keep the WebGL context alive", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Long stability run only needs one viewport");
  test.setTimeout(240_000);
  const errors = await captureErrors(page);
  await page.goto("/");
  await waitForGame(page);
  await page.evaluate(() => window.__dragonBoat?.start("endless", "jade"));
  await page.waitForTimeout(500);

  const report = await page.evaluate(() => {
    const api = window.__dragonBoat!;
    const startDebug = api.debug()!;
    let nextBeat = 2.6;
    let targetLane = 2;
    let maxParticles = 0;
    let frames = 0;
    for (let step = 0; step < 1200; step += 1) {
      api.advance(0.1);
      const snapshot = api.snapshot();
      const debug = api.debug();
      if (!snapshot || !debug) break;
      frames += 1;
      if (debug.particles > maxParticles) maxParticles = debug.particles;

      // Steer around anything that would cost a hull.
      if (step % 2 === 0) {
        const blocked = new Set<number>();
        let nearest = Infinity;
        for (const hazard of debug.hazards) {
          if (hazard.d < snapshot.distance + 26) {
            nearest = Math.min(nearest, hazard.d);
            for (let i = 0; i < hazard.span; i += 1) blocked.add(hazard.lane + i);
          }
        }
        if (nearest < Infinity) {
          let best = targetLane;
          let bestScore = Infinity;
          for (let lane = 0; lane < 5; lane += 1) {
            if (blocked.has(lane)) continue;
            const cost = Math.abs(lane - snapshot.lane) + Math.abs(lane - targetLane) * 0.1;
            if (cost < bestScore) {
              bestScore = cost;
              best = lane;
            }
          }
          targetLane = best;
          if (targetLane > snapshot.lane) api.steer(1);
          else if (targetLane < snapshot.lane) api.steer(-1);
        }
      }

      if (snapshot.elapsed >= nextBeat - 1e-9) {
        api.press();
        nextBeat += 60 / snapshot.bpm;
      }
      if (snapshot.finished) break;
    }
    const endDebug = api.debug()!;
    const snapshot = api.snapshot()!;
    return {
      start: startDebug,
      end: endDebug,
      frames,
      maxParticles,
      distance: snapshot.distance,
      elapsed: snapshot.elapsed,
      finished: snapshot.finished,
      reason: snapshot.reason,
      lives: snapshot.lives,
      score: snapshot.score,
    };
  });

  expect(report.end.contextLost).toBe(false);
  expect(report.elapsed).toBeGreaterThan(115);
  expect(report.finished).toBe(false);
  expect(report.distance).toBeGreaterThan(700);
  expect(report.score).toBeGreaterThan(1500);
  expect(report.maxParticles).toBeLessThanOrEqual(220);
  expect(report.end.geometries - report.start.geometries).toBeLessThanOrEqual(4);
  expect(report.end.textures - report.start.textures).toBeLessThanOrEqual(2);
  expect(report.end.programs - report.start.programs).toBeLessThanOrEqual(4);
  console.log("long-run report", JSON.stringify(report));
  expect(errors).toEqual([]);
});
