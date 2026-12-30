/* Manual payment methods: mobile banking, mobile recharge and bank accounts, with copy buttons and a WhatsApp confirm form.
   Used by the checkout pop-up and by the shareable /pay/ page.
   Logo files (optional): put them in assets/img/pay/ named as in LOGO below. Without a file, a coloured badge shows. */
(function () {
  const WA = (typeof WA_NUMBER !== "undefined" && WA_NUMBER) || "8801312850241";
  const RECHARGE_FEE = 0.05;
  const LOGO = { bkash: "bkash.webp", nagad: "nagad.webp", rocket: "rocket.webp", upay: "upay.webp", tap: "tap.webp", binance: "binance.svg?v=1", gp: "gp.webp", city: "bank-city.webp", brac: "bank-brac.webp", ific: "bank-ific.webp", prime: "bank-prime.webp" };
  const USDT_RATE = 120, usdt = (v) => (Math.ceil(v / USDT_RATE * 100) / 100).toFixed(2);
  const N1 = "01309009329", N2 = "01312850241", N3 = "01956476739";
  const BANKS = [
    { k: "prime", name: "Prime Bank", c: "#c8102e", ini: "PB", rows: [["Account name", "Md. Al-Amin Patwoary"], ["Account number", "2186213026702"], ["Type", "Prime Savings Account"], ["Branch", "Jatrabari"], ["Routing number", "170273220"]] },
    { k: "brac", name: "BRAC Bank", c: "#0072bc", ini: "BR", rows: [["Account name", "Md. Al-Amin Patwoary"], ["Account number", "1060251990001"], ["Type", "Savings"], ["Branch", "Dhaka South > Demra SME"], ["Routing number", "060271495"]] },
    { k: "ific", name: "IFIC Bank", c: "#00923f", ini: "IF", rows: [["Account name", "Md Al Amin Patwoary"], ["Account number", "0230143018811"], ["Type", "Savings"], ["Branch", "Konapara"], ["Routing number", "120273746"]] },
    { k: "city", name: "The City Bank", c: "#e30613", ini: "CB", rows: [["Account name", "MD. AL-AMIN PATWOARY"], ["Account number", "2104034777001"], ["Type", "General Savings A/C"], ["Branch", "Jatrabari Branch"], ["Routing number", "225273238"]] },
  ];
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const tk = (n) => "৳" + Number(n).toLocaleString("en-US");
  const COPY = '<svg class="i-cp" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg><svg class="i-ok" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const cp = (v, l) => `<button type="button" class="mp-cp" data-cp="${esc(v)}" aria-label="Copy ${esc(l)}" title="Copy">${COPY}</button>`;
  const lg = (k, ini, c, alt) => `<span class="mp-lg" style="--c:${c}">${LOGO[k] ? `<img src="/assets/img/pay/${LOGO[k]}" alt="${esc(alt)}" ${k === "bkash" || k === "nagad" || k === "rocket" || k === "upay" ? 'decoding="async"' : 'loading="lazy"'} onerror="this.remove()">` : ""}<i>${ini}</i></span>`;
  const row = (l, v) => `<div class="mp-r"><span>${esc(l)}</span><b>${esc(v)}</b>${cp(v, l)}</div>`;

  const amtNote = '<div class="mp-amt" data-amt hidden></div>';
  const opt = (k, ini, c, name, tag, via, body, logos, showT) => `<details class="mp-o" style="--c:${c}" data-via="${via}"><summary>${logos || lg(k, ini, c, name)}<span class="mp-ot${showT ? "" : " sr"}"><b>${name}</b><small>${tag}</small></span><i class="mp-chev" aria-hidden="true"></i></summary><div class="mp-ob">${body}${amtNote}</div></details>`;
  const bankBody = BANKS.map((b) => `<details class="mp-b" style="--c:${b.c}" data-via="${b.name}"><summary>${lg(b.k, b.ini, b.c, b.name)}<b class="sr">${b.name}</b><i class="mp-chev" aria-hidden="true"></i></summary><div class="mp-bd">${b.rows.map((r) => row(r[0], r[1])).join("")}</div></details>`).join("");
  function html(cfg) {
    return `<ol class="mp-steps"><li>Choose how you want to pay.</li><li>Send the exact total, then enter your payment reference.</li><li>${cfg.submit ? "Tap Submit payment. We verify it and activate your plan." : "Confirm on WhatsApp. We verify the payment and deliver."}</li></ol>
<div class="mp-list">
${opt("bkash", "bK", "#e2136e", "bKash", "Personal or Merchant", "bKash", `<div class="mp-sub"><p>Personal · Send Money</p>${row("Number", N1)}</div><div class="mp-sub"><p>Merchant · Payment</p>${row("Number", N2)}</div>`)}
${opt("nagad", "NG", "#f6602b", "Nagad", "Personal", "Nagad", `<div class="mp-sub"><p>Personal · Send Money</p>${row("Number", N3)}</div>`)}
${opt("rocket", "RK", "#8c3494", "Rocket", "Personal", "Rocket", `<div class="mp-sub"><p>Personal · Send Money</p>${row("Number", N3)}</div>`)}
${opt("upay", "UP", "#f5b800", "Upay", "Personal", "Upay", `<div class="mp-sub"><p>Personal · Send Money</p>${row("Number", N3)}</div>`)}
${opt("tap", "tap", "#2e9b4f", "Tap", "Personal", "Tap", `<div class="mp-sub"><p>Personal · Send Money or Cash In</p>${row("Number", N3)}</div>`)}
${opt("binance", "BN", "#f0b90b", "Binance", "Binance Pay", "Binance", row("Binance ID", "766046236") + row("Name", "mdalaminpatwoary"), null, true)}
${opt("gp", "GP", "#00a1e0", "Mobile Recharge", "Grameenphone · +5% extra", "Grameenphone recharge", row("Number", N1), "", false)}
${opt("", "", "#4F6BFF", "Bank Transfer", BANKS.length + " banks", "Bank transfer", `<div class="mp-bl">${bankBody}</div>`, `<span class="mp-lgs">${BANKS.map((b) => lg(b.k, b.ini, b.c, b.name)).join("")}</span>`)}
</div>
<div class="mp-f">
  <div class="mp-h" data-h hidden>Your details</div>
  <label><span class="pay-l">Your name</span><input class="pm-in" data-f="name" type="text" autocomplete="name" placeholder="e.g. Rafiq Ahmed" maxlength="60"></label>
  <div class="mp-fa" data-amtwrap hidden><label><span class="pay-l">Amount you paid (৳)</span><input class="pm-in" data-f="amt" type="number" inputmode="decimal" min="1" placeholder="e.g. 450"></label></div>
  <div class="mp-fc" data-contact hidden>
    <label><span class="pay-l">Your mobile number <em style="font-style:normal;opacity:.55">(for updates)</em></span><input class="pm-in" data-f="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="01XXXXXXXXX" maxlength="20"></label>
    <label><span class="pay-l">Email</span><input class="pm-in" data-f="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="you@example.com" maxlength="120"></label>
    <div class="mp-acct" data-acct><span class="mp-acct-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg></span><p data-acct-t>Your StreamX account opens with this email. Sign in with it any time to see your plans and renew.</p></div>
  </div>
  <div class="mp-h" data-h hidden>Payment</div>
  <label><span class="pay-l" data-txl>Transaction ID or sender number</span><input class="pm-in" data-f="tx" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="e.g. 9A7B6C5D4E or 01XXXXXXXXX" maxlength="40"></label>
  <p class="pay-err" data-err role="alert"></p>
  <button class="btn mp-subm" type="button" hidden>Submit payment</button>
  <button class="btn wa mp-go" type="button">Confirm on WhatsApp ↗</button>
  <p class="pay-agree">Delivery starts after we verify the payment. If the amount or ID doesn't match, we will message you. See our <a href="/refund-policy/" target="_blank" rel="noopener">Refund Policy</a>.</p>
</div>`;
  }

  /* cfg: { getTotal(): number|null, getLines(): string[], askAmount: bool, onName(n) } */
  function mount(root, cfg) {
    cfg = cfg || {};
    root.classList.add("pm");
    root.innerHTML = html(cfg);
    const q = (s) => root.querySelector(s), f = (n) => q('[data-f="' + n + '"]');
    function refresh() {
      const kn = cfg.knownName && cfg.knownName(), nl = f("name").closest("label");   // signed in and the name is known: no name box
      if (kn) { f("name").value = kn; nl.style.display = "none"; } else nl.style.display = "";
      q("[data-amtwrap]").hidden = !cfg.askAmount;
      const t = cfg.getTotal && cfg.getTotal(), amt = f("amt"), v = t || (amt && Number(amt.value)) || 0;
      root.querySelectorAll("[data-amt]").forEach((p) => {
        p.hidden = !v; if (!v) return;
        const rc = p.closest(".mp-o").dataset.via === "Grameenphone recharge", pay = rc ? Math.ceil(v * (1 + RECHARGE_FEE)) : v;
        if (p.closest(".mp-o").dataset.via === "Binance") { const u = usdt(v); p.innerHTML = `<div class="mp-amt-r"><span>Amount to send</span><b>${u} USDT</b></div>${cp(u, "amount")}`; return; }
        p.innerHTML = `<div class="mp-amt-r"><span>${rc ? "Recharge amount" : "Amount to pay"}</span><b>${tk(pay)}</b></div>${cp(String(pay), "amount")}` + (rc ? `<small>${tk(v)} + 5% recharge charge (${tk(pay - v)})</small>` : "");
      });
    }
    const refKind = (v) => v === "Binance" ? { l: "Order ID or Binance user name", ph: "e.g. 123456789 or username" }
      : (v === "Bank transfer" || BANKS.some((b) => b.name === v)) ? { l: "Reference number or Bank Account Number", ph: "e.g. reference no. or your account no." }
      : { l: "Transaction ID or sender number", ph: "e.g. 9A7B6C5D4E or 01XXXXXXXXX" };
    const setVia = (v) => { via = v || ""; const k = refKind(via); q("[data-txl]").textContent = k.l; f("tx").placeholder = k.ph; };
    // One option open at a time; opening one fills "Paid with"
    root.addEventListener("toggle", (e) => {
      const d = e.target;
      if (!d.open) { if (!root.querySelector(".mp-o[open]")) setVia(""); else if (d.classList.contains("mp-b")) setVia(d.closest(".mp-o").dataset.via); return; }
      if (d.classList.contains("mp-o")) {
        root.querySelectorAll(".mp-o[open]").forEach((o) => { if (o !== d) o.open = false; });
        const b1 = d.querySelector(".mp-b[open]"); setVia(b1 ? b1.dataset.via : d.dataset.via);
        setTimeout(() => d.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
      } else if (d.classList.contains("mp-b")) {
        d.parentNode.querySelectorAll(".mp-b[open]").forEach((o) => { if (o !== d) o.open = false; });
        setVia(d.dataset.via);
      }
    }, true);
    refresh();
    if (f("amt")) f("amt").addEventListener("input", refresh);
    root.addEventListener("click", (e) => {
      const b = e.target.closest(".mp-cp"); if (!b) return;
      const v = b.dataset.cp, done = () => { b.classList.add("ok"); setTimeout(() => b.classList.remove("ok"), 1500); };
      const old = () => { const t = document.createElement("textarea"); t.value = v; t.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); done(); } catch (x) {} t.remove(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, old); else old();
    });
    /* a plain block, not a <form>: this panel also sits inside the checkout pop-ups, which are forms already */
    const submitPm = (e) => {
      e.preventDefault();
      const name = f("name").value.trim(), tx = f("tx").value.trim().replace(/\s+/g, ""), er = q("[data-err]");
      const pre = cfg.validate && cfg.validate(); if (pre) return (er.textContent = pre);
      const t = cfg.getTotal && cfg.getTotal(), amt = t || Number(f("amt") && f("amt").value) || 0;
      if (name.length < 2) return (er.textContent = "Please enter your name.");
      if (cfg.askAmount && !(amt > 0)) return (er.textContent = "Enter the amount you paid.");
      if (!via) return (er.textContent = "Tap the option you paid with above.");
      if (tx.length < 4) return (er.textContent = "Enter your " + refKind(via).l.replace(/^./, (c) => c.toLowerCase()).replace("Binance", "Binance") + ".");
      er.textContent = ""; if (cfg.onName) cfg.onName(name);
      const lines = (cfg.getLines && cfg.getLines()) || [];
      const msg = "Hi StreamX! I paid manually.\n\n" + (lines.length ? lines.join("\n") + "\n" : "") + (amt ? (via === "Binance" ? "Order total: " + tk(amt) + "\nPaid: " + usdt(amt) + " USDT\n" : via === "Grameenphone recharge" ? "Order total: " + tk(amt) + "\nRecharged: " + tk(Math.ceil(amt * (1 + RECHARGE_FEE))) + " (incl. 5% recharge charge)\n" : "Amount paid: " + tk(amt) + "\n") : "") + "Paid with: " + via + "\n" + refKind(via).l + ": " + tx + "\nName: " + name;
      window.open("https://wa.me/" + WA + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
    };
    q(".mp-go").addEventListener("click", submitPm);
    /* "Submit payment": saves the payment for review (shop checks it in Admin), then offers WhatsApp with the reference. Only where the page can submit an order (checkout). */
    const sub = q(".mp-subm");
    if (cfg.contact) { q("[data-contact]").hidden = false; root.querySelectorAll("[data-h]").forEach((h) => { h.hidden = false; }); }
    if (cfg.submit) {
      sub.hidden = false; q(".mp-go").classList.add("mp-alt"); q(".mp-go").textContent = "Or confirm on WhatsApp ↗";
      sub.addEventListener("click", async () => {
        const name = f("name").value.trim(), tx = f("tx").value.trim().replace(/\s+/g, ""), er = q("[data-err]");
        const pre = cfg.validate && cfg.validate(); if (pre) return (er.textContent = pre);
        const t = cfg.getTotal && cfg.getTotal(), amt = t || Number(f("amt") && f("amt").value) || 0;
        if (name.length < 2) return (er.textContent = "Please enter your name.");
        if (cfg.contact && String((f("phone") || {}).value || "").replace(/\D/g, "").length < 10) return (er.textContent = "Enter your mobile number so we can reach you.");
        if (cfg.contact && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String((f("email") || {}).value || "").trim())) return (er.textContent = "Enter a valid email. Your StreamX account opens with it.");
        if (!via) return (er.textContent = "Tap the option you paid with above.");
        if (tx.length < 4) return (er.textContent = "Enter your " + refKind(via).l.replace(/^./, (c) => c.toLowerCase()) + ".");
        er.textContent = ""; if (cfg.onName) cfg.onName(name);
        sub.disabled = true; sub.classList.add("busy"); const lb = sub.textContent; sub.textContent = "Submitting…";
        try {
          const r = await cfg.submit({ method: via, tx, amt: Number(f("amt") && f("amt").value) || 0, name, phone: cfg.contact ? f("phone").value.trim() : "", email: cfg.contact ? f("email").value.trim() : "" });
          const ref = String(r.ref || ""), lines = (cfg.getLines && cfg.getLines()) || [];
          const msg = "Hi StreamX! I submitted my payment.\n\nReference: " + ref + "\n" + (lines.length ? lines.join("\n") + "\n" : "") + "Paid with: " + via + "\nTransaction ID / number: " + tx + "\nName: " + name;
          const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
          root.querySelector(".mp-f").outerHTML = `<div class="mp-done" role="status" tabindex="-1"><span class="mp-ok" aria-hidden="true">✓</span><b>Payment submitted</b><p>Thank you. We are checking your payment now.</p><ul class="mp-next"><li><i>1</i><span>We match your Transaction ID with our records. This usually takes a few hours, and sooner during the day.</span></li><li><i>2</i><span>Your plan is activated and we email you.</span></li><li><i>3</i><span>Sign in to your StreamX account to see it.</span></li></ul><div class="mp-ref"><span>Reference</span><b>${esc(ref)}</b></div><a class="mp-acc" href="/account/">View my account</a><a class="btn wa mp-go2" href="https://wa.me/${WA}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Message us on WhatsApp ↗</a><small>Optional. It helps us find your payment faster.</small></div>`;
          root.querySelectorAll(".mp-o").forEach((o) => { o.style.display = "none"; }); const dn = root.querySelector(".mp-done"); if (dn) { dn.scrollIntoView({ behavior: "smooth", block: "center" }); dn.focus({ preventScroll: true }); }
          if (cfg.onDone) cfg.onDone(r);
        } catch (x) { er.textContent = (x && x.message) || "Could not submit. Please use WhatsApp instead."; sub.disabled = false; sub.classList.remove("busy"); sub.textContent = lb; }
      });
    }
    root.querySelector(".mp-f").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.stopPropagation(); submitPm(e); } });
    return { refresh, setContact: (c) => { c = c || {}; if (c.phone && !f("phone").value) f("phone").value = c.phone; if (c.email && !f("email").value) f("email").value = c.email; if (c.email && c.locked) { f("email").readOnly = true; f("email").classList.add("mp-lock"); const t = q("[data-acct-t]"); if (t) t.textContent = "Signed in. This payment and your plan go to your StreamX account (" + c.email + ")."; } }, setName: (n) => { if (n && !f("name").value) f("name").value = n; }, reset: () => { q("[data-err]").textContent = ""; } };
  }
  window.PayMethods = { mount };
})();
