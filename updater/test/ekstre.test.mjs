import {test} from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const E=createRequire(import.meta.url)('../../ekstre.js');
const t=(s,x,r,y)=>({s,x,r,y});
// uydurma verilerle Garanti düzeni
const G=[[t('Kart Numarası',36,88,696),t('5400 00** **** 1111',184,254,696),t('Hesap Kesim Tarihi',36,106,668),t('11 Aralık 2026',203,254,668),t('Son Ödeme Tarihi',36,104,659),t('21 Aralık 2026',201,254,659),t('Dönem Borcunuz',36,98,650),t('1.150,00 TL',203,254,650),
 t('20 Kasım 2026',105,152,478),t('ÖDEMENİZ İÇİN TEŞEKKÜR EDERİZ',170,290,478),t('500,00+',517,553,478),t('02 Aralık 2026',105,150,470),t('BONUS KAMPANYASI',170,279,470),t('350,00',424,445,470),
 t('18 Kasım 2026',105,152,299),t('ÖRNEK MAĞAZA',170,233,299),t('500,00x3=1.500,00 1.Taksit',303,396,299),t('1,50',431,445,299),t('500,00',525,553,299),
 t('19 Kasım 2026',105,152,290),t('ÖRNEK MARKET',170,233,290),t('750,00',525,553,290),t('19 Kasım 2026',105,152,282),t('ÖRNEK MARKET',170,233,282),t('100,00+',521,553,282)],
 [t('Garanti BBVA',36,90,20),t('Ekstre No : 1',436,546,28)]];
test('Garanti: bonus ve ödeme alınmaz, taksit/iade/toplam doğru',()=>{const o=E.oku(G);assert.equal(o.banka,'Garanti');assert.equal(o.rows.length,3);assert.deepEqual(o.rows[0].tk,{i:1,n:3});assert.equal(o.rows[2].iade,true);assert.equal(o.net,115000);assert.equal(o.tutar,true);assert.equal(o.stmt.due,'2026-12-21')});
test('Garanti: toplam tutmazsa işaretlenir',()=>{const g=structuredClone(G);g[0]=g[0].filter(x=>x.s!=='750,00');assert.equal(E.oku(g).tutar,false)});
const kod=s=>[...s].map(c=>{const i=E._tablo.indexOf(c);if(i<0)throw new Error(c);return String.fromCharCode(i+64)}).join('');
test('Akbank: kod çözülür, taksit kendi ayına taşınır',()=>{const k=(s,x,r,y)=>t(kod(s),x,r,y);
 const o=E.oku([[k('Hesap Özeti Akbank',300,400,756),k('Dönem Borcu',42,90,713),k('1,100.50 TL',217,257,713),k('Son Ödeme Tarihi :  21/12/2026',351,486,644),k('Ekstre Dönemi',42,90,683),k('11/11/2026-11/12/2026',181,257,683),
  k('31/08/2026',56,93,468),k('ORNEK.COM (9,000.00 TL) 9/4.taksit ',104,300,468),k('1,000.50',427,456,468),k('14/11/2026',56,93,360),k('ORNEK MARKET            ANTALYA      TR',104,424,360),k('100.00',433,456,359)]]);
 assert.equal(o.banka,'Akbank');assert.equal(o.rows[0].date,'2026-11-30');assert.equal(o.rows[0].ilk,'2026-08-31');assert.deepEqual(o.rows[0].tk,{i:4,n:9});assert.equal(o.rows[1].note,'ORNEK MARKET');assert.equal(o.tutar,true)});
test('Tanınmayan belge null',()=>assert.equal(E.oku([[t('Başka banka',1,2,3)]]),null));
test('Kategori eski kayıttan gelir',()=>{const k=E.kategori([{note:'KEPEZ ŞARKÜTERİ',cat:'Market',date:'2026-01-01'}],['Market','Yakıt','Diğer']);assert.equal(k('Şarküteri Kepez 2'),'Market');assert.equal(k('OPET X'),'Yakıt');assert.equal(k('bilinmeyen'),'Diğer')});
const b=(note,c,date,o={})=>({note,c,date,iade:false,tk:null,ilk:'',...o}),a=(id,note,c,date,o={})=>({id,note,c,date,ic:true,virt:'',tk:null,...o});
test('Karşılaştır: iki kez yazılan, tutarı farklı, eksik ve dönem dışı ayrılır',()=>{
 const k=E.karsilastir([b('FİLE MARKET',36400,'2026-12-03'),b('FİLE MARKET',51250,'2026-12-03'),b('TRENDYOL.COM',41403,'2026-11-17'),b('ÖRNEK KAFE',5000,'2026-11-20'),b('Ödeme Faizi',10493,'2026-12-11')],
  [a('1','FİLE MARKET',36400,'2026-12-03'),a('2','FİLE MARKET',51250,'2026-12-03'),a('3','File',87650,'2026-12-03'),a('4','Trendyol',59900,'2026-11-17'),a('5','Ödeme Faizi',10493,'2026-12-11',{ic:false})]);
 assert.equal(k.tutan,2);assert.equal(k.fazla[0].a.id,'3');assert.match(k.fazla[0].neden,/Zaten var/);assert.equal(k.tutar[0].a.id,'4');assert.equal(k.eksik[0].note,'ÖRNEK KAFE');assert.equal(k.tarih[0].a.id,'5')});
test('Karşılaştır: bankada iki satır, sende tek toplam fark sayılmaz',()=>{const k=E.karsilastir([b('FİLE MARKET',36400,'2026-12-03'),b('FİLE MARKET',51250,'2026-12-03')],[a('3','File',87650,'2026-12-03')]);assert.equal(k.eksik.length+k.fazla.length,0)});
