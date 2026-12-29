{
const $ = id => document.getElementById(id);
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const rich = (cls, html) => { const d = el("div", { className: cls }); d.innerHTML = html; return d; };      // only for text written in content.js
const lines = (cls, s) => el("div", { className: cls }, ...s.split("\n").map(t => el("p", {}, t)));

// ---------- logic engine ----------
// parse() turns text into a tree. run() gives its truth value for one case.
function parse(src) {
  const s = src.replace(/<->|<=>|\biff\b/gi, "↔").replace(/->|=>|⊃/g, "→").replace(/\bnot\b/gi, "¬").replace(/\band\b/gi, "∧").replace(/\bor\b/gi, "∨").replace(/[~!-]/g, "¬").replace(/&&?|\^/g, "∧").replace(/\|\|?/g, "∨");
  const t = s.match(/[A-Za-z]+|\S/g) || []; let i = 0;
  const fail = m => { throw new Error(m); };
  const atom = () => {
    const x = t[i++];
    if (x == null) fail("The formula ends too early.");
    if (x == "¬") return { o: "¬", a: atom() };
    if (x == "(" || x == "[") { const e = iff(); const c = t[i++]; if (c != ")" && c != "]") fail("A closing parenthesis is missing."); return e; }
    if (/^[A-Za-z]$/.test(x)) return { v: x.toUpperCase() };
    fail(/^[A-Za-z]+$/.test(x) ? `Use one letter for each statement, not "${x}".` : `"${x}" is not expected here.`);
  };
  const same = (op, next) => () => { let l = next(); while (t[i] == op) { i++; l = { o: op, a: l, b: next() }; } return l; };
  const and = same("∧", atom), or = same("∨", and);
  const imp = () => { const l = or(); if (t[i] == "→") { i++; return { o: "→", a: l, b: imp() }; } return l; };
  const iff = same("↔", imp);
  if (!t.length) fail("Type a formula.");
  const e = iff(); if (i < t.length) fail(`"${t[i]}" is not expected here.`);
  return e;
}
const run = (e, r) => e.v ? r[e.v] : e.o == "¬" ? !run(e.a, r) : e.o == "∧" ? run(e.a, r) && run(e.b, r) : e.o == "∨" ? run(e.a, r) || run(e.b, r) : e.o == "→" ? !run(e.a, r) || run(e.b, r) : run(e.a, r) == run(e.b, r);
const letters = (e, s = new Set()) => { if (e.v) s.add(e.v); else { letters(e.a, s); if (e.b) letters(e.b, s); } return s; };
const show = (e, top = true) => { if (e.v) return e.v; if (e.o == "¬") return "¬" + show(e.a, false); const s = `${show(e.a, false)} ${e.o} ${show(e.b, false)}`; return top ? s : `(${s})`; };
const names = es => [...new Set(es.flatMap(e => [...letters(e)]))].sort();
const rows = vs => Array.from({ length: 2 ** vs.length }, (_, n) => Object.fromEntries(vs.map((v, i) => [v, !(n >> (vs.length - 1 - i) & 1)])));
const breaks = (ps, c, r) => ps.every(p => run(p, r)) && !run(c, r);
const counters = (ps, c) => rows(names([...ps, c])).filter(r => breaks(ps, c, r));
const equal = (a, b) => rows(names([a, b])).every(r => run(a, r) == run(b, r));
const cap = s => s[0].toUpperCase() + s.slice(1);

const SKILLS = COURSE.flatMap(u => u.skills.map(s => (s.unit = u, s)));
const skill = id => SKILLS.find(s => s.id == id);

// ---------- problem makers ----------
const pick = a => a[Math.floor(Math.random() * a.length)], coin = () => Math.random() < .5;
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const two = a => mix(a).slice(0, 2);
const word = b => b ? "true" : "false";
const G = { pick, coin, two, cap,
  facts(op) {
    const [a, b] = two(FACTS), va = coin(), vb = coin(), na = Math.random() < .25, nb = Math.random() < .25, x = va != na, y = vb != nb, r = op == "and" ? x && y : x || y;
    return { q: `Facts: ${cap(a[va ? 0 : 1])}. ${cap(b[vb ? 0 : 1])}.\nIs this true?\n"${cap(a[na ? 1 : 0])} ${op} ${b[nb ? 1 : 0]}."`, c: ["True", "False"], a: r ? 0 : 1, fix: 1,
      why: `The first part is ${word(x)} and the second is ${word(y)}. ` + (op == "and" ? "An \"and\" needs both." : "An \"or\" needs at least one.") };
  },
  write() {
    const [a, b] = two(FACTS), na = Math.random() < .35, nb = Math.random() < .35, A = a[na ? 1 : 0], B = b[nb ? 1 : 0], p = na ? "¬P" : "P", q = nb ? "¬Q" : "Q";
    const [t, f, alt] = pick([[`${cap(A)} and ${B}.`, `${p} ∧ ${q}`, [`${p} ∨ ${q}`, `${p} → ${q}`]], [`${cap(A)} or ${B}.`, `${p} ∨ ${q}`, [`${p} ∧ ${q}`, `${p} → ${q}`]], [`If ${A}, then ${B}.`, `${p} → ${q}`, [`${q} → ${p}`, `${p} ∧ ${q}`]], [`It is not true that both ${a[0]} and ${b[0]}.`, "¬(P ∧ Q)", ["¬P ∧ ¬Q", "¬P ∧ Q"]]]);
    const key = { P: a[0], Q: b[0] }, why = `The formula is ${f}.`;
    return coin() ? { k: "type", q: t, key, ans: f, why: "Any formula that matches it in every case also counts." } : { q: `How do you write this in symbols?\n"${t}"`, key, c: [f, ...alt], a: 0, m: 1, why };
  },
  evaluate() {
    const src = pick(["P ∧ Q", "P ∨ Q", "P → Q", "P ∧ ¬Q", "¬P ∨ Q", "¬P ∧ Q", "¬P → Q", "P → ¬Q", "¬(P ∧ Q)", "¬(P ∨ Q)", "¬(P → Q)", "¬P ∧ ¬Q", "¬P ∨ ¬Q", "(P ∨ Q) ∧ ¬P", "(P ∧ Q) → ¬P", "P ∨ (Q ∧ ¬P)"]), e = parse(src), r = { P: coin(), Q: coin() }, seen = new Set(), steps = [];
    const walk = x => { if (x.v) return; walk(x.a); if (x.b) walk(x.b); const s = show(x); if (!seen.has(s)) { seen.add(s); steps.push(`${s} is ${word(run(x, r))}.`); } }; walk(e);
    return { q: `P is ${word(r.P)} and Q is ${word(r.Q)}.\nWhat is ${src}?`, c: ["True", "False"], a: run(e, r) ? 0 : 1, fix: 1, hint: ["Work from the inside out, and do each ¬ where it stands.", ...steps.slice(0, -1)], why: steps.join(" ") };
  },
  table() { const f = pick(["P ∧ Q", "P ∨ Q", "P → Q", "¬P ∨ Q", "P ∧ ¬Q", "¬(P ∧ Q)", "¬(P ∨ Q)", "¬P → Q", "P → ¬Q", "¬P ∧ ¬Q", "Q → P", "¬(P → Q)"]); return { k: "table", q: `Fill in the column for ${f}.`, f, why: f.startsWith("¬(") ? "Work out the parentheses first, then flip every value." : f.includes("∧") ? "An ∧ is true only in rows where both sides are true." : f.includes("∨") ? "An ∨ is false only in rows where both sides are false." : "An → is false only in rows where the left side is true and the right side is false." }; },
  same() {
    const [x, y] = pick([["P → Q", "¬Q → ¬P"], ["P → Q", "Q → P"], ["P → Q", "¬P → ¬Q"], ["¬(P ∧ Q)", "¬P ∧ ¬Q"], ["¬(P ∧ Q)", "¬P ∨ ¬Q"], ["¬(P ∨ Q)", "¬P ∨ ¬Q"], ["¬(P ∨ Q)", "¬P ∧ ¬Q"], ["P → Q", "¬P ∨ Q"], ["P ∧ Q", "Q ∧ P"], ["P → Q", "P ∧ Q"], ["P ∨ Q", "¬P → Q"], ["¬(P → Q)", "P ∧ ¬Q"], ["¬(P → Q)", "¬P → ¬Q"], ["P ∧ ¬Q", "¬P ∧ Q"]]), [a, b] = coin() ? [x, y] : [y, x], A = parse(a), B = parse(b), d = rows(["P", "Q"]).find(r => run(A, r) != run(B, r));
    return { q: `Do these two always match?\n${a}\n${b}`, c: ["Yes, they are equivalent", "No, they can differ"], a: d ? 1 : 0, fix: 1, why: d ? `They differ when P is ${word(d.P)} and Q is ${word(d.Q)}. Then the first is ${word(run(A, d))} and the second is ${word(run(B, d))}.` : "They match in all four rows of the truth table." };
  },
  follow(works) {
    const x = pick(IFS), k = works ? pick([0, 3]) : pick([0, 1, 1, 2, 2, 3]), told = [x[0], x[1], x[2], x[3]][k], none = "Nothing follows for certain", about = k < 2 ? [x[2], x[3]] : [x[0], x[1]];
    return { q: `If ${x[0]}, ${x[2]}.\n${cap(told)}.\nWhat follows?`, c: [cap(about[0]), cap(about[1]), none], a: k == 0 ? 0 : k == 3 ? 1 : 2, fix: 1,
      why: ["The if part is true, so the then part follows. This is modus ponens.", "The if part is false, and the rule says nothing about that case. Concluding anything would be denying the antecedent.", "The then part is true, but it could have another cause. Concluding the if part would be affirming the consequent.", "The then part is false, so the if part cannot be true. This is modus tollens."][k] };
  },
  counter() { const [p, c] = pick([[["P → Q", "Q"], "P"], [["P → Q", "¬P"], "¬Q"], [["P ∨ Q", "P"], "¬Q"], [["P → R", "Q → R"], "P → Q"], [["(P ∧ Q) → R", "¬R"], "¬P"], [["P → Q"], "Q → P"], [["P ∨ Q"], "P ∧ Q"], [["¬(P ∧ Q)"], "¬P"], [["P → Q", "Q → R", "R"], "P"], [["P → Q", "R → Q", "Q"], "P ∧ R"]]); return { k: "cx", q: "Prove that this argument is invalid. Set the letters so that every premise is true and the conclusion is false.", p, con: c, why: "This case is a counterexample. One is all it takes." }; },
};
/** Turn the short form in content.js into a full problem. */
function full(s, raw) {
  if (!Array.isArray(raw)) return { ...raw, s };
  const [q, a, why] = raw;
  if (s.labels && typeof a == "number") return { s, q: q + "\nWhich kind of reasoning is this?", c: s.labels, a, fix: 1, why };
  if (s.pickOnly && typeof a == "number") return { s, q: s.pickOnly, c: q.split(" | "), a, fix: 1, why };
  if (typeof a == "boolean") return { s, q, c: s.ab || ["True", "False"], a: a ? 0 : 1, fix: 1, why };
  return { s, q, c: a, a: 0, why };
}
const sig = p => p.q + (p.f || "") + (p.p || "") + (p.pickOnly || "") + (p.fix && p.c ? p.c.join() : "");
let recent = [];      // avoid repeats within a visit
function problems(s, n) {
  const out = [], used = new Set(), bank = mix(s.bank.map(b => full(s, b))).sort((a, b) => recent.lastIndexOf(sig(a)) - recent.lastIndexOf(sig(b)));
  const add = p => { const k = sig(p); if (used.has(k)) return false; used.add(k); out.push(p); recent.push(k); return true; };
  const fromBank = s.gen ? Math.min(bank.length, Math.floor(n / 2)) : n;
  bank.slice(0, fromBank).forEach(add);
  for (let i = 0; s.gen && out.length < n && i < 80; i++) add(full(s, s.gen(G)));
  recent = recent.slice(-200);
  return mix(out);
}

// ---------- progress ----------
// For each skill: l = level (1 started, 2 practiced, 3 mastered), due and g = next review, t = last change.
const GAP = [1, 3, 7, 16, 35, 70], LEVEL = ["Not started", "Started", "Practiced", "Mastered"];
const today = (add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
let P = { skills: {}, tests: {} };
try { const s = JSON.parse(localStorage.getItem("logic-course")); if (s?.skills && s?.tests) P = s; } catch { /* storage is off */ }
const say = m => { $("note").hidden = !m; $("note").firstElementChild.textContent = m; };
function save() { try { localStorage.setItem("logic-course", JSON.stringify(P)); } catch { say("This browser is not letting the site save your progress. Turn off private browsing to keep it."); } }
const level = s => P.skills[s.id]?.l || 0;
function mark(s, l, right) {
  const o = P.skills[s.id] || { l: 0, g: 0 }, g = right == null ? o.g : right ? Math.min(5, o.g + (o.l >= 2 ? 1 : 0)) : 0;
  P.skills[s.id] = { l: Math.max(o.l, l), g, due: l >= 2 || o.l >= 2 ? today(GAP[g]) : "", t: Date.now() }; save();
}
const dueSkills = () => SKILLS.filter(s => level(s) >= 2 && P.skills[s.id].due <= today());
const nextSkill = () => SKILLS.find(s => level(s) < 2);

// ---------- widgets: one per kind of problem ----------
// Each gives { node, get }, where get() is null until answered, then { ok, said, tip }.
const SYM = [["¬", "not"], ["∧", "and"], ["∨", "or"], ["→", "if then"], ["↔", "if and only if"], ["(", "open parenthesis"], [")", "close parenthesis"]];
function symbols(target) {
  return SYM.map(([s, n]) => { const b = el("button", { type: "button", title: n, onclick: () => {
    const f = target(), a = f.selectionStart ?? f.value.length, z = f.selectionEnd ?? a, put = "→↔∧∨".includes(s) ? ` ${s} ` : s;
    f.setRangeText(put, a, z, "end"); f.focus(); f.dispatchEvent(new Event("input", { bubbles: true }));
  } }, s); b.setAttribute("aria-label", n); b.onpointerdown = e => e.preventDefault(); return b; });
}

const keys = key => el("ul", { className: "keys" }, ...Object.entries(key).map(([k, v]) => el("li", {}, el("b", { className: "m" }, k), v)));
let uid = 0;
function widget(p, changed) {
  const node = el("div"), done = () => node.querySelectorAll("button,input").forEach(b => { b.disabled = true; });
  if (p.k == "type") {
    const f = el("input", { className: "type", autocomplete: "off", spellcheck: false, autocapitalize: "characters", oninput: changed }), ans = parse(p.ans), pad = el("div", { className: "sym" }, ...symbols(() => f));
    f.setAttribute("aria-label", "Your formula");
    node.append(lines("say", `Write this in symbols.\n"${p.q}"`), keys(p.key), pad, f);
    return { node, done, field: f, right: show(ans), get() {
      if (!f.value.trim()) return null; let e; try { e = parse(f.value); } catch (x) { return { ok: false, said: f.value, tip: x.message, form: 1 }; }
      if (names([e]).some(v => !p.key[v])) return { ok: false, said: f.value, tip: "Use only the letters P and Q.", form: 1 };
      return { ok: equal(e, ans), said: show(e) }; } };
  }
  if (p.k == "table") {
    const e = parse(p.f), rs = rows(["P", "Q"]), v = rs.map(() => null);
    const bs = rs.map((r, i) => { const b = el("button", { className: "cell", type: "button", onclick: () => { v[i] = !v[i]; b.textContent = v[i] ? "T" : "F"; b.classList.toggle("on", v[i]); changed(); } }, "?"); b.setAttribute("aria-label", `Row where P is ${word(r.P)} and Q is ${word(r.Q)}`); return b; });
    node.append(lines("say", p.q), el("table", { className: "m fill" }, el("tr", {}, ...["P", "Q", p.f].map(h => el("th", {}, h))), ...rs.map((r, i) => el("tr", {}, el("td", {}, r.P ? "T" : "F"), el("td", {}, r.Q ? "T" : "F"), el("td", {}, bs[i])))));
    const want = rs.map(r => run(e, r));
    return { node, done, right: want.map(x => x ? "T" : "F").join(", ") + " from top to bottom", get() { if (v.includes(null)) return null; const n = v.filter((x, i) => x != want[i]).length; return { ok: !n, said: v.map(x => x ? "T" : "F").join(", "), tip: `${n} of 4 rows ${n == 1 ? "is" : "are"} wrong.` }; } };
  }
  if (p.k == "cx") {
    const ps = p.p.map(parse), c = parse(p.con), vs = names([...ps, c]), all = rows(vs), good = all.find(r => breaks(ps, c, r)), r = { ...pick(all.filter(r => !breaks(ps, c, r))) }, live = el("ul", { className: "live" });
    const lamps = vs.map(v => el("button", { className: "lamp", type: "button", onclick: () => { r[v] = !r[v]; paint(); changed(); } }, el("span", { className: "m" }, v), el("b")));
    const paint = () => { lamps.forEach((b, i) => { b.setAttribute("aria-pressed", r[vs[i]]); b.lastChild.textContent = cap(word(r[vs[i]])); });
      live.replaceChildren(...[...ps, c].map((f, i) => el("li", {}, el("span", {}, i < ps.length ? "Premise" : "Conclusion"), el("span", { className: "m" }, show(f)), el("b", {}, cap(word(run(f, r))))))); };
    paint(); node.append(lines("say small", p.q), el("div", { className: "lamps" }, ...lamps), live);
    return { node, done, right: vs.map(v => `${v} is ${word(good[v])}`).join(", "), get: () => ({ ok: breaks(ps, c, r), said: vs.map(v => `${v} is ${word(r[v])}`).join(", "), tip: ps.every(f => run(f, r)) ? "The conclusion is still true." : "Every premise has to be true." }) };
  }
  const order = p.fix ? p.c.map((_, i) => i) : mix(p.c.map((_, i) => i)), name = "q" + ++uid; let at = null;
  node.append(lines("say", p.q)); if (p.key) node.append(keys(p.key));
  node.append(el("div", { className: "opts", role: "radiogroup" }, ...order.map(i => el("label", { className: "opt" + (p.m ? " m" : "") }, el("input", { type: "radio", name, onchange: () => { at = i; changed(); } }), el("span", {}, p.c[i])))));
  return { node, done, right: p.c[p.a], get: () => at == null ? null : { ok: at == p.a, said: p.c[at] } };
}

/** Show one problem with checking, hints and an explanation. finish(ok) gets true if it was solved alone on the first try. */
function solve(host, p, finish, { next = "Next", hints = true } = {}) {
  let tries = 0, helped = false, shown = 0;
  const w = widget(p, () => { check.disabled = !w.get(); msg.textContent = ""; }), msg = el("p", { className: "bad", role: "status" }), list = el("ol", { className: "hints" }), steps = p.hint || p.s?.steps || [];
  const over = (alone, title) => {
    w.done(); tools.remove(); msg.remove();
    const go = el("button", { className: "btn go", type: "button", onclick: () => finish(alone) }, next);
    const out = el("div", { className: "out" + (title == "Correct" ? " ok" : ""), role: "status" }, el("h3", {}, title), ...(title == "Correct" ? [] : [el("p", {}, "The answer is ", el("b", { className: p.m || p.k ? "m" : "" }, w.right), ".")]), el("p", {}, p.why));
    host.append(out, el("div", { className: "row next" }, go)); go.focus({ preventScroll: true }); go.scrollIntoView({ block: "nearest" });
  };
  const check = el("button", { className: "btn go", type: "button", disabled: true, onclick: () => {
    const a = w.get(); if (!a) return;
    if (a.form) { msg.textContent = a.tip; return; }
    if (a.ok) return over(!tries && !helped, "Correct");
    tries++; msg.textContent = `Not yet. ${a.tip || "Look again and pick another answer."}`; if (tries > 1) reveal.hidden = false;
  } }, "Check");
  const hint = el("button", { className: "btn", type: "button", hidden: !hints || !steps.length, onclick: () => { helped = true; list.append(el("li", {}, steps[shown++])); if (shown == steps.length) hint.hidden = true; } }, "Hint");
  const reveal = el("button", { className: "link", type: "button", hidden: true, onclick: () => over(false, "Here is how it works") }, "Show the answer");
  const tools = el("div", {}, list, el("div", { className: "row" }, check, hint, reveal));
  if (w.field) w.field.onkeydown = e => { if (e.key == "Enter") { e.preventDefault(); check.click(); } };
  host.append(w.node, msg, tools); check.disabled = !w.get();
}

// ---------- pages ----------
const page = (...k) => { $("course").replaceChildren(...k.filter(Boolean)); scrollTo(0, 0); };
const leave = (label = "Back to the course") => el("button", { className: "link", type: "button", onclick: home }, label);
function progress(n, marks, at) { const b = el("div", { id: "bar", role: "img" }, ...Array.from({ length: n }, (_, i) => el("i", { className: marks[i] === true ? "y" : marks[i] === false ? "n" : i == at ? "c" : "" }))); b.setAttribute("aria-label", `${at + 1} of ${n}`); return b; }

function home() {
  const n = nextSkill(), due = dueSkills(), count = SKILLS.filter(s => level(s) >= 2).length;
  const hero = el("div", { className: "hero" }, el("div", {}, ...(n ? [el("p", {}, count ? "Next lesson" : "Start here"), el("h2", {}, n.name), el("p", {}, `${n.unit.name}. About 5 minutes.`)] : [el("h2", {}, "You have practiced every lesson"), el("p", {}, "Take the course test to see how it all fits together.")]),
    el("div", { className: "row" }, el("button", { className: "btn gold", type: "button", onclick: () => n ? learn(n) : test(null) }, n ? (level(n) ? "Continue" : "Start") : "Take the course test"), due.length ? el("button", { className: "btn ghost", type: "button", onclick: review }, `Review ${due.length} ${due.length == 1 ? "skill" : "skills"}`) : "")),
    el("p", { className: "big" }, el("b", {}, `${count}`), ` of ${SKILLS.length} skills practiced`));
  page(hero, ...COURSE.map((u, i) => {
    const t = P.tests[u.id];
    return el("section", { className: "unit" }, el("div", { className: "uh" }, el("h2", {}, `Section ${i + 1}. ${u.name}`), el("p", {}, u.about)),
      el("ul", {}, ...u.skills.map(s => el("li", {}, el("button", { className: "sk", type: "button", onclick: () => learn(s) }, el("i", { className: "l" + level(s) }), el("span", {}, s.name), el("small", {}, LEVEL[level(s)])))),
        el("li", {}, el("button", { className: "sk tst", type: "button", onclick: () => test(u) }, el("i", { className: t?.best >= 80 ? "l3" : t ? "l1" : "l0" }), el("span", {}, "Section test"), el("small", {}, t ? `Best score ${t.best}%` : `${u.skills.length * 3} questions`)))));
  }), el("section", { className: "unit" }, el("div", { className: "uh" }, el("h2", {}, "Course test"), el("p", {}, "One question on every skill, from start to finish. Best saved for the end.")),
    el("ul", {}, el("li", {}, el("button", { className: "sk tst", type: "button", onclick: () => test(null) }, el("i", { className: P.tests.all?.best >= 80 ? "l3" : P.tests.all ? "l1" : "l0" }), el("span", {}, "Take the course test"), el("small", {}, P.tests.all ? `Best score ${P.tests.all.best}%` : `${SKILLS.length} questions`))))),
  keep());
}
function keep() {
  const file = el("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: () => file.files[0] && restore(file.files[0]) });
  return el("section", { className: "unit keep" }, el("p", {}, "Your progress is saved in this browser only. Use a backup to move it to another device."), el("div", { className: "row" }, el("button", { className: "btn", type: "button", onclick: backup }, "Save a backup"), el("button", { className: "btn", type: "button", onclick: () => file.click() }, "Restore a backup"), file));
}
function backup() {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ app: "logic-course", data: P })], { type: "application/json" }));
  el("a", { href: url, download: `logic-progress-${today()}.json` }).click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
async function restore(file) {
  try {
    const b = JSON.parse(await file.text()); if (b.app != "logic-course") throw 0;
    for (const s of SKILLS) { const n = b.data.skills[s.id], o = P.skills[s.id]; if (n && n.l >= 1 && n.l <= 3 && n.g >= 0 && n.g <= 5 && n.t > 0 && /^(\d{4}-\d\d-\d\d)?$/.test(n.due) && (!o || n.t > o.t)) P.skills[s.id] = { l: Math.round(n.l), g: Math.round(n.g), due: n.due, t: n.t }; }
    for (const k of [...COURSE.map(u => u.id), "all"]) { const n = Number(b.data.tests[k]?.best); if (n >= 0 && n <= 100) P.tests[k] = { best: Math.max(n, P.tests[k]?.best || 0) }; }
    save(); home(); say("Backup restored.");
  } catch { say("That file could not be restored. Choose a backup saved from this site."); }
}

function learn(s, i = 0) {
  if (i == 0 && !level(s)) mark(s, 1);
  if (i >= s.learn.length) return ready(s);
  const [html, raw] = s.learn[i], host = el("div", { className: "try" }, el("h3", {}, "Try it")), last = i == s.learn.length - 1;
  solve(host, full(s, raw), () => learn(s, i + 1), { next: last ? "Finish lesson" : "Continue", hints: false });
  page(leave(), progress(s.learn.length, Array(i).fill(true), i), el("h2", { className: "t" }, s.name), rich("card", html), host,
    level(s) >= 2 ? el("div", { className: "row skip" }, el("button", { className: "link", type: "button", onclick: () => practice(s) }, "Skip to practice")) : "");
}
function ready(s) {
  page(leave(), el("h2", { className: "t" }, "Time to practice"), el("p", {}, "Five problems on what you just read. Get at least four right on the first try, without hints, to finish the skill. You can try as many times as you like."),
    el("div", { className: "card" }, el("h3", {}, "How to do it"), el("ol", {}, ...s.steps.map(t => el("li", {}, t)))),
    el("div", { className: "row" }, el("button", { className: "btn go", type: "button", onclick: () => practice(s) }, "Start practice"), el("button", { className: "btn", type: "button", onclick: () => learn(s) }, "Read the lesson again")));
}
function round(list, title, finish) {
  const marks = [];
  const step = i => {
    if (i == list.length) return finish(marks);
    const host = el("div"); solve(host, list[i], ok => { marks[i] = ok; step(i + 1); }, { next: i == list.length - 1 ? "See how you did" : "Next" });
    page(leave(), progress(list.length, marks, i), el("p", { className: "kind" }, title(list[i])), host);
  };
  step(0);
}
function practice(s) {
  round(problems(s, 5), () => s.name, marks => {
    const n = marks.filter(Boolean).length, ok = n >= 4; mark(s, ok ? 2 : 1, ok);
    const nx = SKILLS[SKILLS.indexOf(s) + 1], end = s == s.unit.skills.at(-1);
    page(leave(), progress(5, marks, -1), el("h2", { className: "t" }, `${n} of 5 on the first try`), el("p", {}, ok ? `You finished "${s.name}". It will come back for a short review in a few days.` : "You need four to finish this skill. The problems change each time, so go again when you are ready."),
      el("div", { className: "row" }, ...(ok ? [end ? el("button", { className: "btn go", type: "button", onclick: () => test(s.unit) }, "Take the section test") : el("button", { className: "btn go", type: "button", onclick: () => learn(nx) }, `Next: ${nx.name}`), el("button", { className: "btn", type: "button", onclick: () => practice(s) }, "Practice more")]
        : [el("button", { className: "btn go", type: "button", onclick: () => practice(s) }, "Try five more"), el("button", { className: "btn", type: "button", onclick: () => learn(s) }, "Read the lesson again")])));
  });
}
function review() {
  const ss = mix(dueSkills()).slice(0, 5), per = ss.map((_, i) => Math.floor(5 / ss.length) + (i < 5 % ss.length ? 1 : 0)), list = mix(ss.flatMap((s, i) => problems(s, per[i])));
  round(list, p => `Review. ${p.s.name}`, marks => {
    const bad = ss.filter(s => list.some((p, i) => p.s == s && !marks[i])); ss.forEach(s => mark(s, 2, !bad.includes(s)));
    page(leave(), progress(list.length, marks, -1), el("h2", { className: "t" }, `${marks.filter(Boolean).length} of ${list.length} on the first try`), el("p", {}, bad.length ? "Worth another look:" : "All of these will come back later, after a longer gap."), again(bad), el("div", { className: "row" }, dueSkills().length ? el("button", { className: "btn go", type: "button", onclick: review }, "Keep reviewing") : ""));
  });
}
const again = ss => el("div", { className: "row" }, ...ss.map(s => el("button", { className: "btn", type: "button", onclick: () => learn(s) }, s.name)));

function test(u) {
  const list = u ? mix(u.skills.flatMap(s => problems(s, 3))) : SKILLS.flatMap(s => problems(s, 1)), name = u ? `${u.name} test` : "Course test";
  const step = (i, got) => {
    if (i == list.length) return grade(got);
    const go = el("button", { className: "btn go", type: "button", disabled: true, onclick: () => { const a = w.get(); if (a) step(i + 1, [...got, { ...a, right: w.right }]); } }, i == list.length - 1 ? "Finish test" : "Next");
    const w = widget(list[i], () => { go.disabled = !w.get(); }); go.disabled = !w.get();
    if (w.field) w.field.onkeydown = e => { if (e.key == "Enter" && !go.disabled) { e.preventDefault(); go.click(); } };
    page(leave("Leave the test"), progress(list.length, [], i), el("p", { className: "kind" }, `${name}. Question ${i + 1} of ${list.length}`), w.node, el("div", { className: "row next" }, go));
  };
  const grade = got => {
    const n = got.filter(a => a.ok).length, pct = Math.round(100 * n / list.length), k = u ? u.id : "all", ss = [...new Set(list.map(p => p.s))].sort((a, b) => SKILLS.indexOf(a) - SKILLS.indexOf(b)), miss = ss.filter(s => list.some((p, i) => p.s == s && !got[i].ok));
    P.tests[k] = { best: Math.max(pct, P.tests[k]?.best || 0) }; save();
    if (u) ss.forEach(s => miss.includes(s) ? level(s) >= 2 && mark(s, 2, false) : mark(s, 3, true));
    page(leave(), progress(list.length, got.map(a => a.ok), -1), el("h2", { className: "t" }, `${pct}%, ${n} of ${list.length} right`),
      el("p", {}, pct >= 80 ? (u ? "You passed this section. " + (miss.length ? "Skills with no misses are now mastered." : "Every skill in it is now mastered.") : "You passed the course test.") : "80% passes. Revisit the skills below, then try again. The questions will be different."),
      miss.length ? el("div", {}, el("h3", {}, "Skills to revisit"), again(miss)) : "",
      el("div", { className: "row next" }, u && pct >= 80 && COURSE.indexOf(u) < COURSE.length - 1 ? el("button", { className: "btn go", type: "button", onclick: home }, "Go to the next section") : "", el("button", { className: "btn", type: "button", onclick: () => test(u) }, "Take it again")),
      n < list.length ? el("h3", { className: "mis" }, "What you missed") : "",
      ...list.map((p, i) => got[i].ok ? "" : el("div", { className: "miss" }, el("p", { className: "kind" }, p.s.name), lines("mq", p.q + (p.p ? "\n" + p.p.join("\n") + "\nSo " + p.con : "")), el("p", {}, "You said ", el("b", {}, got[i].said), "."), el("p", {}, "The answer is ", el("b", {}, got[i].right), ". " + p.why))));
  };
  page(leave(), el("h2", { className: "t" }, name), el("p", {}, u ? `${list.length} questions covering everything in "${u.name}". There are no hints, and you see your answers at the end. 80% passes.` : `${list.length} questions, one for each skill. There are no hints, and you see your answers at the end.`),
    el("p", {}, "Give yourself one sitting, since a test you leave starts over."), el("div", { className: "row" }, el("button", { className: "btn go", type: "button", onclick: () => step(0, []) }, "Start the test")));
}

// ---------- checker ----------
const PRE = [["Modus tollens", "P -> Q\n~Q", "~P"], ["Affirming the consequent", "P -> Q\nQ", "P"], ["Failed prediction", "(T & A) -> O\n~O", "~T"], ["Three-step chain", "P -> Q\nQ -> R\nR -> S", "P -> S"]];
const pretty = s => s.split("\n").map(l => show(parse(l))).join("\n");
let field = $("cprem"); for (const f of [$("cprem"), $("ccon")]) { f.onfocus = () => { field = f; }; f.oninput = check; }
$("csym").append(...symbols(() => field));
$("presets").append(...PRE.map(([n, p, c]) => el("button", { className: "btn", type: "button", onclick: () => { $("cprem").value = pretty(p); $("ccon").value = pretty(c); check(); } }, n)));
function check() {
  let ps, c; $("ctable").replaceChildren(); $("vwhy").textContent = "";
  const lines = $("cprem").value.split("\n").filter(l => l.trim());
  try { ps = lines.map((l, i) => { try { return parse(l); } catch (e) { throw new Error(`Premise ${i + 1}: ${e.message}`); } }); try { c = parse($("ccon").value); } catch (e) { throw new Error("Conclusion: " + e.message); } }
  catch (e) { $("verdict").textContent = "Not ready yet"; $("vwhy").textContent = e.message; return; }
  const vs = names([...ps, c]); if (vs.length > 6) { $("verdict").textContent = "Too many letters"; $("vwhy").textContent = "The checker handles up to six."; return; }
  const all = rows(vs), bad = counters(ps, c), can = all.some(r => ps.every(p => run(p, r)));
  $("verdict").textContent = bad.length ? "Invalid" : "Valid";
  $("vwhy").textContent = bad.length ? `${bad.length} of ${all.length} combinations ${bad.length == 1 ? "makes" : "make"} every premise true and the conclusion false. ${bad.length == 1 ? "It is" : "They are"} marked below.`
    : can ? `In all ${all.length} combinations, whenever the premises are true, so is the conclusion.` : "The premises contradict each other, so they can never all be true. The argument is valid only for that reason and can never be sound.";
  const td = v => el("td", { className: v ? "t" : "" }, v ? "T" : "F");
  $("ctable").append(el("table", {}, el("thead", {}, el("tr", {}, ...vs.map(v => el("th", { className: "m" }, v)), ...ps.map(p => el("th", { className: "m" }, show(p))), el("th", { className: "m" }, "∴ " + show(c)))),
    el("tbody", {}, ...all.map(r => el("tr", { className: breaks(ps, c, r) ? "hit" : "" }, ...vs.map(v => td(r[v])), ...ps.map(p => td(run(p, r))), td(run(c, r)))))));
}


// ---------- start ----------
function view(v) { for (const s of ["course", "checker"]) $(s).hidden = s != v; document.querySelectorAll("nav button").forEach(b => b.dataset.v == v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")); }
document.querySelectorAll("nav button").forEach(b => b.onclick = () => { if (b.dataset.v == "course") home(); view(b.dataset.v); });
$("cprem").value = pretty(PRE[1][1]); $("ccon").value = PRE[1][2]; check();
home(); view("course");
window.logicTest = { parse, run, rows, names, counters, equal, show, G, SKILLS, problems, full };
}
