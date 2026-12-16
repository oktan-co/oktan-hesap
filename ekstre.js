/* Banka ekstrelerini yapay zekâ olmadan, cihazda okur (Garanti BBVA Bonus, Akbank Axess).
   Girdi: sayfa sayfa yazı parçaları [{s:metin, x:sol, r:sağ, y:satır}] (pdf.js). Tanınmayan belgede null döner.
   Çıktı: {banka, kart, rows:[{date,c(kuruş),note,iade,tk:{i,n}|null,ilk,nakit}], borc(kuruş|null), net, tutar, stmt} */
(function(root){
const AY={ocak:1,'şubat':2,mart:3,nisan:4,'mayıs':5,haziran:6,temmuz:7,'ağustos':8,'eylül':9,ekim:10,'kasım':11,'aralık':12};
const p2=n=>String(n).padStart(2,'0');
const trIso=s=>{const m=/(\d{1,2})\s+(\S+)\s+(\d{4})/.exec(s||''),a=m&&AY[m[2].toLocaleLowerCase('tr-TR')];return a?`${m[3]}-${p2(a)}-${p2(m[1])}`:''};
const slIso=s=>s?s.split('/').reverse().join('-'):'';
const krTR=s=>Math.round(parseFloat(s.replace(/\./g,'').replace(',','.'))*100);
const krEN=s=>Math.round(parseFloat(s.replace(/,/g,''))*100);
const byLine=items=>{const m=new Map();for(const t of items){if(!m.has(t.y))m.set(t.y,[]);m.get(t.y).push(t)}return [...m.entries()].sort((a,b)=>b[0]-a[0]).map(([y,l])=>({y,l:l.sort((a,b)=>a.x-b.x)}))};
const tkOk=(i,n)=>n>1&&n<=36&&i>=1&&i<=n?{i,n}:null;
function bitir(o){o.net=o.rows.reduce((a,r)=>a+(r.iade?-r.c:r.c),0);o.tutar=o.borc!==null&&o.borc===o.net;return o}

/* ---- Garanti BBVA ---- */
function garanti(pages){const rows=[];let kart='',borc=null,all='';
  for(const items of pages)for(const {l} of byLine(items.filter(t=>t.s.trim()&&t.s.trim()!=='bosluk'))){
    const txt=l.map(t=>t.s.trim()).join(' ');all+=txt+'\n';let m;
    if((m=/SANAL KART B.*?(\d{4})\s*$/.exec(txt))){kart=m[1];continue}
    if(!kart&&(m=/^Kart Numarası .*?(\d{4})$/.exec(txt)))kart=m[1];
    if(!/^\d{1,2} \S+ \d{4}$/.test(l[0].s.trim()))continue;
    const date=trIso(l[0].s),tut=l.find(t=>t.r>545&&/^[\d.]+,\d{2}[+-]?$/.test(t.s.trim()));
    if(!date||!tut)continue; // tutarı olmayan satır: yalnızca bonus
    const note=l.filter(t=>t.x>=165&&t.x<300).map(t=>t.s.trim()).join(' ').replace(/\s+/g,' ');
    if(/ÖDEMENİZ İÇİN TEŞEKKÜR/.test(note))continue;
    const tk=/x(\d+)=[\d.,]+\s+(\d+)\.Taksit/.exec(txt);
    rows.push({date,c:krTR(tut.s),note,iade:/[+-]$/.test(tut.s.trim()),tk:tk?tkOk(+tk[2],+tk[1]):null,ilk:'',nakit:/nakit avans/i.test(note),kart})}
  if(!/garanti/i.test(all)||!/Ekstre No/.test(all))return null;
  const G='(\\d{1,2} \\S+ \\d{4})',g=r=>trIso((new RegExp(r+G).exec(all)||[])[1]);
  const b=/Dönem Borcunuz ([\d.]+,\d{2}) TL/.exec(all);if(b)borc=krTR(b[1]);
  return bitir({banka:'Garanti',rows,borc,stmt:{type:'ekstre',due:g('Son Ödeme Tarihi:? '),cut:g('Hesap Kesim Tarihi '),pcut:g('önceki hesap kesim tarihiniz '),ncut:g('sonraki hesap kesiminiz '),ndue:g('ve son ödemeniz ')}})}

/* ---- Akbank Axess ----
   PDF'in yazısı EBCDIC (1026) koduyla gelir; tabloyla çözülür. Tablo 0x40'tan başlar, boş (\u0000) = yazılmayan işaret. */
const EB=" \u00a0\u00e2\u00e4\u00e0\u00e1\u00e3\u00e5\u00e7\u00f1\u00c7.<(+!&\u00e9\u00ea\u00eb\u00e8\u00ed\u00ee\u00ef\u00ec\u00df\u011e\u0130*);^-/\u00c2\u00c4\u00c0\u00c1\u00c3\u00c5\u00c7\u00d1\u015f,%_>?\u00f8\u00c9\u00ca\u00cb\u00c8\u00cd\u00ce\u00cf\u00cc\u0131:\u00d6\u015e'=\u00dc\u00d8abcdefghi\u00ab\u00bb}`\u00a6\u00b1\u00b0jklmnopqr\u00aa\u00ba\u00e6\u00b8\u00c6\u00a4\u00b5\u00f6stuvwxyz\u00a1\u00bf]$@\u00ae\u00a2\u00a3\u00a5\u00b7\u00a9\u00a7\u00b6\u00bc\u00bd\u00be\u00ac|\u00af\u00a8\u00b4\u00d7\u00e7ABCDEFGHI\u00ad\u00f4\u00f6\u00f2\u00f3\u00f5\u011fJKLMNOPQR\u00b9\u00fb\u00fc\u00f9\u00fa\u00ff\u00fc\u00f7STUVWXYZ\u00b2\u00d4\u00d6\u00d2\u00d3\u00d50123456789\u00b3\u00db\u00dc\u00d9\u00da\u0000";
const coz=s=>{let o='';for(const c of s){const k=c.charCodeAt(0);if(k>=64&&k<256){const z=EB[k-64];if(z!=='\u0000')o+=z}}return o};
/* Akbank taksitte ilk alışverişin tarihini yazar; taksiti bu ekstrenin dönemindeki ayına taşır */
function taksitTarihi(d,bas,son){const [y,m,g]=d.split('-').map(Number);
  for(let k=1;k<=36;k++){const ay=new Date(Date.UTC(y,m-1+k,1)),yy=ay.getUTCFullYear(),mm=ay.getUTCMonth(),n=`${yy}-${p2(mm+1)}-${p2(Math.min(g,new Date(Date.UTC(yy,mm+1,0)).getUTCDate()))}`;
    if(n>=bas)return n<=son?n:bas}
  return d}
/* Yurt içi: 24 harf işyeri + şehir + TR; yurt dışı: 23 harf + şehir + ülke. Şehri atar. */
function akNot(s){const m=/\s(TR|TUR|[A-Z]{3})\s*(\(orijinal.*)?$/.exec(s);
  if(m&&s.length>26)s=s.slice(0,/^TU?R$/.test(m[1])?24:23);
  return s.replace(/\(orijinal.*$/,'').replace(/\s+/g,' ').trim()}
function akbank(pages){const rows=[];let all='',borc=null,kart='';
  const metin=a=>a.map(t=>t.s).join('');
  for(const raw of pages){const it=raw.map(t=>({...t,s:coz(t.s)})).filter(t=>t.s).sort((a,b)=>a.x-b.x);
    for(const {y,l} of byLine(it)){const txt=metin(l);all+=txt+'\n';
      const d=/^(\d{2}\/\d{2}\/\d{4})/.exec(metin(l.filter(t=>t.x>=50&&t.x<100)).trim());if(!d)continue;
      // tutar aynı satırda ya da 1-2 punto altında yazılır
      const t=/^([\d,]+\.\d{2})(\(-\))?$/.exec(metin(it.filter(q=>q.y<=y&&q.y>=y-3&&q.x>=425&&q.r<466)).replace(/\s/g,''));if(!t)continue;
      const ad=metin(l.filter(q=>q.x>=100&&q.x<425));
      if(/demeniz için te/i.test(ad))continue;
      const tk=/(\d+)\/(\d+)\.taksit/.exec(ad);
      rows.push({date:slIso(d[1]),c:krEN(t[1]),note:akNot(ad.replace(/\s*\([\d,.]+ TL\).*$/,'').replace(/\s*\d+\/\d+\.taksit.*$/,'')),iade:!!t[2],tk:tk?tkOk(+tk[2],+tk[1]):null,ilk:'',nakit:/nakit avans/i.test(ad)})}}
  if(!/Akbank/.test(all)||!/Hesap Özeti/.test(all))return null;
  const g=r=>slIso((new RegExp(r+'\\s*(\\d{2}/\\d{2}/\\d{4})').exec(all)||[])[1]);
  const b=/Dönem Borcu\s*([\d,]+\.\d{2})/.exec(all);if(b)borc=krEN(b[1]);
  kart=(/\d{4} \d{2}\*\* \*{4} (\d{4})/.exec(all)||[])[1]||'';
  const bas=g('Ekstre Dönemi'),son=g('Ekstre Dönemi\\s*\\d{2}/\\d{2}/\\d{4}\\s*-');
  for(const r of rows){r.kart=kart;if(r.tk&&bas&&son&&r.date<bas){r.ilk=r.date;r.date=taksitTarihi(r.date,bas,son)}}
  return bitir({banka:'Akbank',rows,borc,stmt:{type:'ekstre',due:g('Son Ödeme Tarihi :'),cut:son,pcut:'',ncut:g('Sonraki Hesap Kesim Tarihi'),ndue:g('Sonraki Son Ödeme Tarihi')}})}

function oku(pages){for(const f of [garanti,akbank]){const o=f(pages);if(o&&o.rows.length)return o}return null}

/* ---- Kategori: önce senin eski kayıtların, sonra bilinen işyeri sözcükleri ---- */
const GENEL=new Set('antalya serik belek kepez kemer manavgat alanya muratpasa istanbul ankara izmir merkez sube ticaret tic san sanayi ltd sti limited anonim turizm hizmetleri hizmetle magazacilik cad caddesi iyzico hepsipay moneypay paycell odeal param google com www net tr ve ile otel sok'.split(' '));
const sade=s=>String(s||'').toLocaleLowerCase('tr-TR').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c');
const soz=s=>[...new Set(sade(s).split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!/^\d+$/.test(w)&&!GENEL.has(w)))];
const KURAL=[[/nakit avans/,'Nakit avans'],[/trendyol|hepsibu|amazon|pttavm|idefix|n11|ciceksepeti/,'Online alışveriş'],[/petrol|akaryakit|opet|shell|petlas|aytemiz|\bbp\b|helpet/,'Yakıt'],[/eczane/,'Eczane / İlaç'],
 [/tuvturk|oto servis|lastik/,'Araç bakım / Servis'],[/elektr|\bck akdeniz/,'Elektrik faturası'],[/antalya su\b|\basat\b/,'Su faturası'],[/enerya|dogalgaz/,'Doğalgaz faturası'],[/turknet|superonline|ttnet/,'İnternet'],[/turkcell|vodafone|tt mobil|iletisim/,'Telefon / GSM'],
 [/netflix|spotify|youtube|google \*|google workspace|anthropic|openai|icloud|apple com/,'Abonelikler (Netflix vb.)'],[/gratis|watsons|rossmann/,'Kozmetik'],[/teknosa|mediamarkt|vatan bilg/,'Elektronik'],[/otel|termal/,'Tatil / Seyahat'],
 [/durum|kebap|pizza|cafe|kahve|restoran|restaurant|lokanta|pastan|burger|doner/,'Restoran / Kafe'],[/migros|\ba101\b|\bbim\b|\bsok market|\bfile\b|carrefour|metro gros|market|kuruyemis|sucuk/,'Market'],[/lcw|waikiki|colin|pullandbear|defacto|koton|zara|mavi jeans/,'Giyim'],[/petlebi|veteriner/,'Evcil hayvan']];
/* past: [{note,cat,date}] (kategorisi kullanılabilir olanlar); cats: geçerli kategoriler */
function kategori(past,cats){const tam=new Map(),sz=new Map(),ok=new Set(cats);
  for(const p of [...past].sort((a,b)=>String(a.date).localeCompare(String(b.date)))){if(!ok.has(p.cat)||!p.note||p.cat==='Diğer')continue;
    tam.set(sade(p.note).replace(/\s+/g,' ').trim(),p.cat);
    for(const w of soz(p.note)){if(!sz.has(w))sz.set(w,new Map());const m=sz.get(w);m.set(p.cat,(m.get(p.cat)||0)+1)}}
  return note=>{const k=sade(note).replace(/\s+/g,' ').trim();if(tam.has(k))return tam.get(k);
    const oy=new Map();for(const w of soz(note)){const m=sz.get(w);if(!m)continue;const top=[...m.values()].reduce((a,b)=>a+b,0);for(const [c,n] of m)if(n/top>=.6)oy.set(c,(oy.get(c)||0)+n/top)}
    if(oy.size)return [...oy].sort((a,b)=>b[1]-a[1])[0][0];
    for(const [re,c] of KURAL)if(re.test(k)&&ok.has(c))return c;
    return 'Diğer'}}

/* ---- Ekstre ile kayıtları karşılaştır ----
   bank: oku().rows · app: [{id,date,c(kuruş, iade eksi),note,ic(dönemde mi),virt}]
   Dönüş: {tutan, eksik:[bank], fazla:[{a,neden}], tarih:[{a,b}], tutar:[{a,b}]}. eksik+fazla+tarih+tutar giderilince dönem toplamı ekstreye eşit olur. */
function karsilastir(bank,app){
  const gun=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/864e5,B=bank.map(r=>({r,c:r.iade?-r.c:r.c,w:soz(r.note),a:null})),A=app.map(a=>({a,w:soz(a.note),b:null}));
  const benzer=(x,y)=>x.w.some(p=>y.w.some(q=>p===q||(p.length>=4&&q.length>=4&&(p.startsWith(q)||q.startsWith(p)))));
  const al=[];for(const b of B)for(const a of A){if(a.a.c!==b.c)continue;const g=gun(a.a.date,b.r.date),bz=benzer(a,b),ilk=!!b.r.ilk&&a.a.date===b.r.ilk;
    if(a.a.virt&&a.a.tk&&b.r.tk&&(a.a.tk.i!==b.r.tk.i||a.a.tk.n!==b.r.tk.n))continue;
    if(a.a.ic?g>31:!(ilk||g<=3||(bz&&g<=31)))continue;if(!a.a.ic&&a.a.virt)continue;
    al.push({a,b,p:(ilk?3:g)+(bz?0:4)+(a.a.ic?0:6)+(a.a.virt?.5:0)})}
  for(const {a,b} of al.sort((x,y)=>x.p-y.p))if(!a.b&&!b.a){a.b=b;b.a=a}
  const tarih=A.filter(a=>a.b&&!a.a.ic).map(a=>({a:a.a,b:a.b.r}));let tutan=A.filter(a=>a.b&&a.a.ic).length;
  let bos=B.filter(b=>!b.a),kal=A.filter(a=>!a.b&&a.a.ic);
  /* bankada birkaç satır, sende tek toplam */
  const tl=c=>(Math.abs(c)/100).toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2}),gn=d=>d.slice(8)+'.'+d.slice(5,7);
  const parca=(a,L)=>{const z=L.filter(b=>b.c*a.a.c>0&&gun(b.r.date,a.a.date)<=3&&benzer(a,b));
    for(let i=0;i<z.length;i++)for(let j=i+1;j<z.length;j++){if(z[i].c+z[j].c===a.a.c)return [z[i],z[j]];for(let k=j+1;k<z.length;k++)if(z[i].c+z[j].c+z[k].c===a.a.c)return [z[i],z[j],z[k]]}return null};
  for(const a of kal){const p=parca(a,bos);if(p){p.forEach(b=>b.a=a);a.b=p[0];tutan++;bos=bos.filter(b=>!b.a)}}
  kal=kal.filter(a=>!a.b);
  const fazla=[];
  for(const a of kal){const p=parca(a,B.filter(b=>b.a));if(p){a.son='Zaten var: '+p.map(b=>tl(b.c)).join(' + ');continue}
    const e=B.find(b=>b.a&&b.c===a.a.c&&gun(b.r.date,a.a.date)<=31);if(e)a.son='Aynı tutar '+gn(e.a.a.date)+' tarihinde de var'}
  const tutar=[],ad=[];for(const a of kal){if(a.son||a.a.virt)continue;for(const b of bos){const o=a.a.c/b.c,g=gun(a.a.date,b.r.date);if(o>.5&&o<2&&g<=5&&benzer(a,b))ad.push({a,b,p:g+Math.abs(1-o)*5})}}
  for(const {a,b} of ad.sort((x,y)=>x.p-y.p))if(!a.b&&!b.a){a.b=b;b.a=a;tutar.push({a:a.a,b:b.r})}
  const ser=new Set(tarih.map(t=>t.a.id)); // tarihi düzelince kendiliğinden kalkacak sanal taksitler
  for(const a of kal)if(!a.b&&!(a.a.virt&&ser.has(a.a.src)))fazla.push({a:a.a,neden:a.son||''});
  return {tutan,eksik:B.filter(b=>!b.a).map(b=>b.r),fazla,tarih,tutar}}

const E={oku,karsilastir,kategori,coz,_tablo:EB};
if(typeof module!=='undefined'&&module.exports)module.exports=E;else root.EKSTRE=E;
})(typeof window!=='undefined'?window:globalThis);
