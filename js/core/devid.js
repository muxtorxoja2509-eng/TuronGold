// Turon Gold 3.1 — Qurilma ID va kalit formati (dastur, bot va admin ilova uchun bir xil qoidalar).
// ID: "K" (kompyuter) yoki "T" (telefon) + 11 ta belgi + 1 tekshiruv belgisi. Ko'rinishi: K-7QF3-MZPX-2RAD
// Alifbo: Crockford base32 (0-9, A-Z, I L O U yo'q). Qo'lda yozilganda: O→0, I/L→1, U→V avtomatik.
// Tekshiruv belgisi: bitta belgi xato yozilsa yoki ikki qo'shni belgi almashsa — «ID noto'g'ri» (noto'g'ri ID'ga kalit chiqmaydi).
// Kalit: "TG31-" + base64url( ECDSA P-256 / SHA-256 imzo, "TURONGOLD31:" + ID ). Maxfiy kalit faqat serverda.
export const ALPHA = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const KEY_PREFIX = "TG31-", KEY_MESSAGE = "TURONGOLD31:";
const PFX = { K: 1, T: 1 };

// Luhn mod 32: bitta belgi xatosini va qo'shni ikki belgi almashishini (deyarli hammasini) ushlaydi
const check = (prefix, data) => { const s = prefix + data; let f = 2, sum = 0; for (let i = s.length - 1; i >= 0; i--) { let a = f * ALPHA.indexOf(s[i]); f = f === 2 ? 1 : 2; sum += Math.floor(a / 32) + (a % 32); } return ALPHA[(32 - sum % 32) % 32]; };

// 32 baytlik manba (xesh, hex) → ID
export function idFromHex(hex, prefix) {
  if (!/^[0-9a-f]{64}$/i.test(hex) || !PFX[prefix]) return "";
  const b = hex.match(/../g).map(h => parseInt(h, 16));
  let bits = 0, buf = 0, data = "";
  for (const x of b) { buf = (buf << 8) | x; bits += 8; while (bits >= 5 && data.length < 11) { data += ALPHA[(buf >> (bits - 5)) & 31]; bits -= 5; } buf &= (1 << bits) - 1; if (data.length >= 11) break; }
  return prefix + data + check(prefix, data);
}
// Qo'lda yozilgan / nusxalangan matndan ID (bo'shliq, chiziqcha, kichik harf, O/I/L/U tuzatiladi). Yaroqsiz bo'lsa — ""
export function normId(s) {
  const t = String(s || "").toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
  if (t.length !== 13 || !PFX[t[0]]) return "";
  const data = t.slice(1, 12);
  if ([...data, t[12]].some(c => !ALPHA.includes(c))) return "";
  return check(t[0], data) === t[12] ? t : "";
}
// Matn ichidan ID ni topish (masalan «Mening ID: K-7QF3-MZPX-2RAD» yoki ulashilgan xabar)
export function findId(s) {
  const m = String(s || "").toUpperCase().match(/\b[KT][\s\-]?(?:[0-9A-Z][\s\-]?){11}[0-9A-Z]\b/g) || [];
  for (const x of m) { const id = normId(x); if (id) return id; }
  return "";
}
// ID'ga o'xshaydi, lekin tekshiruvdan o'tmadi (xato yozilgan) — foydalanuvchiga aniq xabar uchun
export const almostId = s => /\b[KT][\s\-]?(?:[0-9A-Z][\s\-]?){11}[0-9A-Z]\b/i.test(String(s || "")) && !findId(s);
// Eski (3.1 gacha) ID: TG/TM + 14 belgi
export const oldId = s => /\bT[GM][\s\-]?(?:[A-Z2-7][\s\-]?){13}[A-Z2-7]\b/i.test(String(s || ""));
export const kindOf = id => id?.[0] === "K" ? "pc" : id?.[0] === "T" ? "phone" : null;
export const shown = id => id ? id[0] + "-" + id.slice(1).match(/.{1,4}/g).join("-") : "";

// Matndan kalitni ajratish (bot xabari butunligicha qo'yilsa ham)
export function keyOf(s) {
  const raw = String(s || ""), re = /TG31-?[A-Za-z0-9_\-]{86}/i;
  return (re.exec(raw) || re.exec(raw.replace(/\s+/g, "")) || [raw.trim().replace(/\s+/g, "")])[0];
}
const unb64u = s => { let t = s.replace(/-/g, "+").replace(/_/g, "/"); while (t.length % 4) t += "="; return Uint8Array.from(atob(t), c => c.charCodeAt(0)); };
// Kalit shu ID uchunmi (ochiq kalit SPKI base64 ro'yxati bilan)
export async function verifyKey(key, id, pubs) {
  try {
    const k = keyOf(key); if (!/^TG31-?/i.test(k) || !normId(id)) return false;
    const sig = unb64u(k.replace(/^TG31-?/i, "")); if (sig.length !== 64) return false;
    for (const p of pubs) {
      const pub = await crypto.subtle.importKey("spki", Uint8Array.from(atob(p), c => c.charCodeAt(0)), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      if (await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, sig, new TextEncoder().encode(KEY_MESSAGE + id))) return true;
    }
    return false;
  } catch { return false; }
}
