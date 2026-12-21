/* Tiny DOM helper shared by every script. */
const $=id=>document.getElementById(id);
/* Small seeded random generator for the pixel scene (stars, ridges, trees). */
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
