(async () => {
  if (!configured) return notConnected();
  const K = "si_session"; let S = { sel: [] }, off = 0;
  const MSG = { "bad team": "That code does not match the selected team.", closed: "The game is closed.", "too many attempts": "Too many incorrect guesses for this question." };
  const shortAnswerGroups = q => (Array.isArray(q.g) ? q.g : [q.n || 0])
    .map(size => Math.max(0, Math.floor(Number(size) || 0)));
  const shortAnswerField = (q, qi) => {
    const groups = shortAnswerGroups(q), total = groups.reduce((sum, size) => sum + size, 0);
    let index = 0;
    return `<div class="short-answer" id="a${qi}" role="group" aria-label="Short answer">
      ${groups.map(size => `<span class="short-answer-word">${Array.from({ length: size }, () =>
        `<input class="short-cell" type="text" maxlength="1" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Character ${++index} of ${total}">`).join("")}</span>`).join("")}
    </div>`;
  };
  const readShortAnswer = (container, q) => {
    const cells = Array.from(container.querySelectorAll(".short-cell"));
    let index = 0;
    return shortAnswerGroups(q).map(size => cells.slice(index, index += size).map(cell => cell.value).join("")).join(" ");
  };

  function openDebugSession() {
    const solved = S.b ? Object.keys(S.b.state.solved || {}).length : 0;
    const report = [
      "Signal Intercept technical help request",
      "Team: " + (S.teamName || "Not entered"),
      "Device/browser: " + navigator.userAgent,
      "Page: Player",
      "Time noticed: " + new Date().toLocaleString(),
      "What were you doing / exact error: (please describe)",
      "Does it affect other teams?: (unknown / yes / no)",
      "Progress that may be at risk: " + (S.b ? solved + "/9 tiles solved" : "Not entered yet")
    ].join("\n");
    const veil = document.createElement("div");
    veil.className = "veil";
    veil.innerHTML = `<div class="modal"><div class="top"><b>Technical help</b><button class="btn ghost sm" id="debug-close">Close</button></div>
      <p>Check your internet connection and refresh once. If the issue continues, show this report to the event admin. Do not share your team access code.</p>
      <textarea id="debug-report" rows="9"></textarea><div class="bar"><button class="btn ghost sm" id="debug-copy">Copy report</button><span class="sub" id="debug-copy-status"></span></div></div>`;
    document.body.appendChild(veil);
    const reportField = veil.querySelector("#debug-report");
    reportField.value = report;
    veil.onclick = async e => {
      if (e.target === veil || e.target.id === "debug-close") return veil.remove();
      if (e.target.id === "debug-copy") {
        try {
          await navigator.clipboard.writeText(reportField.value);
          veil.querySelector("#debug-copy-status").textContent = "Copied.";
        } catch (error) {
          veil.querySelector("#debug-copy-status").textContent = "Select and copy the report above.";
        }
      }
    };
  }

  async function join(tid, code, teamName = "") {
    S.b = await rpc("join_team", { tid, tcode: code });
    S.tid = tid; S.code = code; S.teamName = teamName; off = S.b.now - Date.now(); S.sel = [];
    localStorage.setItem(K, JSON.stringify({ tid, code, name: teamName }));
    board();
  }

  async function returnToTeamSelection() {
    if (!confirm("Return to the home screen and choose a team again? Your progress will remain saved.")) return;
    localStorage.removeItem(K);
    S = { sel: [] };
    off = 0;
    await gate();
  }

  async function gate(msg = "") {
    let p;
    try { p = await rpc("public_state"); } catch (e) { app.innerHTML = `<h1>Signal <em>Intercept</em></h1><div class="panel err">${esc(e.message)}</div>`; return; }
    app.innerHTML = `<h1>Signal <em>Intercept</em></h1><div class="panel">` + (p.open
      ? `<label for="tm" style="margin-top:0">Team</label><select id="tm">${p.teams.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}</select>
         <label for="cd">Access code</label><div class="password-field"><input id="cd" class="access-code" type="password" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Enter your team code" aria-describedby="er"><button type="button" class="password-toggle" id="cd-toggle" aria-label="Show access code">Show</button></div>
         <div class="err" id="er" aria-live="polite">${esc(msg)}</div><button class="btn" id="go">REQUEST ACCESS</button>`
      : `<b>Channel closed.</b><p style="margin:8px 0 0">Waiting for the host to open the game...</p>`) + `</div>`;
    const helpButton = document.createElement("button");
    helpButton.className = "btn ghost sm";
    helpButton.textContent = "NEED TECHNICAL HELP?";
    helpButton.onclick = openDebugSession;
    app.appendChild(helpButton);
    if (!p.open) return void setTimeout(gate, 4000);
    const codeInput = $("#cd");
    const error = $("#er");
    const codeToggle = $("#cd-toggle");
    codeToggle.onclick = () => {
      const show = codeInput.type === "password";
      codeInput.type = show ? "text" : "password";
      codeToggle.textContent = show ? "Hide" : "Show";
      codeToggle.setAttribute("aria-label", show ? "Hide access code" : "Show access code");
      codeInput.focus();
    };
    const go = async () => {
      const code = codeInput.value.trim();
      if (!code) {
        error.textContent = "Enter your team access code.";
        codeInput.focus();
        return;
      }
      try { await join($("#tm").value, code, $("#tm option:checked").textContent); }
      catch (e) {
        error.textContent = MSG[e.message] || e.message;
        codeInput.focus();
        codeInput.select();
      }
    };
    $("#go").onclick = go;
    codeInput.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        go();
      }
    });
  }

  function board() {
    const b = S.b, st = b.state, done = !!st.finishedAt, all = Object.keys(st.solved || {}).length === 9;
    if (done) S.sel = st.order;
    const L = i => b.letters[i];
    const tiles = Array.from({ length: 9 }, (_, i) => {
      const n = `<span class="n">${String(i + 1).padStart(2, "0")}</span>`;
      const position = b.positions && b.positions[i];
      const order = position == null ? "" : `<span class="rank">PRESS ${String(position + 1).padStart(2, "0")}</span>`;
      return st.solved[i] != null
        ? `<button class="tile ok ${S.sel.includes(i) ? "sel" : ""} ${done ? "fin" : ""}" data-i="${i}">${n}${order}<span class="L">${esc(L(i))}</span></button>`
        : `<button class="tile lock" data-i="${i}">${n}<span class="st">LOCKED</span><span class="go">Solve puzzle</span></button>`;
    }).join("");
    app.innerHTML = `<div class="top"><h1 style="font-size:24px;margin:0">Signal <em>Intercept</em></h1></div>
      <div class="bar" style="justify-content:flex-end"><button class="btn ghost sm" id="exit-team">EXIT / CHANGE TEAM</button></div>
      <div class="row">${Array.from({ length: 9 }, (_, i) => `<div class="slot ${S.sel[i] != null ? "on" : ""}">${S.sel[i] != null ? esc(L(S.sel[i])) : ""}</div>`).join("")}</div>
      <div style="margin-top:16px">${done ? `<div class="banner">Signal intercepted. Well done!</div>`
        : all ? `<div class="banner">All 9 letters found. Tap the tiles in the right order to spell the word.</div>`
        : `<p>Hover a tile and press Solve puzzle to reveal its letter.</p>`}</div>
      <div class="bar"><button class="btn ghost sm" id="debug-help">NEED TECHNICAL HELP?</button></div>
      <div class="grid">${tiles}</div>
      ${all && !done ? `<div class="bar" style="margin-top:16px"><button class="btn ghost" id="clr">CLEAR</button><button class="btn" id="sub" ${S.sel.length < 9 ? "disabled" : ""}>SUBMIT WORD</button></div><div class="err">${esc(S.msg || "")}</div>` : ""}`;
    S.msg = "";
    $("#exit-team").onclick = returnToTeamSelection;
    $("#debug-help").onclick = openDebugSession;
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
          ? shortAnswerField(q, qi)
          : (q.o || []).map((o, oi) => `<label class="opt" style="margin-top:0"><input type="radio" name="r${qi}" value="${oi}">${esc(o)}</label>`).join(""))
          + `<div class="err" id="e${qi}"></div><button class="btn sm" data-q="${qi}">Check</button>`;
        return `<div class="q" data-qi="${qi}">${q.img ? `<img src="${esc(q.img)}" alt="">` : ""}<p style="color:var(--ink);margin:0 0 8px">${esc(q.p)}</p>${body}</div>`;
      }).join("") + `</div>`;
    v.querySelectorAll(".short-answer").forEach(container => {
      const cells = Array.from(container.querySelectorAll(".short-cell"));
      const fillFrom = (start, text) => {
        const characters = Array.from(text.toUpperCase()).filter(character => !/\s/.test(character));
        cells.forEach((cell, index) => { if (index >= start) cell.value = ""; });
        characters.forEach((character, offset) => {
          if (cells[start + offset]) cells[start + offset].value = character;
        });
        const next = cells.findIndex((cell, index) => index >= start && !cell.value);
        (cells[next < 0 ? Math.min(start + characters.length, cells.length - 1) : next] || cells[cells.length - 1]).focus();
      };
      cells.forEach((cell, index) => {
        cell.addEventListener("input", () => {
          const characters = Array.from(cell.value.toUpperCase()).filter(character => !/\s/.test(character));
          cell.value = characters[0] || "";
          if (cell.value && cells[index + 1]) cells[index + 1].focus();
        });
        cell.addEventListener("keydown", event => {
          if (event.key === " ") event.preventDefault();
          else if (event.key === "Backspace" && !cell.value && cells[index - 1]) {
            event.preventDefault();
            cells[index - 1].value = "";
            cells[index - 1].focus();
          } else if (event.key === "ArrowLeft" && cells[index - 1]) {
            event.preventDefault();
            cells[index - 1].focus();
          } else if (event.key === "ArrowRight" && cells[index + 1]) {
            event.preventDefault();
            cells[index + 1].focus();
          }
        });
        cell.addEventListener("paste", event => {
          event.preventDefault();
          fillFrom(index, event.clipboardData.getData("text"));
        });
      });
    });
    document.body.appendChild(v);
    v.addEventListener("keydown", event => {
      if (event.key !== "Enter" || !event.target.matches(".short-cell, input[type=radio]")) return;
      const question = event.target.closest(".q");
      const check = question && v.querySelector(`[data-q="${question.dataset.qi}"]`);
      if (!check || check.disabled) return;
      event.preventDefault();
      check.click();
    });
    v.onclick = async e => {
      if (e.target.id === "x" || e.target === v) return v.remove();
      const qi = e.target.dataset.q; if (qi == null) return;
      const q = qs[qi], er = v.querySelector("#e" + qi);
      const shortAnswer = q.t === "short" ? v.querySelector("#a" + qi) : null;
      const a = shortAnswer ? readShortAnswer(shortAnswer, q) : (v.querySelector(`input[name=r${qi}]:checked`) || {}).value;
      if (shortAnswer) {
        const missing = Array.from(shortAnswer.querySelectorAll(".short-cell")).find(cell => !cell.value);
        if (missing) {
          er.textContent = "Fill in each answer space.";
          missing.focus();
          return;
        }
      }
      if (!a) return void (er.textContent = "Enter an answer.");
      e.target.disabled = true;
      try {
        const r = await rpc("check_answer", { tid: S.tid, tcode: S.code, tile: ti, qi: +qi, ans: String(a) });
        if (!r.correct) { er.textContent = "Not quite. Try again."; e.target.disabled = false; return; }
        st.q = st.q || {}; st.q[ti + "-" + qi] = 1; v.remove();
        if (r.solved) {
          st.solved[ti] = Date.now() + off;
          S.b.letters[ti] = r.letter;
          if (r.position != null) {
            S.b.positions = S.b.positions || {};
            S.b.positions[ti] = r.position;
          }
          board();
        } else modal(ti);
      } catch (x) { er.textContent = MSG[x.message] || x.message; e.target.disabled = false; }
    };
  }

  const saved = JSON.parse(localStorage.getItem(K) || "null");
  if (saved) { try { await join(saved.tid, saved.code, saved.name || ""); return; } catch { localStorage.removeItem(K); } }
  gate();
})();
