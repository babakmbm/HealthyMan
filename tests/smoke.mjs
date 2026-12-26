/* End-to-end checks against the built page.
 *
 *   python3 build.py && node tests/smoke.mjs
 *   node tests/smoke.mjs stats food      # only cases whose name matches
 *
 * Every case drives the real page in a real browser at phone width, because
 * the things that break here are layout and interaction, not pure functions.
 */
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { readFileSync } from "node:fs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = "file://" + resolve(HERE, "..", "dist", "index.html");
const FIXTURES = readFileSync(resolve(HERE, "fixtures.js"), "utf8");
const PHONE = { width: 390, height: 844 };

const only = process.argv.slice(2);
const cases = [];
const test = (name, fixture, body) => cases.push({ name, fixture, body });

function eq(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${what}\n    expected ${e}\n    actual   ${a}`);
}
function ok(cond, what) {
  if (!cond) throw new Error(what);
}
function has(hay, needle, what) {
  if (!String(hay).includes(needle)) {
    throw new Error(`${what}\n    looked for ${JSON.stringify(needle)}\n    in ${JSON.stringify(String(hay).slice(0, 160))}`);
  }
}

const ex = (id, n, w, sets, target = 8) =>
  ({ id, n, w, sets, unit: "reps", target, t: `3×${target}`, step: 2.5, bw: false });

/* ---------------------------------------------------------------- cases */

test("programme renders", {}, async (p) => {
  const names = await p.locator(".ex h2").allTextContents();
  ok(names.length >= 5, `expected a full day of exercises, got ${names.length}`);
  eq(await p.locator(".viewbtn").allTextContents(),
     ["Training", "Food", "Stats"], "the three views");
});

test("a set logs and survives a reload with no backend",
  { has: { db: false, sample: false, dictation: false, user: false } },
  async (p) => {
    const work = p.locator(".set:not(.warm)");
    await work.nth(0).click();
    await p.waitForTimeout(400);
    eq(await p.locator(".set.on").count(), 1, "one logged set");
    await p.waitForTimeout(800);
    await p.reload();
    await p.waitForTimeout(11500);
    eq(await p.locator(".set.on").count(), 1, "still logged after reload");
  });

test("home days swap the whole programme", {}, async (p) => {
  const gym = await p.locator(".ex h2").allTextContents();
  await p.locator(".placebtn", { hasText: "Home" }).click();
  await p.waitForTimeout(900);
  const home = await p.locator(".ex h2").allTextContents();
  ok(home.length > 0, "home day has exercises");
  ok(home.join() !== gym.join(), "home programme differs from the gym one");
  await p.locator(".placebtn", { hasText: "Gym" }).click();
  await p.waitForTimeout(900);
  eq(await p.locator(".ex h2").allTextContents(), gym, "back to the gym day");
});

test("the day's exercise list can be edited", {}, async (p) => {
  const before = await p.locator(".ex h2").allTextContents();
  await p.locator("button", { hasText: /Edit (Day|Home)/ }).click();
  await p.waitForTimeout(500);
  await p.locator(".edbtn.x").first().click();
  await p.waitForTimeout(400);
  await p.locator("button.on", { hasText: "Done" }).click();
  await p.waitForTimeout(900);
  const after = await p.locator(".ex h2").allTextContents();
  eq(after.length, before.length - 1, "one exercise fewer");
  ok(!after.includes(before[0]), `${before[0]} was removed`);
});

test("stats read a seeded history", {
  sessions: [
    { date: "__3", day: "A", finishedAt: 1, exercises: [ex("sq", "Squat", 50, [9, 9, 9])] },
    { date: "__2", day: "A", finishedAt: 1, exercises: [ex("sq", "Squat", 52.5, [8, 8, 8])] },
    { date: "__1", day: "A", finishedAt: 1, exercises: [ex("sq", "Squat", 55, [8, 8, 8])] }
  ],
  weights: [{ date: "__5", kg: 82 }, { date: "__1", kg: 80.4 }]
}, async (p) => {
  await p.locator(".viewbtn", { hasText: "Stats" }).click();
  await p.waitForTimeout(1200);
  ok(await p.locator(".panelc").count() >= 4, "stats panels rendered");
  has(await p.locator("#app").textContent(), "kg", "weights appear");
});

test("food totals and the weekly budget", {
  meals: [
    { date: "__0", time: "08:30", name: "Porridge and whey", kcal: 430, protein: 38, carbs: 52, fat: 9 },
    { date: "__0", time: "13:00", name: "Chicken and rice", kcal: 640, protein: 52, carbs: 70, fat: 14 }
  ]
}, async (p) => {
  await p.locator(".viewbtn", { hasText: "Food" }).click();
  await p.waitForTimeout(1100);
  eq(await p.locator(".kbig").textContent(), "1070", "today's calories");
  eq(await p.locator(".meal").count(), 2, "both meals listed");
});

test("a meal can be logged again", {
  meals: [{ date: "__3", time: "08:30", name: "Porridge and whey", kcal: 430, protein: 38, carbs: 52, fat: 9, portion: "60 g oats" }]
}, async (p) => {
  await p.locator(".viewbtn", { hasText: "Food" }).click();
  await p.waitForTimeout(1100);
  eq(await p.locator(".meal").count(), 0, "nothing logged today yet");
  await p.locator(".add", { hasText: "Log again" }).click();
  await p.waitForTimeout(400);
  eq(await p.locator(".optname").allTextContents(), ["Porridge and whey"], "the recent meal is offered");
  await p.locator(".opt").first().click();
  await p.waitForTimeout(700);
  eq(await p.locator(".meal").count(), 1, "logged onto today");
  eq(await p.locator(".kbig").textContent(), "430", "with its calories");
});

test("a past day backfills without running the clock", {}, async (p) => {
  await p.locator("button", { hasText: "Log another day" }).click();
  await p.waitForTimeout(400);
  const d = await p.evaluate(() => window.__daysAgo(3));
  await p.fill("#dayPick", d);
  await p.locator("button", { hasText: "Open" }).click();
  await p.waitForTimeout(1000);
  has(await p.locator(".datebar .t").textContent(), "Filling in", "the past-day banner");
  has(await p.locator("#dateLbl").textContent(), "past", "header marks it as past");
  await p.locator(".set:not(.warm)").first().click();
  await p.waitForTimeout(500);
  ok(await p.locator("#restBar").isHidden(), "no rest timer on a past day");
  eq(await p.locator("#elapsed").textContent(), "", "no session clock");
  await p.locator("button", { hasText: "Back to today" }).click();
  await p.waitForTimeout(900);
  ok(!(await p.locator("#dateLbl").textContent()).includes("past"), "back to today");
});

test("a stalled lift is called out", {
  sessions: [1, 2, 3].map((n) => ({
    date: "__" + n, day: "A", finishedAt: 1,
    exercises: [ex("sq", "Squat", 50, [9 - (3 - n), 8, 8])]
  }))
}, async (p) => {
  const notes = await p.locator(".stall").allTextContents();
  eq(notes.length, 1, "exactly one stall note");
  has(notes[0], "50 kg", "it names the weight");
});

test("spoken input becomes separate meals", {
  spoken: "I had six medjool dates, a flat white and a glass of water",
  sampleReply: {
    items: [
      { name: "Medjool dates", portion: "6", kcal: 400, protein: 2, carbs: 100, fat: 0 },
      { name: "Flat white", portion: "1 cup", kcal: 110, protein: 6, carbs: 9, fat: 6 },
      { name: "Glass of water", portion: "1", kcal: 0, protein: 0, carbs: 0, fat: 0 }
    ]
  }
}, async (p) => {
  await p.locator(".viewbtn", { hasText: "Food" }).click();
  await p.waitForTimeout(1100);
  await p.locator(".add", { hasText: "Speak" }).click();
  await p.waitForTimeout(900);
  await p.locator("button", { hasText: "Estimate" }).click();
  await p.waitForTimeout(900);
  eq(await p.locator(".meal").count(), 3, "three meals from one sentence");
  has(await p.evaluate(() => window.__lastPrompt || ""), "items", "the prompt asks for items");
});

/* ----------------------------------------------------------------- run */

const browser = await chromium.launch();
let pass = 0, fail = 0;

for (const c of cases) {
  if (only.length && !only.some((f) => c.name.includes(f))) continue;
  const page = await browser.newPage({ viewport: PHONE, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  /* Dates in a fixture are written __N, meaning N days ago, so the data stays
     relative to whenever the suite runs. */
  const fixture = JSON.parse(
    JSON.stringify(c.fixture).replace(/"__(\d+)"/g, (_, n) => {
      const d = new Date(); d.setDate(d.getDate() - Number(n));
      return JSON.stringify(new Date(d.getTime() - d.getTimezoneOffset() * 6e4)
        .toISOString().slice(0, 10));
    })
  );

  await page.addInitScript(`window.__FIXTURE = ${JSON.stringify(fixture)};`);
  await page.addInitScript(FIXTURES);

  try {
    await page.goto(PAGE);
    const offline = c.fixture.has && c.fixture.has.db === false;
    await page.waitForTimeout(offline ? 11500 : 1300);
    await c.body(page);
    if (errors.length) throw new Error("page errors: " + errors.join(" | "));
    console.log(`  ok    ${c.name}`);
    pass++;
  } catch (e) {
    console.log(`  FAIL  ${c.name}\n    ${e.message.replace(/\n/g, "\n    ")}`);
    fail++;
  }
  await page.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
