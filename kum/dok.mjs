// Son bir yılın katkı takvimini okur, her katkıyı bir kum tanesine çevirir.
// Taneler takvimde durur, plaka titreyince dağılır ve "yeyid" yazar.
import { readFileSync, writeFileSync } from "node:fs";

const KIM = "yeyid0";
const YER = new URL("./", import.meta.url);
const { en: W, boy: H, ad, plaka } = JSON.parse(readFileSync(new URL("noktalar.json", YER)));

async function takvim() {
  const html = await (await fetch(`https://github.com/users/${KIM}/contributions`)).text();
  const sayi = new Map();
  for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>\s*([\d,]+) contributions? on/g))
    sayi.set(m[1], Number(m[2].replace(",", "")));
  const gunler = [];
  for (const [etiket] of html.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
    const al = (alan) => etiket.match(new RegExp(`${alan}="([^"]+)"`))?.[1];
    gunler.push({ tarih: al("data-date"), adet: sayi.get(al("id")) ?? 0 });
  }
  gunler.sort((a, b) => a.tarih.localeCompare(b.tarih));
  if (gunler.length < 360) throw new Error(`Takvim okunamadı (${gunler.length} gün)`);
  return gunler;
}

// Aynı veri her zaman aynı resmi versin diye sabit tohumlu rastgelelik.
let tohum = 11;
const zar = () => ((tohum = (tohum * 48271) % 2147483647) / 2147483647);
const f = (n) => String(Math.round(n * 10) / 10);

// Soldan sağa eşler: adın solu geçen kışın, sağı bugünün kumu.
function sirala(noktalar, dilim) {
  const s = [...noktalar].sort((a, b) => a[0] - b[0]);
  const c = [];
  for (let i = 0; i < s.length; i += dilim) c.push(...s.slice(i, i + dilim).sort((a, b) => a[1] - b[1]));
  return c;
}

const gunler = await takvim();
const ilkGun = new Date(gunler[0].tarih).getUTCDay();
const hafta = Math.ceil((gunler.length + ilkGun) / 7);
const ADIM = Math.min((W - 24) / hafta, 17);
const solX = (W - ADIM * hafta) / 2 + ADIM / 2;
const ustY = (H - ADIM * 7) / 2 + ADIM / 2;
const sonHafta = gunler.at(-7).tarih;

const taneler = [];
const izler = [];
gunler.forEach((g, i) => {
  const x = solX + Math.floor((i + ilkGun) / 7) * ADIM;
  const y = ustY + ((i + ilkGun) % 7) * ADIM;
  izler.push(`M${f(x)} ${f(y)}h0`);
  for (let k = 0; k < g.adet; k++) {
    // Altın açıyla dizilen küçük yığın: kalabalık gün daha geniş bir tepe olur.
    const r = 1.6 * Math.sqrt(k), a = k * 2.39996;
    taneler.push({ x: x + r * Math.cos(a), y: y + r * Math.sin(a), yeni: g.tarih >= sonHafta });
  }
});
const adet = Math.min(taneler.length, ad.length);
const kum = taneler.slice(-adet);
const DILIM = Math.max(6, Math.round(Math.sqrt(adet) / 2));
const hedef = sirala(ad.slice(0, adet), DILIM);
const ara = sirala(plaka.slice(0, adet), DILIM);
const R = adet < 700 ? 2.9 : adet < 950 ? 2.4 : 2;

function svg(renk) {
  const c = kum.map((t, i) => {
    const [x, y] = hedef[i], [px, py] = ara[i];
    const d = (a, b) => `${f(a)}px,${f(b)}px`;
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(R * (0.8 + zar() * 0.4))}"${t.yeni ? ' class="y"' : ""} style="--t:${d(t.x - x, t.y - y)};--p:${d(px - x + (zar() - 0.5) * 8, py - y + (zar() - 0.5) * 8)};animation-delay:${f(zar() * 0.5)}s"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="yeyid">
<style>
circle{fill:${renk.kum};animation:kum 20s cubic-bezier(.6,0,.2,1) infinite both}
.y{fill:${renk.yeni}}
path{stroke:${renk.iz};stroke-width:3;stroke-linecap:round;fill:none;opacity:0;animation:iz 20s linear infinite}
@keyframes kum{0%,14%{transform:translate(var(--t))}24%,29%{transform:translate(var(--p))}39%,90%{transform:none}100%{transform:translate(var(--t))}}
@keyframes iz{0%,14%{opacity:1}19%,94%{opacity:0}100%{opacity:1}}
@media (prefers-reduced-motion:reduce){circle,path{animation:none}}
</style>
<path d="${izler.join("")}"/>
${c.join("\n")}
</svg>
`;
}

writeFileSync(new URL("koyu.svg", YER), svg({ kum: "#ecebe6", yeni: "#ff6b29", iz: "#262b33" }));
writeFileSync(new URL("acik.svg", YER), svg({ kum: "#24262b", yeni: "#e04e0b", iz: "#d8dce1" }));
console.log(`${gunler.length} gün, ${taneler.length} katkı, ${kum.filter((t) => t.yeni).length} tanesi son 7 günden`);
