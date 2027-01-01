/* StreamX inbox reader (read-only).
   Paste this into a new Apps Script project signed in as the inbox you want to read (streamx.com.bd@gmail.com),
   change SECRET to a long random text, then Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
   Copy the Web app URL and the SECRET into Vercel as INBOX_WEBHOOK_URL and INBOX_WEBHOOK_SECRET.
   The script can only READ mail: it never sends, deletes, archives or marks anything as read.
   Updating later: paste the new code, then Deploy > Manage deployments > pencil > Version: New version > Deploy (the URL stays the same). */
var SECRET = "CHANGE_ME";

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function raw(js) { return ContentService.createTextOutput(js).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  try {
    var b = JSON.parse(e.postData.contents);
    if (!SECRET || SECRET === "CHANGE_ME" || b.secret !== SECRET) return out({ ok: false, error: "unauthorized" });
    var cache = CacheService.getScriptCache();
    if (b.action === "ping") return out({ ok: true });
    if (b.action === "list") {
      var start = Math.max(0, parseInt(b.start, 10) || 0), limit = Math.min(30, Math.max(1, parseInt(b.limit, 10) || 20)), q = String(b.q || "in:inbox").slice(0, 200);
      /* The same page asked again within 30 seconds (Refresh, auto-refresh, a second tab) is answered from the script cache */
      var ck = "l:" + start + ":" + limit + ":" + q, hit = ck.length < 240 && !b.fresh ? cache.get(ck) : null;
      if (hit) return raw(hit);
      /* Gmail's search can leave recently updated threads below older ones, so read a small window past this page and sort it by real last-message time */
      var pool = GmailApp.search(q, 0, Math.min(40, start + limit + 6)).map(function (t) { return { t: t, d: t.getLastMessageDate().getTime() }; });
      pool.sort(function (x, y) { return y.d - x.d; });
      var threads = pool.slice(start, start + limit).map(function (x) { return x.t; });
      var all = threads.length ? GmailApp.getMessagesForThreads(threads) : []; /* one batch call instead of one per thread */
      var res = { ok: true, more: start + limit < pool.length, unread: GmailApp.getInboxUnreadCount(), rows: threads.map(function (t, i) {
        var ms = all[i], last = ms[ms.length - 1];
        return { id: t.getId(), subject: t.getFirstMessageSubject() || "(no subject)", from: last.getFrom(), date: last.getDate().toISOString(), unread: t.isUnread(), count: ms.length, snippet: last.getPlainBody().replace(/\s+/g, " ").slice(0, 160) };
      }) };
      var js = JSON.stringify(res); if (ck.length < 240 && js.length < 90000) { try { cache.put(ck, js, 30); } catch (x) { /* cache is optional */ } }
      return raw(js);
    }
    if (b.action === "get") {
      var id = String(b.id || ""), tk = "t:" + id, th0 = id.length < 100 && !b.fresh ? cache.get(tk) : null;
      if (th0) return raw(th0);
      var th = GmailApp.getThreadById(id);
      if (!th) return out({ ok: false, error: "not found" });
      var tj = JSON.stringify({ ok: true, subject: th.getFirstMessageSubject() || "(no subject)", messages: th.getMessages().map(function (m) {
        var body = m.getPlainBody() || m.getBody().replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ");
        return { from: m.getFrom(), to: m.getTo(), date: m.getDate().toISOString(), body: body.replace(/\n{3,}/g, "\n\n").slice(0, 20000), files: m.getAttachments().map(function (a) { return a.getName(); }) };
      }) });
      if (tk.length < 240 && tj.length < 90000) { try { cache.put(tk, tj, 120); } catch (x) { /* cache is optional */ } }
      return raw(tj);
    }
    return out({ ok: false, error: "unknown action" });
  } catch (err) { return out({ ok: false, error: String(err).slice(0, 120) }); }
}
