/* Capture the README screenshots.
 *
 *   python3 build.py && node tests/screenshots.mjs
 *
 * The data below is invented. Nothing here is anyone's real training log.
 */
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { readFileSync, mkdirSync } from "node:fs";
import { serveFonts } from "./fonts.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = "file://" + resolve(HERE, "..", "dist", "index.html");
const OUT = resolve(HERE, "..", "docs", "screenshots");
const FIXTURES = readFileSync(resolve(HERE, "fixtures.js"), "utf8");
mkdirSync(OUT, { recursive: true });

const ago = (n) => {
  const d = new Date(); d.setDate(d.getDate() - n);
  return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
};
const ex = (id, n, w, sets, target = 8, t = "3×8–12") =>
  ({ id, n, w, sets, unit: "reps", target, t, step: 2.5, bw: false });

/* Eight weeks of invented training, three sessions a week on the usual
   Mon/Tue/Thu rotation, counted back from today so every panel has something
   recent to show. Squat, row and lateral raise climb; bench stalls at 40 kg
   for the last three sessions, which is what the plateau note is for. */
const DAYS = {
  A: [["sq","Squat",42.5,2.5,[9,9,8],8,"3\u00d78\u201312"],
      ["bp","Flat barbell bench",32.5,1.25,[9,8,8],8,"3\u00d78\u201312"],
      ["tb","T-bar row",30,2.5,[10,10,9],8,"3\u00d78\u201312"],
      ["lc","Seated leg curl",25,1.25,[12,11,11],12,"3\u00d712\u201315"],
      ["lr","Cable lateral raise",6.25,0.5,[14,13,12],12,"3\u00d712\u201315"]],
  C: [["ht","Hip thrust",50,5,[10,10,10],10,"3\u00d710\u201314"],
      ["cp","Chest press",35,2.5,[10,9,9],8,"3\u00d78\u201312"],
      ["pd","Lat pulldown",45,2.5,[10,10,9],8,"3\u00d78\u201312"],
      ["cc","Cable crunch",25,2.5,[15,14,13],12,"3\u00d712\u201315"]],
  B: [["dl","Romanian deadlift",60,5,[9,9,8],8,"3\u00d78\u201312"],
      ["ip","Incline dumbbell press",20,2,[10,9,9],8,"3\u00d78\u201312"],
      ["sr","Seated cable row",45,2.5,[11,10,10],8,"3\u00d78\u201312"],
      ["sc","Skull crushers",17.5,1.25,[12,11,10],10,"3\u00d710\u201314"]]
};
const ROTATION = ["A", "C", "B"];
const sessions = [];
for (let wk = 7; wk >= 0; wk--) {
  ROTATION.forEach((key, i) => {
    /* Mon/Tue/Thu of that week, newest session two days ago. */
    const back = wk * 7 + [6, 5, 3][i] - 1;
    if (back < 1) return;
    sessions.push({
      date: ago(back), day: key, finishedAt: 1,
      exercises: DAYS[key].map(([id, n, base, step, reps, target, t]) => {
        const grown = base + (7 - wk) * step;
        /* Bench stops moving for the last three weeks. */
        const w = id === "bp" && wk <= 2 ? base + 5 * step : grown;
        return ex(id, n, Math.round(w * 100) / 100, reps, target, t);
      })
    });
  });
}

const PLATE = [
  ["Porridge, whey and blueberries", "60 g oats, 1 scoop", 455, 39, 56, 9, "07:40"],
  ["Chicken, rice and broccoli", "180 g chicken, 200 g rice", 640, 56, 72, 11, "12:50"],
  ["Flat white", "1 cup", 110, 6, 9, 6, "16:10"],
  ["Salmon, potatoes and greens", "150 g salmon", 610, 42, 48, 26, "19:30"],
  ["Greek yoghurt and honey", "200 g", 240, 20, 24, 7, "21:00"]
];
const meals = [];
for (let d = 13; d >= 0; d--) {
  /* A couple of days with nothing logged, because that is what happens. */
  if (d === 9 || d === 4) continue;
  PLATE.forEach(([name, portion, kcal, protein, carbs, fat, time], i) => {
    if (d === 0 && i > 2) return;            // today is still in progress
    if ((d + i) % 7 === 3) return;           // skip the odd item
    meals.push({ date: ago(d), time, name, portion, kcal, protein, carbs, fat });
  });
}

const weights = [];
for (let i = 8; i >= 0; i--) {
  weights.push({ date: ago(i * 7), kg: Math.round((82 - (8 - i) * 0.42) * 10) / 10 });
}

const FIXTURE = { sessions, meals, weights, images: true };

const browser = await chromium.launch();
const shots = [];

/* Captured in one tall viewport rather than with fullPage: Playwright's
   fullPage stitches several scroll positions together, which draws the sticky
   header and the rest bar over the middle of the page. */
async function shot(name, prepare, { height = 1500 } = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height }, deviceScaleFactor: 2 });
  await serveFonts(page);
  await page.addInitScript(`window.__FIXTURE = ${JSON.stringify(FIXTURE)};`);
  await page.addInitScript(FIXTURES);
  await page.goto(PAGE);
  await page.waitForTimeout(1600);
  await page.evaluate(() => document.fonts && document.fonts.ready);
  if (prepare) await prepare(page);
  await page.waitForTimeout(500);
  const file = resolve(OUT, name + ".png");
  await page.screenshot({ path: file });
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  console.log(`  ${name}.png  (viewport ${height}px, page ${h}px)`);
  shots.push(name);
  await page.close();
}

await shot("training", async (p) => {
  const w = p.locator(".set:not(.warm)");
  await w.nth(0).click(); await p.waitForTimeout(250);
  await w.nth(1).click(); await p.waitForTimeout(250);
  await w.nth(2).click(); await p.waitForTimeout(250);
  await w.nth(3).click(); await p.waitForTimeout(400);
});

await shot("stats", async (p) => {
  await p.locator(".viewbtn", { hasText: "Stats" }).click();
  await p.waitForTimeout(1600);
}, { height: 2900 });

await shot("food", async (p) => {
  await p.locator(".viewbtn", { hasText: "Food" }).click();
  await p.waitForTimeout(1300);
}, { height: 1450 });

await shot("edit-day", async (p) => {
  await p.locator("button", { hasText: /Edit (Day|Home)/ }).click();
  await p.waitForTimeout(700);
}, { height: 1150 });

await browser.close();
console.log(`\n${shots.length} screenshots in docs/screenshots/`);
