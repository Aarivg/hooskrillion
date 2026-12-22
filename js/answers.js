/* Answer bank format
 *
 * Each prompt lives in js/data/*.js and is pushed onto P:
 *   {id, q, strip, a, tight?, no?}
 *   id     stable key. Saved scores reference it, so never rename one.
 *   q      the prompt text players see.
 *   strip  filler words ignored when matching ("hall", "the", ...).
 *   a      "Answer|tier|alias|alias;Answer|tier;..."
 *          tier 1 = most common ... 5 = deepest, 6 = the single daily gem (exactly one per prompt).
 *          TMAP in tiers.js folds these onto the five displayed tiers.
 *   tight  stricter autocorrect for lists of near-identical names (Greek letters).
 *   no     inputs that must never match (e.g. "virginia" for the ACC prompt).
 */
const P=[];

/* P is kept in this order. Launch day (Dec 21 2026) was shuffled over the first 19 only, so never
 * reorder or remove those; append new ids at the end. Later days are picked by the server and saved,
 * so adding prompts never changes a day that has already started. */
const PROMPT_ORDER=["corner", "soc", "lib", "dine", "acap", "dorm", "venue", "school", "acc", "poe", "pres", "county", "city", "champs", "sport", "title", "greek", "uvapres", "av",
  "vapub", "vapriv", "river", "vapark", "hwy", "preshome", "hoopcoach", "fbcoach", "major", "albe", "bldg", "gov", "nba", "street", "border", "dmb", "dmbm", "honor", "pubivy", "vanick", "symbol", "orig", "t19", "region", "signers", "capital", "soccer", "ski", "nps", "tribe", "lake", "tomb", "skyline", "tcoach"];
