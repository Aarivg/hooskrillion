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

/* The daily shuffle runs over P in this order. Changing it (or adding a prompt anywhere but the end)
 * reshuffles every future day and invalidates scores already posted today. Append new ids at the end. */
const PROMPT_ORDER=["corner", "soc", "lib", "dine", "acap", "dorm", "venue", "school", "acc", "poe", "pres", "county", "city", "champs", "sport", "title", "greek", "uvapres", "av"];
