"use strict";
// Edit your own comment or reply (owner 2026-12-02: "needs to be an edit button on replies and comments"). One shared
// piece for every place comments are drawn (Mix, profile posts, the full-screen viewer): a pencil next to Delete opens
// the words in place, Save sends PATCH /comments/<id>?postId=<post>, and the comment shows "Edited". Only the writer
// gets the pencil (the server checks too: a post's owner may delete a comment, never change its words).
(() => {
  const say = value => window.danzstakTranslate?.(value) || window.feedTranslate?.(value) || value;
  const PENCIL = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  // The "Edited" mark after a comment's time (once).
  function markEdited(after) {
    if (!after || after.parentElement?.querySelector(":scope > .comment-edited")) return;
    const mark = document.createElement("span"); mark.className = "comment-edited"; mark.textContent = say("Edited");
    after.after(mark);
  }
  // { postId, commentId, text: () => current words, show(words), request(path, options) → Response, timeAnchor, onSaved }
  function button(options) {
    const edit = document.createElement("button");
    edit.type = "button"; edit.className = `comment-edit-button ${options.className || ""}`.trim();
    edit.innerHTML = PENCIL; edit.setAttribute("aria-label", say("Edit comment")); edit.title = say("Edit comment");
    edit.addEventListener("click", () => open(options, edit));
    return edit;
  }
  function open(options, edit) {
    const host = options.contentEl; if (!host || host.parentElement?.querySelector(":scope > .comment-edit-form")) return;
    const form = document.createElement("form"); form.className = "comment-edit-form";
    const box = document.createElement("textarea"); box.className = "comment-edit-input"; box.maxLength = 1000; box.rows = 2; box.value = options.text(); box.setAttribute("aria-label", say("Edit comment"));
    const row = document.createElement("div"); row.className = "comment-edit-actions";
    const cancel = document.createElement("button"); cancel.type = "button"; cancel.className = "comment-edit-cancel"; cancel.textContent = say("Cancel");
    const save = document.createElement("button"); save.type = "submit"; save.className = "comment-edit-save"; save.textContent = say("Save");
    const status = document.createElement("p"); status.className = "comment-edit-status"; status.setAttribute("aria-live", "polite");
    row.append(cancel, save); form.append(box, row, status);
    host.hidden = true; host.after(form); edit.hidden = true;
    const close = () => { form.remove(); host.hidden = false; edit.hidden = false; edit.focus(); };
    cancel.addEventListener("click", close);
    box.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); close(); } });
    box.focus(); box.setSelectionRange(box.value.length, box.value.length);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const words = box.value.trim();
      if (!words) { status.textContent = say("Write something, or delete the comment."); return; }
      if (words === options.text().trim()) { close(); return; }
      save.disabled = cancel.disabled = box.disabled = true; status.textContent = "";
      try {
        const response = await options.request(`/comments/${encodeURIComponent(options.commentId)}?postId=${encodeURIComponent(options.postId)}`, { method: "PATCH", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: words }) });
        const data = await response?.json?.().catch(() => ({})) || {};
        if (!response?.ok) throw new Error(data.error || "The comment could not be saved.");
        options.show(data.comment?.content || words);
        markEdited(options.timeAnchor);
        close();
        options.onSaved?.(data.comment);
      } catch (error) { status.textContent = say(error.message || "The comment could not be saved."); save.disabled = cancel.disabled = box.disabled = false; }
    });
  }
  window.danzstakCommentEdit = { button, markEdited };
})();
