// Undo / Redo — barcha studiyalar uchun umumiy.
// Loyihaning tanlangan qismlari (masalan look, settings, questions) JSON nusxa sifatida saqlanadi.
// commit() — o'zgarishdan keyin chaqiriladi (ketma-ket matn kiritish 400 ms ichida bitta qadam bo'ladi).
// undo()/redo() — holatni qaytaradi va onRestore() ni chaqiradi (qayta chizish, saqlash).
export function history(P, keys, { onRestore, onChange, limit = 80 } = {}) {
  const snap = () => JSON.stringify(keys.map(k => P[k]));
  let stack = [snap()], pos = 0, timer = 0, last = 0;
  const notify = () => onChange?.({ undo: pos > 0, redo: pos < stack.length - 1 });
  function push() {
    const s = snap(); if (s === stack[pos]) return;
    stack = stack.slice(0, pos + 1); stack.push(s);
    if (stack.length > limit) stack.shift(); pos = stack.length - 1; notify();
  }
  function commit(soft = false) {
    clearTimeout(timer);
    const now = Date.now();
    if (soft && now - last < 400 && pos === stack.length - 1 && pos > 0) { stack[pos] = snap(); last = now; notify(); return; }   // matn yozish — bitta qadam
    last = now; push();
  }
  function apply(s) {
    const vals = JSON.parse(s);
    keys.forEach((k, i) => {
      const v = vals[i];
      if (Array.isArray(P[k]) && Array.isArray(v)) { P[k].length = 0; P[k].push(...v); }
      else if (P[k] && typeof P[k] === "object" && v && typeof v === "object") { for (const x of Object.keys(P[k])) if (!(x in v)) delete P[k][x]; Object.assign(P[k], v); }
      else P[k] = v;
    });
    onRestore?.(); notify();
  }
  return {
    commit,
    undo() { if (pos <= 0) return false; pos--; apply(stack[pos]); return true; },
    redo() { if (pos >= stack.length - 1) return false; pos++; apply(stack[pos]); return true; },
    can: () => ({ undo: pos > 0, redo: pos < stack.length - 1 }),
    reset() { stack = [snap()]; pos = 0; notify(); }
  };
}

// Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z (Mac: Cmd). Matn kiritilayotganda brauzerning o'z undo'si ishlaydi.
export function historyKeys(h, typing) {
  const on = e => {
    if (typing && e.target.closest?.(typing)) return;
    const mod = e.ctrlKey || e.metaKey; if (!mod) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); h.undo(); }
    else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); h.redo(); }
  };
  document.addEventListener("keydown", on);
  return () => document.removeEventListener("keydown", on);
}
