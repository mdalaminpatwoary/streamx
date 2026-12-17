/* StreamX inbox reader (read-only).
   Paste this into a new Apps Script project signed in as the inbox you want to read (streamx.com.bd@gmail.com),
   change SECRET to a long random text, then Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
   Copy the Web app URL and the SECRET into Vercel as INBOX_WEBHOOK_URL and INBOX_WEBHOOK_SECRET.
   The script can only READ mail: it never sends, deletes, archives or marks anything as read. */
var SECRET = "CHANGE_ME";

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  try {
    var b = JSON.parse(e.postData.contents);
    if (!SECRET || SECRET === "CHANGE_ME" || b.secret !== SECRET) return out({ ok: false, error: "unauthorized" });
    if (b.action === "list") {
      var start = Math.max(0, parseInt(b.start, 10) || 0), limit = Math.min(30, Math.max(1, parseInt(b.limit, 10) || 20));
      var threads = GmailApp.search(String(b.q || "in:inbox").slice(0, 200), start, limit);
      return out({ ok: true, more: threads.length === limit, rows: threads.map(function (t) {
        var ms = t.getMessages(), last = ms[ms.length - 1];
        return { id: t.getId(), subject: t.getFirstMessageSubject() || "(no subject)", from: last.getFrom(), date: t.getLastMessageDate().toISOString(), unread: t.isUnread(), count: ms.length, snippet: last.getPlainBody().replace(/\s+/g, " ").slice(0, 160) };
      }) });
    }
    if (b.action === "get") {
      var th = GmailApp.getThreadById(String(b.id || ""));
      if (!th) return out({ ok: false, error: "not found" });
      return out({ ok: true, subject: th.getFirstMessageSubject() || "(no subject)", messages: th.getMessages().map(function (m) {
        var body = m.getPlainBody() || m.getBody().replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ");
        return { from: m.getFrom(), to: m.getTo(), date: m.getDate().toISOString(), body: body.replace(/\n{3,}/g, "\n\n").slice(0, 20000), files: m.getAttachments().map(function (a) { return a.getName(); }) };
      }) });
    }
    return out({ ok: false, error: "unknown action" });
  } catch (err) { return out({ ok: false, error: String(err).slice(0, 120) }); }
}
