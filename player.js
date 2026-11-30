(async () => {
  if (!configured) return notConnected();
  const K = "si_session"; let S = { sel: [] }, off = 0, tick;
  const MSG = { "bad team": "Wrong code for that team.", closed: "The game is closed." };
  const elapsed = () => { const st = S.b.state; return (st.finishedAt || Date.now() + off) - st.startedAt; };

  async function join(tid, code) {
    S.b = await rpc("join_team", { tid, tcode: code });
    S.tid = tid; S.code = code; off = S.b.now - Date.now(); S.sel = [];
    localStorage.setItem(K, JSON.stringify({ tid, code }));
    board();
  }

  async function gate(msg = "") {
    clearInterval(tick);
    let p;
    try { p = await rpc("public_state"); } catch (e) { app.innerHTML = `<h1>Signal <em>Intercept</em></h1><div class="panel err">${esc(e.message)}</div>`; return; }
    app.innerHTML = `<h1>Signal <em>Intercept</em></h1><div class="panel">` + (p.open
      ? `<label for="tm" style="margin-top:0">Team</label><select id="tm">${p.teams.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}</select>
         <label for="cd">Access code</label><input id="cd" type="text" autocomplete="off" autocapitalize="characters">
         <div class="err" id="er">${esc(msg)}</div><button class="btn" id="go">REQUEST ACCESS</button>`
      : `<b>Channel closed.</b><p style="margin:8px 0 0">Waiting for the host to open the game...</p>`) + `</div>`;
    if (!p.open) return void setTimeout(gate, 4000);
    const go = async () => {
      try { await join($("#tm").value, $("#cd").value); }
      catch (e) { $("#er").textContent = MSG[e.message] || e.message; }
    };
    $("#go").onclick = go; $("#cd").onkeydown = e => e.key === "Enter" && go();
  }

  function board() {
    clearInterval(tick);
    const b = S.b, st = b.state, done = !!st.finishedAt, all = Object.keys(st.solved || {}).length === 9;
    if (done) S.sel = st.order;
    const L = i => b.letters[i];
    const tiles = Array.from({ length: 9 }, (_, i) => {
      const n = `<span class="n">${String(i + 1).padStart(2, "0")}</span>`;
      return st.solved[i] != null
        ? `<button class="tile ok ${S.sel.includes(i) ? "sel" : ""} ${done ? "fin" : ""}" data-i="${i}">${n}<span class="L">${esc(L(i))}</span></button>`
        : `<button class="tile lock" data-i="${i}">${n}<span class="st">LOCKED</span><span class="go">Solve puzzle</span></button>`;
    }).join("");
    app.innerHTML = `<div class="top"><h1 style="font-size:24px;margin:0">Signal <em>Intercept</em></h1><div class="timer mono" id="tm">${fmt(elapsed())}</div></div>
      <div class="row">${Array.from({ length: 9 }, (_, i) => `<div class="slot ${S.sel[i] != null ? "on" : ""}">${S.sel[i] != null ? esc(L(S.sel[i])) : ""}</div>`).join("")}</div>
      <div style="margin-top:16px">${done ? `<div class="banner">Signal intercepted in ${fmt(elapsed())}. Well done!</div>`
        : all ? `<div class="banner">All 9 letters found. Tap the tiles in the right order to spell the word.</div>`
        : `<p>Hover a tile and press Solve puzzle to reveal its letter.</p>`}</div>
      <div class="grid">${tiles}</div>
      ${all && !done ? `<div class="bar" style="margin-top:16px"><button class="btn ghost" id="clr">CLEAR</button><button class="btn" id="sub" ${S.sel.length < 9 ? "disabled" : ""}>SUBMIT WORD</button></div><div class="err">${esc(S.msg || "")}</div>` : ""}`;
    S.msg = "";
    if (!done) tick = setInterval(() => { const t = $("#tm"); if (t) t.textContent = fmt(elapsed()); }, 1000);
    app.querySelectorAll(".tile").forEach(t => t.onclick = () => {
      const i = +t.dataset.i;
      if (st.solved[i] == null) return modal(i);
      if (!all || done) return;
      S.sel = S.sel.includes(i) ? S.sel.filter(x => x !== i) : [...S.sel, i]; board();
    });
    const clr = $("#clr"); if (clr) clr.onclick = () => { S.sel = []; board(); };
    const sub = $("#sub"); if (sub) sub.onclick = async () => {
      sub.disabled = true;
      try {
        const r = await rpc("submit_word", { tid: S.tid, tcode: S.code, ord: S.sel });
        if (r.ok) return join(S.tid, S.code);
        S.sel = []; S.msg = "That is not the word. Try another order.";
      } catch (e) { S.msg = e.message; }
      board();
    };
  }

  function modal(ti) {
    const qs = S.b.puzzles[ti], st = S.b.state, v = document.createElement("div");
    v.className = "veil";
    v.innerHTML = `<div class="modal"><div class="top"><b>Tile ${ti + 1}</b><button class="btn ghost sm" id="x">Close</button></div>` +
      qs.map((q, qi) => {
        const d = st.q && st.q[ti + "-" + qi];
        const body = d ? `<span class="ok-t">&#10003; Correct</span>` : (q.t === "short"
          ? `<div class="blanks">${"_ ".repeat(q.n || 0).trim()}</div><input type="text" id="a${qi}" autocomplete="off">`
          : (q.o || []).map((o, oi) => `<label class="opt" style="margin-top:0"><input type="radio" name="r${qi}" value="${oi}">${esc(o)}</label>`).join(""))
          + `<div class="err" id="e${qi}"></div><button class="btn sm" data-q="${qi}">Check</button>`;
        return `<div class="q">${q.img ? `<img src="${esc(q.img)}" alt="">` : ""}<p style="color:var(--ink);margin:0 0 8px">${esc(q.p)}</p>${body}</div>`;
      }).join("") + `</div>`;
    document.body.appendChild(v);
    v.onclick = async e => {
      if (e.target.id === "x" || e.target === v) return v.remove();
      const qi = e.target.dataset.q; if (qi == null) return;
      const q = qs[qi], er = v.querySelector("#e" + qi);
      const a = q.t === "short" ? v.querySelector("#a" + qi).value : (v.querySelector(`input[name=r${qi}]:checked`) || {}).value;
      if (!a) return void (er.textContent = "Enter an answer.");
      e.target.disabled = true;
      try {
        const r = await rpc("check_answer", { tid: S.tid, tcode: S.code, tile: ti, qi: +qi, ans: String(a) });
        if (!r.correct) { er.textContent = "Not quite. Try again."; e.target.disabled = false; return; }
        st.q = st.q || {}; st.q[ti + "-" + qi] = 1; v.remove();
        if (r.solved) { st.solved[ti] = Date.now() + off; S.b.letters[ti] = r.letter; board(); } else modal(ti);
      } catch (x) { er.textContent = MSG[x.message] || x.message; e.target.disabled = false; }
    };
  }

  const saved = JSON.parse(localStorage.getItem(K) || "null");
  if (saved) { try { await join(saved.tid, saved.code); return; } catch { localStorage.removeItem(K); } }
  gate();
})();
