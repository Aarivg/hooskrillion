/* Rarity tiers. Colors match the original Krillion ladder; names are UVA-flavored. */
const TIERS=[
 {n:'Miss',p:0,c:'#4a5372',sq:'⬛',t:'Out of time. No answer, no climb.'},
 {n:'First-year',p:10,c:'#8fa3c4',sq:'⬜',t:'The answer half of Grounds says first.'},
 {n:'Tour Guide',p:30,c:'#4de3ff',sq:'🟦',t:'Solid. Straight off the admissions tour.'},
 {n:'Lawnie',p:60,c:'#ff5252',sq:'🟥',t:'Genuinely uncommon. Lawn-room worthy.'},
 {n:'Seven Society',p:85,c:'#9d7bff',sq:'🟪',t:'Real obscurity. Known only to the few.'},
 {n:'One in a Hooskrillion',p:100,c:'#ffd166',sq:'🟨',t:'Today’s hidden gem. Top of the dome.'}];
/* bank tiers 1-6 map onto Krillion's five tiers (2 and 3 share Tour Guide) */
const TMAP={1:1,2:2,3:2,4:3,5:4,6:5};
