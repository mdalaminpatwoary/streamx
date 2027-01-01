/* Digital receipt: draws a branded A4 receipt on a canvas and saves it as a one-page PDF (no libraries). */
(function () {
  "use strict";
  var W = 1240, H = 1754, RED = "#ed3124", INK = "#12162b", MUT = "#6b7390", LINE = "#e6e8f0", BG = "#f6f7fb";
  var sxPn = function (s) { return String(s == null ? "" : s).replace(/(Student )?\bPack ([1-4])\b/g, function (m, a, n) { return a ? m : "Student Pack " + n; }); };   /* display only */
  var FONT = "Manrope, 'Segoe UI', system-ui, -apple-system, Arial, sans-serif";
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var taka = function (n) { return "BDT " + Number(n).toLocaleString("en-US"); };
  var dBD = function (iso) { var d = new Date(Date.parse(iso) + 6 * 3600000); return d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear(); };
  var dTime = function (iso) { var d = new Date(Date.parse(iso) + 6 * 3600000), h = d.getUTCHours(), m = d.getUTCMinutes(); return d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear() + ", " + (h % 12 || 12) + ":" + (m < 10 ? "0" : "") + m + " " + (h < 12 ? "AM" : "PM"); };
  var dDay = function (iso) { var d = new Date(iso + "T00:00:00Z"); return d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear(); };

  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fit(c, t, max) { t = String(t); if (c.measureText(t).width <= max) return t; while (t.length > 2 && c.measureText(t + "…").width > max) t = t.slice(0, -1); return t.replace(/\s+$/, "") + "…"; }
  function txt(c, t, x, y, o) { o = o || {}; c.font = (o.w || 500) + " " + (o.s || 26) + "px " + FONT; c.fillStyle = o.c || INK; c.textAlign = o.a || "left"; c.textBaseline = "alphabetic"; c.fillText(o.m ? fit(c, t, o.m) : t, x, y); }

  function draw(o, who, logo, qr) {
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    // header band
    var g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, "#0f1226"); g.addColorStop(1, "#2a1030"); c.fillStyle = g; c.fillRect(0, 0, W, 250);
    c.fillStyle = RED; c.fillRect(0, 250, W, 8);
    if (logo) { c.save(); rr(c, 80, 62, 96, 96, 22); c.clip(); c.drawImage(logo, 80, 62, 96, 96); c.restore(); }
    txt(c, "StreamX", 200, 112, { w: 800, s: 44, c: "#fff" });
    txt(c, "streamx.bd", 200, 152, { s: 23, c: "#b9c0e0" });
    txt(c, "RECEIPT", W - 80, 112, { w: 800, s: 54, c: "#fff", a: "right" });
    txt(c, "Digital receipt", W - 80, 152, { s: 23, c: "#b9c0e0", a: "right" });

    var off = o.kind === "offline", ok = o.delivery === "delivered";
    var no = "#" + String(o.id).slice(-8).toUpperCase();
    // meta row
    var y = 340;
    var meta = [["RECEIPT NO.", no], ["DATE", dBD(o.date)], ["CHANNEL", off ? (o.channel || "StreamX") : "Online"]];
    meta.forEach(function (m, i) { var x = 80 + i * 330; txt(c, m[0], x, y, { w: 700, s: 20, c: MUT }); txt(c, m[1], x, y + 40, { w: 800, s: 32, m: 300 }); });
    // status pill
    var st = off || ok ? "PAID" : "PAYMENT RECEIVED", sw = 40 + st.length * 15;
    rr(c, W - 80 - sw, y - 28, sw, 56, 28); c.fillStyle = "#e3f8ee"; c.fill();
    txt(c, st, W - 80 - sw / 2, y + 8, { w: 800, s: 22, c: "#0f9d58", a: "center" });
    c.fillStyle = LINE; c.fillRect(80, 420, W - 160, 2);

    // billed to
    y = 490;
    txt(c, "BILLED TO", 80, y, { w: 700, s: 20, c: MUT });
    var line = y + 44;
    if (who.name) { txt(c, who.name, 80, line, { w: 800, s: 32, m: 520 }); line += 40; }
    txt(c, who.email, 80, line, { s: 26, c: INK, m: 520 }); line += 36;
    if (who.phone) txt(c, who.phone, 80, line, { s: 26, c: MUT });
    // payment box
    var pay = [];
    if (off) { pay.push(["Method", o.pay_method || "—"]); if (o.txn_id) pay.push(["Transaction ID", o.txn_id]); if (o.end) pay.push(["Valid until", dDay(o.end)]); }
    else {
      var rn = (window.sxOrders || []).some(function (x) { return x !== o && (Date.parse(x.date) || 0) < (Date.parse(o.date) || 0) && (x.lines || []).some(function (l) { return (o.lines || []).some(function (m) { return m.name === l.name; }); }); });   /* an earlier purchase of the same service: this one is a renewal */
      pay.push(["Method", o.pay_method || "Online payment"]); if (o.txn_id) pay.push(["Transaction ID", o.txn_id]); pay.push(["Paid on", dTime(o.date)]); var vf = o.valid_from ? dDay(o.valid_from) : "", vt = o.valid_to ? dDay(o.valid_to) : "";
      if (ok && rn && vf && vt) pay.push(["Plan extended", vf.replace(/ \d{4}$/, "") + " \u2192 " + vt]);
      else { pay.push([rn ? "Renewal" : "Delivery", ok ? (rn ? "Plan extended" : "Delivered") : "Processing"]); if (ok && vt) pay.push(["Valid until", vt]); }
    }
    // table
    var ty = 680;
    rr(c, 80, ty, W - 160, 64, 14); c.fillStyle = BG; c.fill();
    txt(c, "ITEM", 108, ty + 41, { w: 800, s: 20, c: MUT }); txt(c, "QTY", 800, ty + 41, { w: 800, s: 20, c: MUT, a: "center" }); txt(c, "AMOUNT", W - 108, ty + 41, { w: 800, s: 20, c: MUT, a: "right" });
    var ry = ty + 64, total = 0, priced = o.lines.length > 0;
    o.lines.forEach(function (l) {
      var q = l.q || 1, amt = l.price > 0 ? l.price * q : 0; if (!(l.price > 0)) priced = false; total += amt;
      txt(c, l.name, 108, ry + 50, { w: 800, s: 30, m: 560 });
      if (l.plan) txt(c, sxPn(l.plan), 108, ry + 86, { s: 23, c: MUT, m: 560 });
      txt(c, "× " + q, 800, ry + 50, { w: 600, s: 26, c: MUT, a: "center" });
      txt(c, amt ? taka(amt) : "—", W - 108, ry + 50, { w: 800, s: 28, a: "right" });
      c.fillStyle = LINE; c.fillRect(108, ry + 112, W - 216, 2); ry += 124;
    });
    // payment details (left) beside the total (right): a quiet two-column grid, same label-above-value style as the top of the page
    ry += 20;
    var cx = 80, cw = 610, cy = ry, prow = Math.ceil(pay.length / 2), ch = Math.max(132, 28 + prow * 84);
    rr(c, cx, cy, cw, ch, 18); c.fillStyle = "#fff"; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke();
    c.save(); rr(c, cx, cy, cw, ch, 18); c.clip(); c.fillStyle = RED; c.fillRect(cx, cy, 7, ch); c.restore();
    pay.forEach(function (p, i) {
      var col = i % 2, row = Math.floor(i / 2), px = cx + 40 + col * 280, py = cy + 18 + row * 84;
      txt(c, p[0].toUpperCase(), px, py + 28, { w: 700, s: 18, c: MUT });
      txt(c, p[1], px, py + 62, { w: 700, s: 24 });
    });
    var cardEnd = cy + ch;
    if (priced && total) {   // the total: a sibling of the details card (white, thin border), amount in brand red
      var tx = W - 80 - 430, th = ch;
      rr(c, tx, ry, 430, th, 18); c.fillStyle = "#fff6f5"; c.fill(); c.strokeStyle = "#f5d2ce"; c.lineWidth = 2; c.stroke();
      txt(c, "TOTAL PAID", tx + 34, ry + 46, { w: 700, s: 18, c: MUT });
      txt(c, taka(total), tx + 34, ry + th - 34, { w: 800, s: th > 150 ? 56 : 48, c: RED });
      ry += th;
    } else { txt(c, "Amount not recorded for this purchase.", W - 80, ry + 30, { s: 23, c: MUT, a: "right" }); ry += 30; }
    ry = Math.max(ry, cardEnd);

    // footer
    var fy = H - 300;
    c.fillStyle = LINE; c.fillRect(80, fy, W - 160, 2);
    txt(c, "Thank you for choosing StreamX.", 80, fy + 62, { w: 800, s: 32 });
    txt(c, "Need help with this order? Message us on WhatsApp +880 1312-850241.", 80, fy + 106, { s: 24, c: MUT });
    txt(c, "See your plans and receipts anytime at streamx.bd/account", 80, fy + 142, { s: 24, c: MUT });
    txt(c, "This is a computer-generated receipt and does not need a signature. It is proof of purchase, not a tax invoice.", 80, fy + 210, { s: 21, c: MUT });
    txt(c, "Generated " + dBD(new Date().toISOString()), 80, fy + 244, { s: 20, c: "#9aa1bd" });
    if (qr) {   // scan to message support on WhatsApp, with this receipt number filled in
      try {
        var q = qr(0, "H"); q.addData("https://wa.me/8801312850241?text=" + encodeURIComponent("Hi StreamX, I need help with receipt " + no)); q.make();
        var n = q.getModuleCount(), cell = Math.floor(150 / (n + 2)), size = cell * (n + 2), qx = W - 80 - size, qy = fy + 24;
        rr(c, qx - 6, qy - 6, size + 12, size + 12, 14); c.fillStyle = "#fff"; c.fill(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke();
        c.fillStyle = INK; for (var r0 = 0; r0 < n; r0++) for (var c0 = 0; c0 < n; c0++) if (q.isDark(r0, c0)) c.fillRect(qx + (c0 + 1) * cell, qy + (r0 + 1) * cell, cell, cell);
        if (logo) { var ls = Math.round(size * 0.22), lx = qx + (size - ls) / 2, ly = qy + (size - ls) / 2; rr(c, lx - 6, ly - 6, ls + 12, ls + 12, 12); c.fillStyle = "#fff"; c.fill(); c.save(); rr(c, lx, ly, ls, ls, 9); c.clip(); c.drawImage(logo, lx, ly, ls, ls); c.restore(); }   /* StreamX logo in the middle: the highest error-correction level keeps it scannable */
        txt(c, "Scan for support", qx + size / 2, qy + size + 36, { w: 700, s: 18, c: MUT, a: "center" });
      } catch (e) { /* no QR */ }
    }
    c.fillStyle = RED; c.fillRect(0, H - 14, W, 14);
    return cv;
  }

  /* One-page A4 PDF holding the receipt as a JPEG. */
  function pdf(cv) {
    var b64 = cv.toDataURL("image/jpeg", 0.92).split(",")[1], bin = atob(b64), n = bin.length, img = new Uint8Array(n);
    for (var i = 0; i < n; i++) img[i] = bin.charCodeAt(i);
    var enc = new TextEncoder(), parts = [], off = [], len = 0;
    var push = function (d) { var u = typeof d === "string" ? enc.encode(d) : d; parts.push(u); len += u.length; };
    var obj = function (s) { off.push(len); push(s); };
    push("%PDF-1.4\n");
    obj("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    obj("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    obj("3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n");
    off.push(len); push("4 0 obj\n<< /Type /XObject /Subtype /Image /Width " + cv.width + " /Height " + cv.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + n + " >>\nstream\n"); push(img); push("\nendstream\nendobj\n");
    var cs = "q 595.28 0 0 841.89 0 0 cm /Im0 Do Q";
    obj("5 0 obj\n<< /Length " + cs.length + " >>\nstream\n" + cs + "\nendstream\nendobj\n");
    var xr = len; push("xref\n0 6\n0000000000 65535 f \n");
    off.forEach(function (o) { push(("0000000000" + o).slice(-10) + " 00000 n \n"); });
    push("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xr + "\n%%EOF");
    return new Blob(parts, { type: "application/pdf" });
  }

  function loadLogo() { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = "/assets/img/brand/logo.png"; }); }

  /* The small QR library loads only when a receipt is drawn; without it the receipt simply has no QR. */
  function loadQr() { return new Promise(function (res) { if (window.qrcode) return res(window.qrcode); var sc = document.createElement("script"); sc.src = "/assets/js/features/qr.js?v=20261227q1"; sc.onload = function () { res(window.qrcode || null); }; sc.onerror = function () { res(null); }; document.head.appendChild(sc); }); }

  /* Draw the receipt for order number idx; resolves with { cv, o }. */
  function build(idx) {
    var o = (window.sxOrders || [])[+idx], who = window.sxWho || {}; if (!o) return Promise.reject();
    var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return Promise.all([loadQr(), loadLogo(), fontsReady]).then(function (r) { return { cv: draw(o, who, r[1], r[0]), o: o }; });
  }
  function save(x) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(pdf(x.cv)); a.download = "StreamX-receipt-" + String(x.o.id).slice(-8).toUpperCase() + ".pdf";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function run(btn) {
    var label = btn.querySelector("span"), old = label.textContent; btn.disabled = true; label.textContent = "Preparing…";
    build(btn.dataset.rc).then(function (x) { save(x); label.textContent = "Saved"; btn.classList.add("ok"); })
      .catch(function () { label.textContent = "Try again"; }).then(function () { setTimeout(function () { label.textContent = old; btn.disabled = false; btn.classList.remove("ok"); }, 1800); });
  }

  /* View on screen: the receipt opens in a window with Download and Close; Esc or a tap outside closes it. */
  function css() {
    if (document.getElementById("rvcss")) return;
    var st = document.createElement("style"); st.id = "rvcss";
    st.textContent = ".rv{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;background:rgba(5,7,16,.78);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);padding:max(14px,env(safe-area-inset-top,0px)) 14px max(14px,env(safe-area-inset-bottom,0px));font-family:Manrope,system-ui,sans-serif}" +
      ".rv-bar{width:100%;max-width:760px;display:flex;align-items:center;gap:10px;padding:0 2px 12px;color:#f4f6ff}.rv-bar b{flex:1;min-width:0;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".rv-b{appearance:none;display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 16px;border-radius:99px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#f4f6ff;font:700 13.5px Manrope,system-ui,sans-serif;cursor:pointer}.rv-b:hover{background:rgba(255,255,255,.16)}.rv-b.pri{border:0;background:linear-gradient(90deg,#ed3124,#ff4f3f)}.rv-b svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
      ".rv-sc{flex:1;min-height:0;width:100%;max-width:760px;overflow:auto;border-radius:16px;background:#0b0e1f;box-shadow:0 30px 80px -30px #000;-webkit-overflow-scrolling:touch}.rv-sc img{display:block;width:100%;height:auto}.rv-ld{padding:60px 20px;text-align:center;color:#98a1bc}" +
      "@media(max-width:480px){.rv-b span{display:none}.rv-b{padding:0 13px}}@media print{.rv{display:none}}";
    document.head.appendChild(st);
  }
  function view(btn) {
    css(); var prev = document.activeElement, old = document.body.style.overflow;
    var m = document.createElement("div"); m.className = "rv"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", "Receipt");
    m.innerHTML = '<div class="rv-bar"><b>Receipt</b><button type="button" class="rv-b pri" data-rvd><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M5 21h14"/></svg><span>Download</span></button><button type="button" class="rv-b" data-rvx aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg><span>Close</span></button></div><div class="rv-sc"><div class="rv-ld">Preparing your receipt…</div></div>';
    document.body.appendChild(m); document.body.style.overflow = "hidden";
    var cur = null, close = function () { m.remove(); document.body.style.overflow = old; document.removeEventListener("keydown", key); if (prev && prev.focus) prev.focus(); };
    var key = function (e) { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", key);
    m.addEventListener("click", function (e) { if (e.target === m || e.target.closest("[data-rvx]")) close(); else if (e.target.closest("[data-rvd]") && cur) save(cur); });
    m.querySelector("[data-rvx]").focus();
    build(btn.dataset.rv).then(function (x) {
      cur = x; var im = new Image(); im.alt = "Receipt for order #" + String(x.o.id).slice(-8).toUpperCase(); im.src = x.cv.toDataURL("image/jpeg", 0.92);
      m.querySelector(".rv-bar>b").textContent = "Receipt #" + String(x.o.id).slice(-8).toUpperCase();
      var sc = m.querySelector(".rv-sc"); sc.innerHTML = ""; sc.appendChild(im);
    }).catch(function () { m.querySelector(".rv-sc").innerHTML = '<div class="rv-ld">Could not prepare the receipt. Please close and try again.</div>'; });
  }
  document.addEventListener("click", function (e) { var v = e.target.closest && e.target.closest("[data-rv]"); if (v) return view(v); var b = e.target.closest && e.target.closest("[data-rc]"); if (b) run(b); });
})();
