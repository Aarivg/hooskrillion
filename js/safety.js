/* Player-name safety: cleaning, profanity and slur filter, link/phone blocking, reserved names.
 * Names are checked when entered and again whenever anyone's name is displayed. */
const SAFE={
  // squash leetspeak, accents, separators and repeats so "F.u_c-k" and "fvvck"-style tricks read plainly
  squash(s){return s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[0@4]/g,m=>({'0':'o','@':'a','4':'a'})[m]).replace(/[1!|]/g,'i').replace(/3/g,'e').replace(/[5$]/g,'s').replace(/7/g,'t').replace(/[^a-z]/g,'').replace(/(.)\1+/g,'$1')},
  // blocked anywhere inside a name
  hard:['fuck','fuk','fvck','phuck','fck','fuq','shit','cunt','nigg','niga','kike','chink','wetback','tranny','whore','slut','retard','molest','incest','dildo','jizz','penis','vagina','pussy','porn','bitch','bastard','twat','nazi','hitler','suicide','killyourself'],
  // blocked only as a whole word, so ordinary names and words that merely contain one (grape, therapist) are fine
  soft:['ass','arse','hoe','fag','cum','sex','anal','cock','dick','rape','rapist','spic','tits','tit','boob','boobs','coon','dyke','pedo','wank','kys','heil','crap','piss','damn','gook','homo','nuts'],
  // social handles and self-promotion, blocked as whole words ("@" is already outside the allowed characters)
  promo:['instagram','insta','ig','tiktok','snapchat','snap','sc','twitter','youtube','yt','venmo','cashapp','onlyfans','discord','telegram','whatsapp','twitch','linkedin','facebook','fb','follow','followme','subscribe','dm','dms'],
  reserved:['admin','administrator','moderator','mod','official','staff','system','support','uva','hooskrillion','krillion','berkrillion','claude','anthropic','honorcommittee'],
  clean(raw){return String(raw||'').normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'').replace(/\s+/g,' ').trim()},
  check(raw){
    const n=SAFE.clean(raw);
    if(!n)return{ok:true,name:''};
    if(n.length<2||n.length>20)return{ok:false,why:'Names are 2 to 20 characters.'};
    if(!/^[\p{L}\p{N} .'_\-]+$/u.test(n))return{ok:false,why:'Use letters, numbers, spaces and . \' _ - only.'};
    if(/https?|www\.|\.(com|net|org|io|gg|edu|xyz|ly|co)\b/i.test(n)||n.replace(/\D/g,'').length>=7)return{ok:false,why:'No links or phone numbers.'};
    const sq=SAFE.squash(n),words=n.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(SAFE.squash);
    const H=SAFE.hard.map(SAFE.squash),Sf=SAFE.soft.map(SAFE.squash),R=SAFE.reserved.map(SAFE.squash);
    if(/k\W*k\W*k/i.test(n)||H.some(w=>sq.includes(w))||words.some(w=>Sf.includes(w)||Sf.includes(w.replace(/s$/,''))))return{ok:false,why:'That name isn’t allowed. Pick another, or leave it blank.'};
    const PR=SAFE.promo.map(SAFE.squash),joined=n.toLowerCase().replace(/[^a-z]/g,'');
    if(words.some(w=>PR.includes(w))||/instagram|tiktok|snapchat|onlyfans|youtube|twitter/.test(joined))return{ok:false,why:'No social handles or ads in names. Pick another, or leave it blank.'};
    const RW=['admin','administrator','moderator','oficial','staf','system','suport','anthropic','claude'];
    if(R.includes(sq)||words.some(w=>RW.includes(w)))return{ok:false,why:'That name is reserved. Pick another.'};
    return{ok:true,name:n};
  },
  display(raw){const r=SAFE.check(raw);return r.ok&&r.name?r.name:'Anonymous Hoo'}
};
