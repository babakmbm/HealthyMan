/* Copy this file to src/config.js and edit it. config.js is untracked, so your
   own numbers never reach the repository. Every field is optional; the app
   falls back to the defaults shown here. */
window.GYMLOG_CONFIG = {
  /* Link shown in the footer, e.g. a spreadsheet you sync the log into.
     Leave empty and the link is not rendered at all. */
  sheet: "",

  /* Daily macro targets, and the weekly calorie budget the Food tab tracks
     against. Weekly rather than daily is deliberate: a skipped lunch on
     Tuesday is not a failure if the week lands where you wanted it. */
  food: { kcal: 2000, protein: 160, carbs: 195, fat: 65, week: 14000 },

  /* Which training day each weekday opens on. 0 = Sunday. Days not listed
     open on the first day of the rotation. */
  /* Overrides the one-line rule shown at the top of a training day. Use it
     for anything personal — an injury you are working around, a machine your
     gym does not have — so the programme in src/ stays generic.
     Keys: A, C, B (gym) and HA, HB, HC (home). */
  rules: {},

  schedule: {
    gym:  { 1: "A", 2: "C", 4: "B" },
    home: { 1: "HA", 2: "HB", 4: "HC" }
  }
};
