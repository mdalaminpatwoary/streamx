/* "Your private profile" block for checkout: the customer types the profile name and a 4-digit PIN while ordering,
   so nobody has to ask on WhatsApp. Used by the home-page cart checkout and by the service-page checkout.
   The rule for which plans need it is the same as api/_profreq.js. */
(function () {
  var PRIVATE_ONLY = ["Crunchyroll", "SonyLIV", "Amazon Prime Video", "Chorki"];
  /* item: { name, vr, v } as kept in the cart (vr is empty when a service has a single plan type) */
  function needs(it) {
    var name = String((it && it.name) || ""), plan = (it && it.vr ? it.vr + " \u00b7 " : "") + String((it && it.v) || "");
    if (/single/i.test(plan)) return false;
    if (name === "Entertainment Combo") return true;
    return PRIVATE_ONLY.indexOf(name) > -1 || /private|signature/i.test(plan);
  }
  var css = document.createElement("style");
  css.textContent = ".pq{margin:16px 0 4px;padding:15px 15px 13px;border:1px solid rgba(255,255,255,.1);border-radius:16px;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02))}" +
    ".pq[hidden]{display:none}.pq .pq-h{display:flex;align-items:center;gap:9px;font-weight:800;font-size:14.5px!important;color:#fff;margin:0 0 3px}.pq-h svg{flex:none;color:#ff6a5c}" +
    ".pq .pq-s{margin:0 0 12px;font-size:12.5px!important;line-height:1.5!important;color:#98a1bc}.pq-g{display:grid;grid-template-columns:1fr 128px;gap:10px}" +
    ".pq label{display:block;margin:0!important}.pq .pq-l{display:block;margin-bottom:6px;font-size:13px;font-weight:600;color:#c3cae3}" +
    ".pq input{width:100%}.pq .pq-pin{letter-spacing:.35em;text-align:center;font-weight:700}.pq .pq-pin::placeholder{letter-spacing:.2em}" +
    ".pq .pq-n{margin:9px 0 0;font-size:12px!important;line-height:1.45!important;color:#7f89a8}.pq-n b{color:#c3cae3;font-weight:600}" +
    "@media(max-width:420px){.pq-g{grid-template-columns:1fr 104px}}";
  document.head.appendChild(css);
  var LOCK = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

  /* mount(host): builds the block inside host (an empty element) and returns { show(items), read(), lines() } */
  function mount(host) {
    host.className = (host.className ? host.className + " " : "") + "pq"; host.hidden = true;
    host.innerHTML = '<p class="pq-h">' + LOCK + 'Your private profile</p><p class="pq-s">Choose the profile name and PIN you want. We set it up for you, so there is no need to message us.</p>' +
      '<div class="pq-g"><label><span class="pq-l">Profile name</span><input data-pq="n" type="text" autocomplete="off" maxlength="20" placeholder="e.g. Rafiq" spellcheck="false"></label>' +
      '<label><span class="pq-l">4-digit PIN</span><input class="pq-pin" data-pq="p" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="4" placeholder="\u2022\u2022\u2022\u2022"></label></div>' +
      '<p class="pq-n" data-pq="note"></p>';
    var n = host.querySelector('[data-pq="n"]'), p = host.querySelector('[data-pq="p"]'), note = host.querySelector('[data-pq="note"]');
    p.addEventListener("input", function () { p.value = p.value.replace(/\D/g, "").slice(0, 4); });
    return {
      /* items: the cart lines. Shows the block only when one of them needs a private profile. */
      show: function (items) {
        var k = (items || []).filter(needs).length;
        host.hidden = !k;
        note.innerHTML = k > 1 ? "Used for all <b>" + k + " private profiles</b> in this order." : "Letters and numbers, up to 20 characters. You can change the PIN later in the service.";
        return !!k;
      },
      visible: function () { return !host.hidden; },
      /* null when fine (or not needed), otherwise the message to show */
      check: function () {
        if (host.hidden) return null;
        var v = n.value.replace(/\s+/g, " ").trim();
        if (v.length < 2) { n.focus(); return "Enter the profile name you want (2 to 20 characters)."; }
        if (!/^\d{4}$/.test(p.value)) { p.focus(); return "Choose a 4-digit PIN for your profile."; }
        return null;
      },
      /* what to send to /api/checkout (undefined when not needed) */
      read: function () { return host.hidden ? undefined : { name: n.value.replace(/\s+/g, " ").trim(), pin: p.value }; },
      /* lines for the WhatsApp message when paying manually */
      lines: function () { return host.hidden ? [] : ["Profile name: " + n.value.replace(/\s+/g, " ").trim(), "Profile PIN: " + p.value]; }
    };
  }
  window.ProfReq = { needs: needs, mount: mount };
})();
