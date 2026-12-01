(async () => {
  if (!configured) return notConnected();
  if (!auth) {
    app.innerHTML = `<h1>Signal <em>Intercept</em> host</h1><div class="panel err">Supabase authentication library could not load.</div>`;
    return;
  }
  let initial = await auth.auth.getSession();
  if (!initial.data.session) {
    app.innerHTML = `<h1>Signal <em>Intercept</em> host</h1><form class="panel" id="host-sign-in-form"><label for="host-email" style="margin-top:0">Host email</label><input id="host-email" name="email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required><label for="host-password">Password</label><div class="password-field"><input id="host-password" name="password" type="password" autocomplete="current-password" required><button type="button" class="password-toggle" id="host-password-toggle" aria-label="Show password">Show</button></div><div class="err" id="host-auth-error"></div><button class="btn" type="submit" id="host-sign-in">SIGN IN</button></form>`;
    const signIn = async () => {
      const button = $("#host-sign-in");
      button.disabled = true;
      $("#host-auth-error").textContent = "";
      const password = $("#host-password").value;
      const { error } = await auth.auth.signInWithPassword({
        email: $("#host-email").value.trim(),
        password
      });
      if (error) {
        $("#host-auth-error").textContent = error.message === "Invalid login credentials"
          ? "Invalid login credentials. Check the host email and password."
          : error.message;
        button.disabled = false;
        return;
      }
      location.reload();
    };
    $("#host-sign-in-form").onsubmit = e => { e.preventDefault(); signIn(); };
    $("#host-password-toggle").onclick = () => {
      const field = $("#host-password");
      const toggle = $("#host-password-toggle");
      const show = field.type === "password";
      field.type = show ? "text" : "password";
      toggle.textContent = show ? "Hide" : "Show";
      toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
      field.focus();
    };
    $("#host-email").oninput = () => { $("#host-auth-error").textContent = ""; };
    $("#host-password").oninput = () => { $("#host-auth-error").textContent = ""; };
    return;
  }
  let M, tab = "setup", R = [], opened = {}, note = "", timer;
  const get = (p) => p.split(".").reduce((x, k) => x[k], M);
  const setp = (p, v) => { const k = p.split("."), l = k.pop(); k.reduce((x, s) => x[s], M)[l] = v; };
  const rid = () => "t" + Math.random().toString(36).slice(2, 8);
  const rcode = () => Math.random().toString(36).slice(2, 6).toUpperCase();
  const shortAnswerPreview = (answer) => {
    const words = String(answer || "").toUpperCase().trim().split(/\s+/).filter(Boolean);
    return words.map(word => `<span class="answer-preview-word">${Array.from(word, () => "_").join(" ")}</span>`).join("");
  };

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
        ? `<div class="option-list">${(q.o || []).map((o, i) => `
             <div class="option-row ${+q.a === i ? "is-correct" : ""}">
               <button type="button" class="option-correct" data-a="setcorrect" data-i="${ti}" data-j="${qi}" data-o="${i}" aria-label="${+q.a === i ? "Correct option" : "Mark as correct"}" title="${+q.a === i ? "Correct option" : "Mark as correct"}">${+q.a === i ? "✓" : "○"}</button>
               <input type="text" data-p="${p}.o.${i}" value="${esc(o)}" placeholder="${+q.a === i ? "Correct option " + (i + 1) : "Option " + (i + 1)}">
               <button type="button" class="option-delete" data-a="deleteoption" data-i="${ti}" data-j="${qi}" data-o="${i}" aria-label="Delete option" title="Delete option">×</button>
             </div>`).join("")}</div>
           <div class="bar"><button type="button" class="btn ghost sm" data-a="addoption" data-i="${ti}" data-j="${qi}" ${((q.o || []).length >= 5) ? "disabled" : ""}>+ Add option</button></div>`
        : `<input class="short-answer" type="text" data-p="${p}.a" value="${esc(q.a)}" placeholder="Correct answer (not case sensitive)" autocomplete="off"><div class="answer-preview sub">${shortAnswerPreview(q.a)}</div>`}
      <div class="bar"><button class="btn ghost sm" data-a="rmq" data-i="${ti}" data-j="${qi}">Remove question</button></div></div>`;
  }

  function setup() {
    return `<div class="panel"><label style="margin-top:0">Secret word (exactly 9 letters)</label><input type="text" data-p="word" value="${esc(M.word)}" maxlength="9">
      <label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" data-t="b" data-p="open" ${M.open ? "checked" : ""}> Game open (players can enter)</label>
      <p class="sub" style="margin:8px 0 0">Changing the word resets all team progress.</p></div>
      <p class="sub">To publish your setup to teams, enable <b>Game open</b> and press <b>Save</b>. Players can then enter their team code and open a tile to see its saved questions.</p>
      <h2 class="sec">Teams</h2><div class="panel">${M.teams.map((t, i) => `<div class="team"><input type="text" data-p="teams.${i}.name" value="${esc(t.name)}" placeholder="Team name"><input type="text" style="width:110px" data-p="teams.${i}.code" value="${esc(t.code)}"><button class="btn ghost sm" data-a="rmteam" data-i="${i}">Remove</button></div>`).join("")}
      <div class="bar"><button class="btn ghost sm" data-a="addteam">+ Add team</button><button class="btn ghost sm" data-a="bulk">+ Add 20 teams</button></div></div>
      <h2 class="sec">Puzzles</h2><p class="sub">Each tile gives one letter once all its questions are answered. Tile 1 = first letter before shuffling, but players order them themselves.</p>
      ${M.puzzles.map((qs, ti) => `<details data-ti="${ti}" ${opened[ti] ? "open" : ""}><summary>Tile ${ti + 1}<span class="sub">${qs.length} / 4 questions</span></summary>${qs.map((q, qi) => qHtml(q, ti, qi)).join("")}<div class="qe"><button class="btn ghost sm" data-a="addq" data-i="${ti}" ${qs.length >= 4 ? "disabled" : ""}>+ Add question</button></div></details>`).join("")}
      <div class="bar" style="margin-top:16px"><button class="btn" data-a="save">SAVE</button></div><div class="${note.startsWith("Saved") ? "ok-t" : "err"}">${esc(note)}</div>`;
  }

  function debugGuide() {
    return `<h2 class="sec">Debug session</h2>
      <div class="panel"><p>Use this checklist when a team reports a technical problem. Never ask for their access code or your host password.</p>
        <ol><li>Ask which team, page, tile/question, time, and exact error are affected.</li><li>Check whether other teams have the same issue.</li><li>Confirm internet access, then refresh once.</li><li>Record current progress before considering an individual reset. Do not use <b>Reset all</b> for one team's issue.</li><li>Escalate shared outages, suspected data mix-ups, or anything that may erase progress to the event lead.</li></ol>
        <p>Report details: team, device/browser, player or host page, time, action taken, exact error, whether other teams are affected, and progress at risk.</p>
      </div>`;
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
    app.innerHTML = `<h1>Signal <em>Intercept</em> host</h1><div class="bar" style="margin:0 0 16px"><button class="btn ${tab === "setup" ? "" : "ghost"} sm" data-a="tab" data-id="setup">Setup</button><button class="btn ${tab === "results" ? "" : "ghost"} sm" data-a="tab" data-id="results">Results</button><button class="btn ${tab === "help" ? "" : "ghost"} sm" data-a="tab" data-id="help">Debug guide</button><button class="btn ghost sm" data-a="signout" style="margin-left:auto">Sign out</button></div>${tab === "setup" ? setup() : tab === "results" ? results() : debugGuide()}`;
  }

  async function refresh() { R = await rpc("host_results"); if (tab === "results") render(); }

  app.addEventListener("toggle", e => { if (e.target.dataset && e.target.dataset.ti != null) opened[e.target.dataset.ti] = e.target.open; }, true);
  app.addEventListener("input", e => {
    const el = e.target, p = el.dataset.p; if (!p || el.dataset.a === "type") return;
    if (el.classList.contains("short-answer")) {
      el.value = el.value.toUpperCase();
      const preview = el.closest(".qe").querySelector(".answer-preview");
      if (preview) preview.innerHTML = shortAnswerPreview(el.value);
    }
    setp(p, el.type === "checkbox" ? el.checked : el.dataset.t === "n" ? +el.value : el.dataset.t === "l" ? el.value.split("\n").slice(0, 5) : el.value);
  });
  app.addEventListener("change", e => {
    const el = e.target;
    if (el.dataset.a === "type") { const p = el.dataset.p.slice(0, -2), q = get(p); q.t = el.value; q.a = el.value === "mc" ? 0 : ""; q.o = el.value === "mc" ? ["", ""] : undefined; render(); }
    else if (el.type === "checkbox" && el.dataset.p) setp(el.dataset.p, el.checked);
    else if (el.dataset.rr) render();
  });
  app.addEventListener("click", async e => {
    const b = e.target.closest("button[data-a]"); if (!b) return;
    const a = b.dataset.a, i = +b.dataset.i, d = b.dataset;
    try {
      if (a === "tab") { tab = d.id; if (tab === "results") await refresh(); render(); }
      else if (a === "signout") { await auth.auth.signOut(); location.reload(); }
      else if (a === "setcorrect") {
        M.puzzles[i][+d.j].a = +d.o;
        render();
      }
      else if (a === "deleteoption") {
        const q = M.puzzles[i][+d.j];
        const removed = +d.o;
        q.o = (q.o || []).filter((_, index) => index !== removed);
        if (+q.a === removed) q.a = 0;
        else if (+q.a > removed) q.a = +q.a - 1;
        render();
      }
      else if (a === "addoption") {
        const q = M.puzzles[i][+d.j];
        q.o = (q.o || []).slice(0, 5);
        if (q.o.length < 5) q.o.push("");
        render();
      }
      else if (a === "addteam") { M.teams.push({ id: rid(), name: "Team " + (M.teams.length + 1), code: rcode() }); render(); }
      else if (a === "bulk") { for (let k = 0; k < 20; k++) M.teams.push({ id: rid(), name: "Team " + (M.teams.length + 1), code: rcode() }); render(); }
      else if (a === "rmteam") { M.teams.splice(i, 1); render(); }
      else if (a === "addq") { if (M.puzzles[i].length < 4) M.puzzles[i].push({ t: "short", p: "", a: "" }); opened[i] = true; render(); }
      else if (a === "rmq") { M.puzzles[i].splice(+d.j, 1); render(); }
      else if (a === "save") {
        M.word = M.word.trim().toUpperCase();
        if (!/^[A-Z]{9}$/.test(M.word)) { note = "The secret word must be exactly 9 letters (A-Z)."; return render(); }
        const tooMany = M.puzzles.findIndex(qs => qs.length > 4);
        if (tooMany >= 0) { note = `Tile ${tooMany + 1} can have at most four questions.`; return render(); }
        const bad = M.puzzles.findIndex(qs => qs.some(q => !q.p.trim() || (q.t === "mc"
          ? !(q.o || []).length || q.o.length < 2 || q.o.length > 5 || q.o.some(x => !String(x).trim()) || !Number.isInteger(+q.a) || +q.a < 0 || +q.a >= q.o.length
          : !String(q.a).trim())));
        if (bad >= 0) { note = `Tile ${bad + 1} has an incomplete question.`; return render(); }
        if (M.puzzles.some(qs => !qs.length)) { note = "Every tile needs at least one question."; return render(); }
        M.puzzles.forEach(qs => qs.forEach(q => {
          if (q.t === "short") {
            q.a = String(q.a || "").trim().replace(/\s+/g, " ").toUpperCase();
          } else {
            const oldOptions = q.o || [];
            const oldCorrect = +q.a;
            q.o = oldOptions.map((option, index) => ({ option: String(option).trim(), oldIndex: index })).filter(item => item.option).map(item => item.option);
            const oldKeptIndex = oldOptions.map((option, index) => ({ option: String(option).trim(), oldIndex: index })).filter(item => item.option).findIndex(item => item.oldIndex === oldCorrect);
            q.a = oldKeptIndex >= 0 ? oldKeptIndex : 0;
          }
        }));
        await rpc("host_save", { c: M }); await load(); note = "Saved " + new Date().toLocaleTimeString() + (M.open ? ". Players can enter and open their tiles." : ". The round remains closed."); render();
      }
      else if (a === "refresh") await refresh();
      else if (a === "reset") { if (confirm("Reset this team's progress?")) { await rpc("host_reset", { tid: d.id }); await refresh(); } }
      else if (a === "resetall") { if (confirm("Reset ALL teams?")) { await rpc("host_reset", {}); await refresh(); } }
    } catch (x) { note = x.message; render(); }
  });
  try { await load(); render(); setInterval(() => tab === "results" && refresh().catch(() => {}), 10000); }
  catch (e) { app.innerHTML = `<h1>Signal <em>Intercept</em> host</h1><div class="panel err">${esc(e.message)}</div><div class="bar"><button class="btn ghost sm" id="host-sign-out-error">Sign out</button></div>`; $("#host-sign-out-error").onclick = async () => { await auth.auth.signOut(); location.reload(); }; }
})();
