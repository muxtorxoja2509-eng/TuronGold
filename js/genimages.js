// Dastur ichida rasmlarni ketma-ket yaratish (Sozlamalardagi rasm modeli: Gemini yoki OpenAI, sizning API kalitingiz bilan).
// jobs: [{ n, prompt, name, ratio }] — n: kartochka raqami (0 dan). onEach(n, url) — har bir tayyor rasm.
import { $, esc, icon, errorText } from "./ui.js";
import { imageModel } from "./data.js";

const FATAL = /kalit|key|api|quota|kvota|limit|billing|401|403|429|permission|ruxsat/i;

export async function runImageApiQueue({ projectId, settings, jobs, onEach, onProgress, concurrency = 2, signal }) {
  if (!jobs.length) return { ok: 0, fail: 0, failed: [], notStarted: 0, lastErr: "", stopped: false, summary: "" };
  if (window.turon?.platform === "mobile") concurrency = 1;
  const mdl = imageModel(settings), svc = mdl.provider === "openai" ? "OpenAI" : "Gemini";
  let stop = false, userStop = false, ok = 0, fail = 0, done = 0, lastErr = "", inflight = 0;
  const failed = [];
  if (signal) {
    if (signal.aborted) stop = userStop = true;
    else signal.addEventListener("abort", () => { stop = userStop = true; report(); }, { once: true });
  }
  const queue = jobs.slice();
  const stopText = () => `To'xtatilmoqda: yangi so'rov boshlanmaydi. ${inflight ? `${inflight} ta so'rov ${svc}da ishlayapti (xizmat uni bekor qila olmaydi) — tugashi kutilmoqda, natijasi saqlanadi.` : ""} Hozircha saqlangan: ${ok} ta.`;
  const report = errItem => onProgress?.({ done, total: jobs.length, ok, fail, inflight, lastErr, stopped: stop, stopText: stop ? stopText() : "", errItem, model: mdl, svc });
  report();

  async function worker() {
    while (queue.length && !stop) {
      const j = queue.shift();
      let tries = 0;
      for (;;) {
        if (stop) break;
        inflight++; report();
        try {
          const r = await turon.ai.image({ ...mdl, prompt: j.prompt, ratio: j.ratio || "16:9", projectId, name: j.name || `kadr-${j.n + 1}` });
          ok++; try { onEach(j.n, r.url, j); } catch (er) { console.warn("onEach:", er); }
          break;
        } catch (er) {
          lastErr = errorText(er); const fatal = FATAL.test(lastErr);
          if (!fatal && ++tries < 2 && !stop) continue;
          fail++; failed.push({ n: j.n, err: lastErr });
          if (fatal) stop = true;
          report(j.n + 1);
          break;
        } finally { inflight--; }
      }
      if (!stop || tries > 0 || lastErr || ok) done++;
      report();
    }
  }

  await Promise.all([...Array(Math.min(concurrency, jobs.length))].map(worker));
  const notStarted = queue.length;
  const summary = `${ok} ta rasm saqlandi` + (fail ? `, ${fail} tasi xato (${lastErr.slice(0, 140)})` : "") + (notStarted ? `, ${notStarted} tasi ${userStop ? "to'xtatilgani uchun" : "xato sababli"} boshlanmadi` : "") + ((fail || notStarted) ? ". Qolganlarini qayta yaratish uchun tugmani yana bosing — tayyorlari qayta yaratilmaydi." : ".");
  return { ok, fail, lastErr, failed, notStarted, stopped: stop && done < jobs.length, summary };
}

export async function generateImages({ projectId, settings, jobs, onEach, concurrency = 2 }) {
  if (!jobs.length) return { ok: 0, fail: 0 };
  const m = $("#modal"), card = $("#modalCard"), mdl = imageModel(settings), svc = mdl.provider === "openai" ? "OpenAI" : "Gemini";
  const ctrl = new AbortController();
  card.className = "modal-card";
  card.innerHTML = `<h3 id="gTitle">Rasmlar yaratilmoqda</h3><p class="muted" id="gStep" role="status" aria-live="polite">${jobs.length} ta rasm · ${esc(svc)} · ${esc(mdl.model)}</p>
    <div class="progress" role="progressbar" aria-labelledby="gTitle" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="gBar"></i></div><p class="faint" id="gErr" role="alert" style="min-height:18px;font-size:12px"></p>
    <div class="modal-actions"><button class="btn ghost" id="gStop">${icon("x")} To'xtatish</button></div>`;
  m.hidden = false; m.onclick = null;
  $("#gStop").onclick = () => { $("#gStop").disabled = true; ctrl.abort(); };
  const r = await runImageApiQueue({
    projectId, settings, jobs, onEach, concurrency, signal: ctrl.signal,
    onProgress: p => {
      const b = $("#gBar"), s = $("#gStep"), e = $("#gErr"), v = Math.round(p.done / p.total * 100);
      if (b) { b.style.width = v + "%"; b.parentElement?.setAttribute("aria-valuenow", v); }
      if (s) s.textContent = p.stopText || `${p.done}/${p.total} tayyor${p.fail ? ` · ${p.fail} ta xato` : ""}`;
      if (e && p.errItem && p.lastErr) e.textContent = `${p.errItem}-rasm: ${p.lastErr}`;
    }
  });
  m.hidden = true;
  return r;
}
