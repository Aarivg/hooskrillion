// A made-up answer bank for tests and local development. None of these are real game answers: the real
// bank lives in the Cloudflare database (and in a git-ignored private/bank.json on the owner's machine).
const special = [
  { id: 'cafe', q: 'Name a café on Sample Street', strip: ['cafe', 'the'],
    a: 'Lemon Leaf|1|lemonleaf;Bagel Barn|2|bagels;The White Kettle|3;Pizza Plaza|3;Pizza Palace|4;Blue Moon Diner|5;Copper Spoon|6' },
  { id: 'books', q: 'Name a sample novel', strip: ['the'],
    a: 'The Fall of the Tower of Ashton|1;The Tell-Tale Lantern|1;Annabel Grey|3;The Gold Kettle|4;Morella Vale|6' },
  { id: 'halls', q: 'Name a sample hall', strip: ['hall'],
    a: 'Hall 7|1|seven;Hall 17|2;Hall 71|3;North Tower|3;North Field|4;Hall 1|6' },
  { id: 'greek', q: 'Name a sample society', strip: ['society'], tight: true,
    a: 'Alpha Beta|1|ab;Alpha Delta|2;Beta Delta|3;Gamma Delta|4;Sigma Rho|5;Sigma Tau|6' },
  { id: 'rivals', q: 'Name a sample rival', strip: ['university'], no: ['home', 'us'],
    a: 'Away State|1|aways;Rival Tech|2|techies;Far College|6' },
];
const filler = Array.from({ length: 22 }, (_, k) => ({
  id: `s${k + 1}`, q: `Name sample thing number ${k + 1}`, strip: [],
  a: ['Aster', 'Birch', 'Cedar', 'Dahlia', 'Elm', 'Fern', 'Gorse'].map((w, j) => `${w} ${k + 1}|${[1, 1, 2, 3, 4, 5, 6][j]}`).join(';'),
}));
export const SAMPLE_BANK = [...special, ...filler];
