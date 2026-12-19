// Dapple colour logic: the nature palette, the daily colour, and CIEDE2000 colour matching.
const SP=[3,4,5,6],SU=[6,7,8,9],AU=[9,10,11,12],WB=[10,11,12,1,2];
const P=[
['rosehip','Rosehip','#B5302A','red','Hedgerow berries, wild roses gone to seed.',[8,9,10,11,12]],
['holly-berry','Holly Berry','#A8141C','red','Look for holly in parks and churchyards.',WB],
['poppy','Poppy','#D7322A','red','Field edges, verges and wildflower strips.',[5,6,7,8]],
['robin-breast','Robin Breast','#C8552E','red','A robin, a red door, a berry. Anything that glows warm.'],
['red-maple','Red Maple','#9E2B25','red','Autumn leaves on acers and maples.',AU],
['brick-moss','Lichen Rust','#A4462C','red','Old walls, rusted gates, lichen on stone.'],
['fox','Fox','#C9661F','orange','Bracken, a fox, or fallen beech leaves.'],
['marigold','Marigold','#E98A15','orange','Garden borders and window boxes.',SU],
['pumpkin','Pumpkin','#D9731E','orange','Autumn leaves, squashes at the market, sunset.',AU],
['sea-buckthorn','Sea Buckthorn','#E08A2E','orange','Berries, rosehips, orange fungi on logs.',[8,9,10,11]],
['ember-sky','Ember Sky','#F0954A','orange','Catch the sky at sunrise or sunset.'],
['buttercup','Buttercup','#F2C318','yellow','Meadows, lawns and damp grassland.',[4,5,6,7,8]],
['daffodil','Daffodil','#F7D52B','yellow','Parks and verges in early spring.',[2,3,4]],
['gorse','Gorse','#E9B713','yellow','Heaths and commons; gorse flowers almost all year.'],
['lichen-gold','Lichen Gold','#D4A72C','yellow','Look closely at old walls, roofs and gravestones.'],
['birch-gold','Birch Gold','#D9B23A','yellow','Turning birch and ginkgo leaves.',AU],
['primrose','Primrose','#F3E38B','yellow','Woodland edges and banks.',[2,3,4,5]],
['moss','Moss','#5E7B2C','green','Tree trunks, walls, the shady side of anything.'],
['fern','Fern','#4F8A3B','green','Woodland floors and damp corners.'],
['new-leaf','New Leaf','#8DBF45','green','Fresh growth, catching the light.',SP],
['ivy','Ivy','#2E5130','green','Fences, walls and climbing trunks.'],
['lichen-sage','Sage Lichen','#9AAA86','green','Pale crusts on branches and stones.'],
['pine','Pine','#24433A','green','Conifers, yew hedges, holly leaves.'],
['lime-moss','Lime Moss','#A3B43A','green','Bright moss after rain.'],
['sky','Open Sky','#7FB2DE','blue','Look up. Wait for a gap in the clouds.'],
['bluebell','Bluebell','#5D6FBF','blue','Ancient woodland in late spring.',[4,5]],
['forget-me-not','Forget-me-not','#7EA7E3','blue','Tiny flowers in borders and damp spots.',[4,5,6,7]],
['river','River','#4E7487','blue','Water reflecting the sky: a pond, puddle or canal.'],
['dusk','Dusk','#3E5A8A','blue','The sky just after sunset.'],
['spruce-blue','Blue Spruce','#6E8E9C','blue','Blue-grey conifers, eucalyptus, some succulents.'],
['sloe','Sloe','#3C4A73','blue','Blackthorn berries with their dusty bloom.',[9,10,11]],
['heather','Heather','#9A5C9E','purple','Heaths, moors and garden rockeries.',[7,8,9,10]],
['lavender','Lavender','#A78BC9','purple','Gardens, borders and sunny walls.',[6,7,8]],
['blackberry','Bramble','#3F2A45','purple','Blackberries, elderberries and dark leaves.',[8,9,10]],
['crocus','Crocus','#8E6CC0','purple','Lawns and parks at the end of winter.',[2,3]],
['violet','Violet','#6D4C9A','purple','Low flowers on banks; also red cabbage at the market.'],
['blossom','Blossom','#F2B8C6','pink','Cherry and apple trees.',[3,4,5]],
['foxglove','Foxglove','#C9548D','pink','Woodland clearings and shady gardens.',[6,7]],
['campion','Campion','#D96A9B','pink','Hedgerows and woodland edges.',[5,6,7,8]],
['winter-sky-pink','Winter Glow','#E8A6A0','pink','A pink sky on a cold evening.'],
['cyclamen','Cyclamen','#D0457A','pink','Winter pots, window boxes and garden beds.',[10,11,12,1,2,3]],
['oak-bark','Oak Bark','#5B4636','brown','Any old tree trunk, up close.'],
['conker','Conker','#7A3A17','brown','Under horse chestnut trees.',[9,10,11]],
['acorn','Acorn','#8C6A3B','brown','Under oaks; also pine cones and seed heads.'],
['peat','Peat','#3E2E22','brown','Wet soil, a flowerbed, a muddy path.'],
['dry-grass','Dry Grass','#BFA470','brown','Long grass, reeds and dried seed heads.'],
['fallen-leaf','Fallen Leaf','#9C6B35','brown','The leaf litter underfoot.',[10,11,12,1]],
['frost','Frost','#E6ECEF','white','Frosted grass, a car roof, a cold morning.',[11,12,1,2]],
['daisy','Daisy','#F4F2EA','white','Lawns and parks; daisies flower most of the year.'],
['cloud','Cloud','#EEF0F2','white','Look up and find a bright cloud.'],
['snowdrop','Snowdrop','#F1F4EE','white','Churchyards and woodland in late winter.',[1,2,3]],
['birch-bark','Birch Bark','#E5E1D8','white','Silver birch trunks.'],
['storm','Storm','#6F7880','grey','Heavy clouds rolling in.'],
['river-stone','River Stone','#8E8B84','grey','Pebbles, kerbs, old stone walls.'],
['heron','Heron','#A3A8AA','grey','A heron, a pigeon, a weathered fence post.'],
['fog','Fog','#C4C8C8','grey','A misty morning or a pale sky.'],
].map(([id,name,hex,family,hint,months])=>({id,name,hex,family,hint,months}));
const FAM=['red','orange','yellow','green','blue','purple','pink','brown','white','grey'];
const FLAB={red:'Reds',orange:'Oranges',yellow:'Yellows',green:'Greens',blue:'Blues',purple:'Purples',pink:'Pinks',brown:'Browns',white:'Whites',grey:'Greys'};
const FSW={red:'#B5302A',orange:'#D9731E',yellow:'#F2C318',green:'#4F8A3B',blue:'#5D7FB8',purple:'#8E6CC0',pink:'#D96A9B',brown:'#7A5A3A',white:'#ECEAE3',grey:'#8E8B84'};

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const keyOf=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const inSeason=(c,m)=>!c.months||c.months.includes(m);

// Same colour for everyone on the same date. Never the same family two days running,
// and never a colour that has appeared in the last 21 days.
const mixh=h=>{h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return h>>>0};
const memo=new Map();
function colourFor(key){
  if(memo.has(key))return memo.get(key);
  const [y,m,d]=key.split('-').map(Number),target=new Date(y,m-1,d);
  let cur=new Date(2026,0,1);const recent=[];let prev;
  while(cur<=target){
    const k=keyOf(cur);let c=memo.get(k);
    if(!c){const mo=cur.getMonth()+1,season=P.filter(x=>inSeason(x,mo));
      let opts=season.filter(x=>x.family!==prev?.family&&!recent.includes(x.id));
      if(!opts.length)opts=season.filter(x=>x.family!==prev?.family);
      c=opts[mixh(hash('dapple:'+k))%opts.length];memo.set(k,c)}
    recent.push(c.id);if(recent.length>21)recent.shift();
    prev=c;cur=new Date(cur.getFullYear(),cur.getMonth(),cur.getDate()+1);
  }
  return prev||P[mixh(hash(key))%P.length];
}

// ---------- colour maths: CIELAB and CIEDE2000 ----------
const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const rgbHex=a=>'#'+a.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();
const lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4};
function lab([r,g,b]){const R=lin(r),G=lin(g),B=lin(b);const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
  const x=f((R*.4124564+G*.3575761+B*.1804375)/.95047),y=f(R*.2126729+G*.7151522+B*.072175),z=f((R*.0193339+G*.119192+B*.9503041)/1.08883);
  return[116*y-16,500*(x-y),200*(y-z)]}
const D=180/Math.PI,Rd=Math.PI/180;
function de([L1,a1,b1],[L2,a2,b2]){
  const C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),Cb=(C1+C2)/2,G=.5*(1-Math.sqrt(Cb**7/(Cb**7+25**7)));
  const a1p=(1+G)*a1,a2p=(1+G)*a2,C1p=Math.hypot(a1p,b1),C2p=Math.hypot(a2p,b2);
  const hh=(a,b)=>{if(!a&&!b)return 0;const v=Math.atan2(b,a)*D;return v>=0?v:v+360};
  const h1=hh(a1p,b1),h2=hh(a2p,b2),dL=L2-L1,dC=C2p-C1p;let dh=0;
  if(C1p*C2p){dh=h2-h1;if(dh>180)dh-=360;else if(dh<-180)dh+=360}
  const dH=2*Math.sqrt(C1p*C2p)*Math.sin(dh/2*Rd),Lb=(L1+L2)/2,Cbp=(C1p+C2p)/2;let hb=h1+h2;
  if(C1p*C2p){hb=Math.abs(h1-h2)<=180?(h1+h2)/2:(h1+h2<360?(h1+h2+360)/2:(h1+h2-360)/2)}
  const T=1-.17*Math.cos((hb-30)*Rd)+.24*Math.cos(2*hb*Rd)+.32*Math.cos((3*hb+6)*Rd)-.2*Math.cos((4*hb-63)*Rd);
  const dT=30*Math.exp(-(((hb-275)/25)**2)),Rc=2*Math.sqrt(Cbp**7/(Cbp**7+25**7));
  const Sl=1+.015*(Lb-50)**2/Math.sqrt(20+(Lb-50)**2),Sc=1+.045*Cbp,Sh=1+.015*Cbp*T,Rt=-Math.sin(2*dT*Rd)*Rc;
  return Math.sqrt((dL/Sl)**2+(dC/Sc)**2+(dH/Sh)**2+Rt*(dC/Sc)*(dH/Sh))}
function match(px,target,minCov=0.04){
  const t=lab(hexRgb(target)),cache=new Map(),bk=new Map();let n=0,hit=0,best=1e9,bestRgb=[0,0,0];
  for(let i=0;i+3<px.length;i+=4){const r=px[i],g=px[i+1],b=px[i+2];n++;
    const k=(r>>3)<<10|(g>>3)<<5|b>>3;let l=cache.get(k);if(!l){l=lab([(r&248)+4,(g&248)+4,(b&248)+4]);cache.set(k,l)}
    const d=de(l,t);if(d<=16)hit++;if(d<best){best=d;bestRgb=[r,g,b]}
    const q=(r>>5)<<6|(g>>5)<<3|b>>5,o=bk.get(q)||{n:0,r:0,g:0,b:0};o.n++;o.r+=r;o.g+=g;o.b+=b;bk.set(q,o)}
  const palette=[...bk.values()].sort((a,b)=>b.n-a.n).slice(0,5).map(o=>rgbHex([o.r/o.n,o.g/o.n,o.b/o.n]));
  const coverage=n?hit/n:0;return{coverage,closest:rgbHex(bestRgb),palette,matched:coverage>=minCov}}

const textOn=h=>{const[r,g,b]=hexRgb(h);return(.299*r+.587*g+.114*b)/255>.62?'#1F3A2B':'#FFFFFF'};
const mix=(h,w,t)=>rgbHex(hexRgb(h).map((v,i)=>v+(hexRgb(w)[i]-v)*t));



// ---------- the daily drop, day number and scoring ----------
// Each day's colour drops at the same surprise time for everyone, between 09:00 and 14:59 UK time,
// so there is daylight left to find it even in winter.
function dropTime(key){const n=mixh(hash('dapple:drop:'+key))%(6*60);return{h:9+Math.floor(n/60),m:n%60}}
function dropDate(key){const[y,mo,d]=key.split('-').map(Number),t=dropTime(key);return new Date(y,mo-1,d,t.h,t.m)}
// Dapple #1 is 15 December 2026, the day it went live.
function dayNumber(key){const[y,m,d]=key.split('-').map(Number);return Math.round((Date.UTC(y,m-1,d)-Date.UTC(2026,11,15))/864e5)+1}
// The target circle sits in the middle of the photo: its radius is 20% of the photo's width.
// A find counts when 35% of the circle is the day's colour. Score: 35% scores 60, 85% or more scores 100.
const CIRCLE_R=0.2, CIRCLE_MIN=0.35;
function circlePixels(px,w,h){const cx=w/2,cy=h/2,r=CIRCLE_R*w,out=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++){if((x+.5-cx)**2+(y+.5-cy)**2<=r*r){const i=(y*w+x)*4;out.push(px[i],px[i+1],px[i+2],255)}}return out}
function matchScore(coverage){const c=+coverage||0;if(c>=CIRCLE_MIN)return Math.min(100,Math.round(60+40*Math.sqrt(Math.min(1,(c-CIRCLE_MIN)/0.5))));return Math.max(1,Math.round(c/CIRCLE_MIN*59))}
const QUICK_MINUTES=30;
const FEMOJI={red:'🟥',orange:'🟧',yellow:'🟨',green:'🟩',blue:'🟦',purple:'🟪',pink:'🩷',brown:'🟫',white:'⬜',grey:'🩶'};
const colourById=id=>P.find(p=>p.id===id)||P[0];
export {P,FAM,FLAB,FSW,esc,keyOf,colourFor,colourById,match,textOn,mix,hexRgb,dropTime,dropDate,dayNumber,matchScore,QUICK_MINUTES,FEMOJI,CIRCLE_R,CIRCLE_MIN,circlePixels};
