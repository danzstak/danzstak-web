// UI kit icon helper (docs/tasks/39-modern-look.md section 2). Returns an outline Lucide icon from assets/icons.svg.
// The icon is decoration: the button or link around it carries the accessible name.
//   button.prepend(window.danzstakIcon("bell"));  window.danzstakIcon("house", { filled: true, size: "bar" })
(function () {
  "use strict";
  const SVG = "http://www.w3.org/2000/svg";
  const sprite = new URL("icons.svg", document.currentScript ? document.currentScript.src : location.href).pathname;
  window.danzstakIcon = function danzstakIcon(name, options) {
    const opts = options || {};
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", ["ds-icon", opts.size ? `ds-icon--${opts.size}` : "", opts.filled ? "ds-icon--filled" : ""].filter(Boolean).join(" "));
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const use = document.createElementNS(SVG, "use");
    use.setAttribute("href", `${sprite}#${String(name).replace(/[^a-z0-9-]/g, "")}${opts.filled ? "-fill" : ""}`); // Phosphor's filled weight
    svg.append(use);
    return svg;
  };
  // A round 44px kit icon button (spec 39 "Button"): kind "go" (green, the screen's one primary action), "quiet"
  // (surface + hairline) or "" (bare). The words stay as the accessible name and tooltip, never on screen.
  //   window.danzstakIconButton(button, "pencil", "Edit profile", "go")   (call again to change icon or words)
  window.danzstakIconButton = function danzstakIconButton(control, name, label, kind) {
    control.classList.remove("ds-icon-btn--go", "ds-icon-btn--quiet");
    control.classList.add("ds-icon-btn");
    if (kind) control.classList.add(`ds-icon-btn--${kind}`);
    control.setAttribute("aria-label", label);
    control.title = label;
    control.replaceChildren(window.danzstakIcon(name));
    return control;
  };
})();
