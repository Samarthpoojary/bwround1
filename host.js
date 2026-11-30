(async () => {
  if (!configured) return notConnected();
  let M, tab = "setup", R = [], opened = {}, note = "", timer;
  const get = (p) => p.split(".").reduce((x, k) => x[k], M);
  const setp = (p, v) => { const k = p.split("."), l = k.pop(); k.reduce((x, s) => x[s], M)[l] = v; };
  const rid = () => "t" + Math.random().toString(36).slice(2, 8);
  const rcode = () => Math.random().toString(36).slice(2, 6).toUpperCase();

  async function load() {
    M = await rpc("host_get");
    while (M.puzzles.length < 9) M.puzzles.push([]);
    M.puzzles = M.puzzles.slice(0, 9);
  }

  function qHtml(q, ti, qi) {
    const p = `puzzles.${ti}.${qi}`;
    return `<div class="qe"><select data-a="type" data-p="${p}.t"><option value="short" ${q.t === "short" ? "selected" : ""}>Written answer</option><option value="mc" ${q.t === "mc" ? "selected" : ""}>Multiple choice (one correct)</option></select>
      <textarea rows="2" data-p="${p}.p" placeholder="Question">${esc(q.p)}</textarea>
      ${q.t === "mc"
        ? `<textarea rows="4" data-rr="1" data-t="l" data-p="${p}.o" placeholder="One option per line">${esc((q.o || []).join("\n"))}</textarea>
           <select data-t="n" data-p="${p}.a">${(q.o || []).map((o, i) => `<option value="${i}" ${+q.a === i ? "selected" : ""}>Correct: ${esc(o || "Option " + (i + 1))}</option>`).join("")}</select>`
        : `<input type="text" data-p="${p}.a" value="${esc(q.a)}" placeholder="Correct answer (not case sensitive)">`}
      <div class="bar"><button class="btn ghost sm" data-a="rmq" data-i="${ti}" data-j="${qi}">Remove question</button></div></div>`;
  }

  function setup() {
    return `<div class="panel"><label style="margin-top:0">Secret word (exactly 9 letters)</label><input type="text" data-p="word" value="${esc(M.word)}" maxlength="9">
      <label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" data-t="b" data-p="open" ${M.open ? "checked" : ""}> Game open (players can enter)</label>
      <p class="sub" style="margin:8px 0 0">Changing the word resets all team progress.</p></div>
      <h2 class="sec">Teams</h2><div class="panel">${M.teams.map((t, i) => `<div class="team"><input type="text" data-p="teams.${i}.name" value="${esc(t.name)}" placeholder="Team name"><input type="text" style="width:110px" data-p="teams.${i}.code" value="${esc(t.code)}"><button class="btn ghost sm" data-a="rmteam" data-i="${i}">Remove</button></div>`).join("")}
      <div class="bar"><button class="btn ghost sm" data-a="addteam">+ Add team</button><button class="btn ghost sm" data-a="bulk">+ Add 20 teams</button></div></div>
      <h2 class="sec">Puzzles</h2><p class="sub">Each tile gives one letter once all its questions are answered. Tile 1 = first letter before shuffling, but players order them themselves.</p>
      ${M.puzzles.map((qs, ti) => `<details data-ti="${ti}" ${opened[ti] ? "open" : ""}><summary>Tile ${ti + 1}<span class="sub">${qs.length} question${qs.length === 1 ? "" : "s"}</span></summary>${qs.map((q, qi) => qHtml(q, ti, qi)).join("")}<div class="qe"><button class="btn ghost sm" data-a="addq" data-i="${ti}">+ Add question</button></div></details>`).join("")}
      <div class="bar" style="margin-top:16px"><button class="btn" data-a="save">SAVE</button></div><div class="${note.startsWith("Saved") ? "ok-t" : "err"}">${esc(note)}</div>`;
  }

  function results() {
    const rows = R.map(t => { const s = t.state || {}, n = Object.keys(s.solved || {}).length;
      return { id: t.id, name: t.name, n, wa: s.wrongAnswers || 0, ww: s.wrong || 0, t: s.finishedAt ? s.finishedAt - s.startedAt : null, st: s.finishedAt ? "Finished" : s.startedAt ? "Playing" : "Not started" }; });
    rows.sort((a, b) => (a.t ?? 1e15) - (b.t ?? 1e15));
    return `<div class="bar" style="margin:0 0 12px"><button class="btn ghost sm" data-a="refresh">Refresh</button><button class="btn ghost sm" data-a="resetall">Reset all</button></div>
      <div class="sw"><table><tr><th>Team</th><th>Status</th><th>Tiles</th><th>Wrong answers</th><th>Wrong words</th><th>Time</th><th></th></tr>
      ${rows.map(r => `<tr><td>${esc(r.name)}</td><td>${r.st}</td><td class="mono">${r.n}/9</td><td class="mono">${r.wa}</td><td class="mono">${r.ww}</td><td class="mono">${r.t != null ? fmt(r.t) : "-"}</td><td><button class="btn ghost sm" data-a="reset" data-id="${esc(r.id)}">Reset</button></td></tr>`).join("")}</table></div>`;
  }

  function render() {
    app.innerHTML = `<h1>Signal <em>Intercept</em> host</h1><div class="bar" style="margin:0 0 16px"><button class="btn ${tab === "setup" ? "" : "ghost"} sm" data-a="tab" data-id="setup">Setup</button><button class="btn ${tab === "results" ? "" : "ghost"} sm" data-a="tab" data-id="results">Results</button></div>${tab === "setup" ? setup() : results()}`;
  }

  async function refresh() { R = await rpc("host_results"); if (tab === "results") render(); }

  app.addEventListener("toggle", e => { if (e.target.dataset && e.target.dataset.ti != null) opened[e.target.dataset.ti] = e.target.open; }, true);
  app.addEventListener("input", e => {
    const el = e.target, p = el.dataset.p; if (!p || el.dataset.a === "type") return;
    setp(p, el.type === "checkbox" ? el.checked : el.dataset.t === "n" ? +el.value : el.dataset.t === "l" ? el.value.split("\n") : el.value);
  });
  app.addEventListener("change", e => {
    const el = e.target;
    if (el.dataset.a === "type") { const p = el.dataset.p.slice(0, -2), q = get(p); q.t = el.value; q.a = el.value === "mc" ? 0 : ""; q.o = el.value === "mc" ? ["", ""] : undefined; render(); }
    else if (el.dataset.rr) render();
  });
  app.addEventListener("click", async e => {
    const b = e.target.closest("button[data-a]"); if (!b) return;
    const a = b.dataset.a, i = +b.dataset.i, d = b.dataset;
    try {
      if (a === "tab") { tab = d.id; if (tab === "results") await refresh(); render(); }
      else if (a === "addteam") { M.teams.push({ id: rid(), name: "Team " + (M.teams.length + 1), code: rcode() }); render(); }
      else if (a === "bulk") { for (let k = 0; k < 20; k++) M.teams.push({ id: rid(), name: "Team " + (M.teams.length + 1), code: rcode() }); render(); }
      else if (a === "rmteam") { M.teams.splice(i, 1); render(); }
      else if (a === "addq") { M.puzzles[i].push({ t: "short", p: "", a: "" }); opened[i] = true; render(); }
      else if (a === "rmq") { M.puzzles[i].splice(+d.j, 1); render(); }
      else if (a === "save") {
        M.word = M.word.trim().toUpperCase();
        if (!/^[A-Z]{9}$/.test(M.word)) { note = "The secret word must be exactly 9 letters (A-Z)."; return render(); }
        const bad = M.puzzles.findIndex(qs => qs.some(q => !q.p.trim() || (q.t === "mc" ? (q.o || []).filter(x => x.trim()).length < 2 : !String(q.a).trim())));
        if (bad >= 0) { note = `Tile ${bad + 1} has an incomplete question.`; return render(); }
        if (M.puzzles.some(qs => !qs.length)) { note = "Every tile needs at least one question."; return render(); }
        M.puzzles.forEach(qs => qs.forEach(q => { if (q.t === "mc") q.o = q.o.filter(x => x.trim()); }));
        await rpc("host_save", { c: M }); await load(); note = "Saved " + new Date().toLocaleTimeString(); render();
      }
      else if (a === "refresh") await refresh();
      else if (a === "reset") { if (confirm("Reset this team's progress?")) { await rpc("host_reset", { tid: d.id }); await refresh(); } }
      else if (a === "resetall") { if (confirm("Reset ALL teams?")) { await rpc("host_reset", {}); await refresh(); } }
    } catch (x) { note = x.message; render(); }
  });
  try { await load(); render(); setInterval(() => tab === "results" && refresh().catch(() => {}), 10000); }
  catch (e) { app.innerHTML = `<div class="panel err">${esc(e.message)}</div>`; }
})();
