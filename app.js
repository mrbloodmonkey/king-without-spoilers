{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const palettes = ["blood", "bone", "ember", "teal", "night", "mustard"];
const listView = $("list-view"), bookView = $("book-view");
let view = "spines", books = [], scrollBack = 0, atList = true;

const store = {
  get: k => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } },
};

const palette = b => palettes[(b.n * 5 + (b.n / 6 | 0)) % 6];
const picture = b => {
  const art = ART[b.art], line = art.startsWith("L");
  return `<svg viewBox="0 0 100 100" class="${line ? "line" : ""}">${line ? art.slice(1) : art}</svg>`;
};
const cover = b => {
  const size = b.title.length > 30 ? "s" : b.title.length > 15 || /\S{11}/.test(b.title) ? "m" : "l";
  return `<span class="cover ${palette(b)}" aria-hidden="true"><span class="by">Stephen King</span>${picture(b)}<span class="name ${size}">${esc(b.title)}</span></span>`;
};
// Longer books get thicker spines. Heights vary a little, as they do on a real shelf.
const spine = b => {
  // One line for short titles, two or three for long ones, as large as the spine's height allows.
  const n = b.title.length, lines = n > 26 ? 3 : n > 20 ? 2 : 1;
  const size = Math.min([9.5, 6.4, n > 40 ? 4.4 : 5.4][lines - 1], 94 / (n / lines * (lines > 1 ? 1.25 : 1))).toFixed(1);
  return `<span class="spine ${palette(b)}" aria-hidden="true" style="width:${Math.round(41 + b.pages * .045)}px;height:${236 + b.n * 7 % 5 * 8}px"><span class="name${lines > 1 ? " wrap" : ""}" style="font-size:${size}cqh">${esc(b.title)}</span>${picture(b)}<span class="year">${b.year}</span></span>`;
};
const sortKey = b => b.title.replace(/^(The|A) /, "");
const sorts = {
  old: (a, b) => a.n - b.n, new: (a, b) => b.n - a.n,
  az: (a, b) => sortKey(a).localeCompare(sortKey(b)),
  short: (a, b) => a.pages - b.pages, long: (a, b) => b.pages - a.pages,
};

function drawList() {
  const words = $("q").value.toLowerCase().replace(/[’']/g, "").split(/\s+/).filter(Boolean), show = $("show").value;
  const found = books.filter(b => {
    const hay = `${b.title} ${b.year} ${b.publisher}`.toLowerCase().replace(/[’']/g, "");
    if (!words.every(w => hay.includes(w))) return false;
    if (!show) return true;
    if (show === "won") return b.awards.some(a => a.startsWith("Winner"));
    return b.series === show || b.notes.some(n => n.includes(show));
  }).sort(sorts[$("sort").value]);
  $("count").textContent = found.length ? `${found.length} ${found.length === 1 ? "book" : "books"}` : "Nothing on the shelf matches. Try another title or show every book.";
  $("shelf").className = view;
  for (const v of ["covers", "spines"]) $(`as-${v}`).setAttribute("aria-pressed", v === view);
  $("shelf").innerHTML = view === "spines"
    ? found.map(b => `<li><a href="#${b.id}" aria-label="${esc(b.title)}, ${b.year}, ${b.pages} pages">${spine(b)}</a></li>`).join("")
    : found.map(b => `<li><a href="#${b.id}">${cover(b)}<strong>${esc(b.title)}</strong><span>${b.year}, ${b.pages} pages</span></a></li>`).join("");
  store.set("shelf", JSON.stringify([$("q").value, show, $("sort").value, view]));
}

function drawBook(b) {
  const won = b.awards.filter(a => a.startsWith("Winner")), rest = b.awards.filter(a => !a.startsWith("Winner"));
  const mates = b.series ? books.filter(x => x.series === b.series) : [];
  const prev = books[b.n - 1], next = books[b.n + 1];
  const items = l => l.map(x => `<li>${esc(x)}</li>`).join("");
  bookView.innerHTML = `
  <a class="back" href="#">Back to all books</a>
  <article>
    <div class="stage">${cover(b)}</div>
    <div class="facts">
      <h1 tabindex="-1">${esc(b.title)}</h1>
      <p class="premise">${esc(b.premise)}</p>
      <dl><div><dt>Published</dt><dd>${b.year}</dd></div><div><dt>Pages</dt><dd>${b.pages}</dd></div><div><dt>Publisher</dt><dd>${esc(b.publisher)}</dd></div></dl>
      ${b.notes.length ? `<h2>About this book</h2><ul>${items(b.notes)}</ul>` : ""}
      ${b.awards.length ? `<h2>Awards</h2><ul class="awards">${won.map(x => `<li class="won">${esc(x)}</li>`).join("")}${items(rest)}</ul>` : ""}
      ${mates.length ? `<h2>${esc(b.series)} books, in the order they came out</h2><ol>${mates.map(m => `<li>${m === b ? `<b aria-current="page">${esc(m.title)}</b>` : `<a href="#${m.id}">${esc(m.title)}</a>`} (${m.year})</li>`).join("")}</ol>` : ""}
    </div>
  </article>
  <section class="cellar" aria-labelledby="cellar-title">
    <h2 id="cellar-title">Characters and places</h2>
    <div id="warning">
      <p><b>Warning: this could contain spoilers.</b> Just seeing who is in a book, or where it goes, can hint at how the story turns${mates.indexOf(b) > 0 ? ", or give away something from an earlier book in the series" : ""}. You'll see names only, never what happens to anyone.</p>
      <button class="btn" id="reveal">Show them, spoilers and all</button>
    </div>
    <div id="details" hidden></div>
  </section>
  <nav class="turn" aria-label="More books">${prev ? `<a href="#${prev.id}"><span>Before this</span>${esc(prev.title)}</a>` : "<span></span>"}${next ? `<a href="#${next.id}"><span>After this</span>${esc(next.title)}</a>` : ""}</nav>`;
  $("reveal").addEventListener("click", () => reveal(b));
}

async function reveal(b) {
  const btn = $("reveal"), box = $("details"), warning = $("warning");
  btn.disabled = true;
  try {
    // The names are only downloaded once the visitor has accepted the warning.
    const res = await fetch(`data/details/${b.id}.json`);
    if (!res.ok) throw new Error(res.status);
    const d = await res.json();
    if (!btn.isConnected) return; // they moved on to another book
    const part = (title, list) => `<div><h3>${title}</h3>${list.length ? `<ul>${list.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "<p>None listed for this book yet.</p>"}</div>`;
    box.innerHTML = `<div class="names">${part("Characters", d.characters)}${part("Places", d.places)}</div><button class="btn quiet" id="hide">Hide them again</button>`;
    warning.hidden = true; box.hidden = false;
    $("hide").addEventListener("click", () => { box.innerHTML = ""; box.hidden = true; warning.hidden = false; btn.focus(); });
    $("hide").focus({ preventScroll: true });
  } catch {
    if (btn.isConnected && !$("sorry")) btn.insertAdjacentHTML("afterend", `<p id="sorry" role="alert">Those names didn't load. Check your connection and try again.</p>`);
  }
  btn.disabled = false;
}

// Lifts the cover off the shelf (or slides the spine out and turns it round), swings it open and goes in through the first page.
// A click or key press skips ahead. Visitors who prefer less motion go straight to the book.
let opening = false;
async function openBook(b, from) {
  if (opening) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !Element.prototype.animate) { location.hash = b.id; return; }
  opening = true;
  const vw = innerWidth, vh = innerHeight;
  const w = Math.min(340, vw * .62, vh * .7 / 1.5), h = w * 1.5, left = (vw - w) / 2, top = (vh - h) / 2;
  const r = from?.getBoundingClientRect() ?? { left: vw / 2 - w / 4, top: vh / 2 - h / 4, width: w / 2, height: h / 2 };
  const bySpine = from?.classList.contains("spine"), scale = bySpine ? r.height / h : r.width / w;
  const box = document.createElement("div");
  box.className = "opening";
  box.innerHTML = `<div class="dark"></div><div class="book" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px"><div class="leaf"></div><div class="lid"><div class="lining"></div>${cover(b)}</div></div>`;
  if (bySpine) {
    const side = from.cloneNode(true);
    side.classList.add("side");
    side.style.cssText = `width:${r.width / scale}px`;
    box.querySelector(".book").append(side);
  }
  const [dark, book, lid] = [".dark", ".book", ".lid"].map(s => box.querySelector(s));
  document.body.append(box);
  if (from) from.style.visibility = "hidden";
  const running = [];
  const play = (el, frames, duration, delay, easing) => {
    const a = el.animate(frames, { duration, delay, easing, fill: "both" });
    running.push(a);
    return a.finished;
  };
  const skip = () => running.forEach(a => a.finish());
  box.addEventListener("click", skip);
  addEventListener("keydown", skip);
  try {
    const dx = r.left + r.width / 2 - vw / 2, dy = r.top + r.height / 2 - vh / 2;
    const fill = Math.max(vw / w, vh / h) * 1.5;
    const out = "cubic-bezier(.2,.8,.3,1)", dive = "cubic-bezier(.6,0,.8,.4)";
    // Seen from the spine, the book is turned a quarter and set back so the spine sits flat on the shelf.
    const spineOn = (y, s) => `translate(${dx}px,${y}px) scale(${s}) translate3d(${r.width / scale / 2}px,0,${-w / 2}px) rotateY(90deg)`;
    const facing = s => `translate(0px,0px) scale(${s}) translate3d(0px,0,0px) rotateY(0deg)`;
    // Look straight at the spine to begin with, or its hidden cover would show over the books beside it.
    if (bySpine) play(box, { perspectiveOrigin: [`${vw / 2 + dx}px ${vh / 2 + dy}px`, `${vw / 2}px ${vh / 2}px`] }, 830, 370, "cubic-bezier(.45,0,.25,1)");
    const time = bySpine ? 2300 : 1600;
    play(dark, { opacity: [0, .9] }, 500, bySpine ? 350 : 0, "ease-out");
    play(lid, { transform: ["rotateY(0deg)", "rotateY(-168deg)"] }, 900, time - 1180, "cubic-bezier(.5,0,.25,1)");
    await play(book, bySpine ? [
      { transform: spineOn(dy, scale), easing: "ease-out" },
      { transform: spineOn(dy - 26, scale * 1.1), offset: .16, easing: "cubic-bezier(.45,0,.25,1)" },
      { transform: facing(1), offset: .52 },
      { transform: facing(1), offset: .74, easing: dive },
      { transform: facing(fill) },
    ] : [
      { transform: `translate(${dx}px,${dy}px) scale(${scale})`, easing: out },
      { transform: "none", offset: .31 },
      { transform: "none", offset: .62, easing: dive },
      { transform: `scale(${fill})` },
    ], time, 0, "linear");
    location.hash = b.id;
    await new Promise(done => addEventListener("hashchange", done, { once: true }));
    await play(box, { opacity: [1, 0] }, 380, 0, "ease-out");
  } finally {
    removeEventListener("keydown", skip);
    if (from) from.style.visibility = "";
    box.remove();
    opening = false;
  }
}

function route() {
  const id = location.hash.slice(1), b = books.find(x => x.id === id);
  if (b) {
    if (atList) scrollBack = scrollY;
    atList = false;
    drawBook(b);
    listView.hidden = true; bookView.hidden = false;
    document.title = `${b.title} | King without spoilers`;
    scrollTo(0, 0);
    bookView.querySelector("h1").focus({ preventScroll: true });
  } else {
    listView.hidden = false; bookView.hidden = true; bookView.innerHTML = "";
    document.title = "King without spoilers";
    if (!atList) scrollTo(0, scrollBack);
    atList = true;
  }
}

$("controls").addEventListener("input", drawList);
for (const v of ["covers", "spines"]) $(`as-${v}`).addEventListener("click", () => { view = v; drawList(); });
$("controls").addEventListener("submit", e => e.preventDefault());
$("lucky").addEventListener("click", () => { if (books.length) openBook(books[Math.random() * books.length | 0]); });
$("shelf").addEventListener("click", e => {
  const link = e.target.closest("a");
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // leave "open in a new tab" alone
  e.preventDefault();
  openBook(books.find(b => b.id === link.hash.slice(1)), link.querySelector(".cover, .spine"));
});
addEventListener("hashchange", route);

fetch("data/books.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(data => {
  books = data.map((b, n) => ({ ...b, n }));
  $("series").innerHTML = [...new Set(books.map(b => b.series).filter(Boolean))].sort().map(s => `<option>${esc(s)}</option>`).join("");
  try { const [q, show, sort, was] = JSON.parse(store.get("shelf")); if (was === "covers") view = was; $("q").value = q; $("show").value = show; $("sort").value = sort; } catch { /* first visit */ }
  drawList(); route();
}).catch(() => { $("count").textContent = "The books didn't load. Check your connection and refresh the page."; });
}
