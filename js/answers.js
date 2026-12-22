/* Answer bank format
 *
 * Each prompt is one row of the server's bank:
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

/* The real bank is not in this repo. It lives in the game's Cloudflare database (table `bank`, ordered
 * by `pos`), and the server loads it with setBank(). Never reorder or remove a prompt: saved days refer
 * to prompts by id, and launch day was shuffled over the first 19 in bank order. Append new ones. */
