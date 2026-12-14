"use strict";
/* Help now: crisis lines and a short grounding, one tap from the top bar.
   A calm game is no crisis service; this makes sure nobody who needs more is left without a way to find it.
   Kept in step with the suite's safety stance (R0N1N9/monogatari, docs/SAFETY.md). */
const Help = (() => {
  const LINES = [
    { where: "US and Canada", name: "Suicide & Crisis Lifeline", call: "988", text: "988" },
    { where: "UK and Ireland", name: "Samaritans", call: "116 123" },
    { where: "Australia", name: "Lifeline", call: "13 11 14", text: "0477 13 11 14" },
  ];
  const ELSEWHERE = "https://findahelpline.com";
  const GROUND = [
    "Five things you can see.",
    "Four things you can feel: your feet on the floor, the air on your skin.",
    "Three things you can hear.",
    "Two things you can smell.",
    "One slow breath out, longer than the breath in.",
  ];
  const dial = n => String(n).replace(/[^\d+]/g, "");

  /* The drawer's contents, built with the app's own element helper. */
  function body(h) {
    return [
      h("p", { class: "help-lead" }, "If you might act on thoughts of harming yourself, or you're in danger, please call your local emergency number now. You don't have to carry this alone."),
      ...LINES.map(l => h("div", { class: "setting help-line" },
        h("div", {}, h("span", { class: "lab" }, l.name), h("small", {}, `${l.where} · ${l.call}`)),
        h("div", { class: "row help-actions" },
          l.text ? h("a", { class: "ghost", href: "sms:" + dial(l.text) }, "Text") : null,
          h("a", { class: "ghost", href: "tel:" + dial(l.call) }, "Call")))),
      h("div", { class: "setting" }, h("a", { class: "link", href: ELSEWHERE, target: "_blank", rel: "noopener" }, "Find a helpline in your country")),
      h("details", { class: "stories help-ground" }, h("summary", {}, "Ground yourself, one sense at a time"),
        h("ol", {}, GROUND.map(g => h("li", {}, g)))),
      h("p", { class: "count", style: "margin-top:16px;line-height:1.6" }, "Three Breaths is a quiet game, not a crisis or medical service."),
    ];
  }
  return { LINES, ELSEWHERE, GROUND, body };
})();
if (typeof module !== "undefined") module.exports = Help;
