// The press: controls built from config/params.json, a live preview,
// seeds, a contact sheet, and downloads. You shouldn't need to edit this
// file; your rules live in src/system.js and your dials in config/params.json.
import { render, defaults, fileName, page } from "./core.js?v=fan-studies1";
import { createSketch } from "./sketch.js?v=ghost-fans1";

var $ = function (id) { return document.getElementById(id); };
var config, values, seed, sheetStart = 1, timer, sketch;

function readHash() {
  var h = new URLSearchParams(location.hash.slice(1)), v = {};
  h.forEach(function (val, key) { v[key] = val; });
  return v;
}
function coerce(p, raw) {
  if (p.type === "toggle") return raw === true || raw === "true" || raw === "1";
  if (p.type === "range" || p.type === "number") {
    var n = parseFloat(raw);
    if (!Number.isFinite(n)) return p.value;
    if (p.type === "number") return n;
    var step = p.step || 1;
    var snapped = p.min + Math.round((n - p.min) / step) * step;
    return Math.max(p.min, Math.min(p.max, snapped));
  }
  return raw;
}
function writeHash() {
  var h = new URLSearchParams();
  h.set("seed", seed);
  config.params.forEach(function (p) { if (String(values[p.key]) !== String(p.value)) h.set(p.key, values[p.key]); });
  history.replaceState(null, "", "#" + h.toString());
}

// ---------- controls ----------
function control(p) {
  var wrap = document.createElement("div"); wrap.className = "param";
  var id = "p-" + p.key, v = values[p.key], html = "";
  var lab = '<label for="' + id + '"><span>' + (p.label || p.key) + "</span>";
  if (p.type === "range") {
    html = lab + "</label><div class=\"row\"><input type=\"range\" id=\"" + id + "\" min=\"" + p.min + "\" max=\"" + p.max + "\" step=\"" + (p.step || 1) + "\" value=\"" + v + "\"><input type=\"number\" aria-label=\"" + (p.label || p.key) + " value\" min=\"" + p.min + "\" max=\"" + p.max + "\" step=\"" + (p.step || 1) + "\" value=\"" + v + "\"></div>";
  } else if (p.type === "number") {
    html = lab + "</label><div class=\"row\"><input type=\"number\" id=\"" + id + "\" value=\"" + v + "\"" + (p.min != null ? ' min="' + p.min + '"' : "") + (p.max != null ? ' max="' + p.max + '"' : "") + ' step="' + (p.step || 1) + '"></div>';
  } else if (p.type === "toggle") {
    html = lab + '<input type="checkbox" id="' + id + '"' + (v ? " checked" : "") + "></label>";
  } else if (p.type === "select") {
    html = lab + '</label><div class="row"><select id="' + id + '">' + (p.options || []).map(function (o) { return "<option" + (o === v ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select></div>";
  } else if (p.type === "color") {
    html = lab + '<input type="color" id="' + id + '" value="' + v + '"></label>';
  } else {
    html = lab + '</label><div class="row"><input type="text" id="' + id + '" value="' + String(v).replace(/"/g, "&quot;") + '"></div>';
  }
  if (p.reason) html += '<p class="reason">' + p.reason + "</p>";
  wrap.innerHTML = html;
  var inputs = wrap.querySelectorAll("input, select");
  inputs.forEach(function (inp) {
    inp.addEventListener("input", function () {
      var raw = inp.type === "checkbox" ? inp.checked : inp.value;
      values[p.key] = coerce(p, raw);
      inputs.forEach(function (o) { if (o !== inp && o.type !== "checkbox") o.value = values[p.key]; });
      schedule();
    });
    if (p.type === "range" && inp.type === "number") {
      inp.addEventListener("change", function () { inp.value = values[p.key]; });
    }
  });
  return wrap;
}
function buildControls() {
  var box = $("params"); box.innerHTML = "";
  config.params.forEach(function (p) { box.appendChild(control(p)); });
}

// ---------- render ----------
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(function () { draw(false); }, 30);
}
function draw(animate = true) {
  var mirrored = values.composition === "Mirror Echoes";
  $("p-fanTreatment").closest(".param").hidden = !mirrored;
  config.params.forEach(function (p) {
    if (!p.palettes) return;
    var mirrorGlow = p.key === "glow" && mirrored;
    $("p-" + p.key).closest(".param").hidden = !mirrorGlow && !p.palettes.includes(values.palette);
  });
  var paper = page(config, values);
  $("stage").style.setProperty("--paper-ratio", paper.width / paper.height);
  var orientation = paper.width > paper.height ? "landscape" : "portrait";
  $("tab-press").classList.toggle("is-landscape", orientation === "landscape");
  $("paper-name").textContent = (config.paper?.name || "") + " " + orientation;
  var count = sketch.update(values, seed, animate, paper);
  $("status").textContent = "seed " + seed + " · " + count + " strands · " + paper.width + " × " + paper.height + " mm";
  $("seed").value = seed;
  writeHash();
}
function setSeed(s) { seed = String(s); draw(); if (!$("tab-sheet").hidden) sheet(); }

// ---------- downloads ----------
function save(blob, name) {
  var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
function downloadSVG() {
  var r = render(config, values, seed);
  save(new Blob([r.plotSVG], { type: "image/svg+xml" }), fileName(config, values, seed, 1) + ".svg");
}

// Record the print resolution in the PNG as well as setting its pixel size.
async function setPngResolution(blob, ppi) {
  const data = new DataView(await blob.arrayBuffer());
  const resolution = new DataView(new ArrayBuffer(21));
  const pixelsPerMeter = Math.round(ppi / 0.0254);
  resolution.setUint32(0, 9);
  resolution.setUint32(4, 0x70485973); // pHYs
  resolution.setUint32(8, pixelsPerMeter);
  resolution.setUint32(12, pixelsPerMeter);
  resolution.setUint8(16, 1); // metres
  let crc = 0xffffffff;
  for (let i = 4; i < 17; i++) {
    crc ^= resolution.getUint8(i);
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  resolution.setUint32(17, crc ^ 0xffffffff);

  // Replace the browser's density if present, or add it before the image data.
  for (let offset = 8; offset + 12 <= data.byteLength;) {
    const next = offset + 12 + data.getUint32(offset);
    const type = data.getUint32(offset + 4);
    if (type === 0x70485973 || type === 0x49444154) {
      return new Blob([blob.slice(0, offset), resolution.buffer,
        blob.slice(type === 0x70485973 ? next : offset)], { type: "image/png" });
    }
    offset = next;
  }
  throw new Error("PNG is missing image data");
}

async function downloadPNG() {
  var ppi = +$("ppi").value;
  var paper = page(config, values);
  var w = Math.round(paper.width / 25.4 * ppi), h = Math.round(paper.height / 25.4 * ppi);
  if (w * h > 60e6 && !confirm("That's " + Math.round(w * h / 1e6) + " megapixels and may take a while. Continue?")) return;
  var btn = $("dl-png"), old = btn.textContent;
  var glow = values.palette === "Colour" && values.composition !== "Mirror Echoes" ? "" : "_glow-" + values.glow;
  var name = fileName(config, values, seed, 1) + glow + "_" + ppi + "ppi.png";
  btn.textContent = "Rendering…";
  btn.disabled = true;
  try {
    var blob = await sketch.png(w, h, values, seed, paper);
    if (!blob) throw new Error("Image encoding failed");
    save(await setPngResolution(blob, ppi), name);
  } catch (error) {
    console.error(error);
    alert("Couldn't render the PNG. Try a lower resolution.");
  } finally {
    btn.textContent = old;
    btn.disabled = false;
  }
}

// ---------- sheet ----------
function sheet() {
  var grid = $("grid"); grid.innerHTML = "";
  for (var i = 0; i < 20; i++) {
    (function (s) {
      var b = document.createElement("button"); b.type = "button";
      try { b.innerHTML = render(config, values, s).svg + "<small>seed " + s + "</small>"; } catch (e) { b.textContent = "seed " + s + ": error"; }
      b.addEventListener("click", function () { tab("press"); setSeed(s); $("nav-press").focus(); });
      grid.appendChild(b);
    })(sheetStart + i);
  }
}

// ---------- about ----------
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function md(text, keepHeadings = false) {
  var out = [], list = false;
  esc(text).split(/\n/).forEach(function (line) {
    var l = line.trim();
    var inline = function (s) { return s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>").replace(/`(.+?)`/g, "<code>$1</code>").replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>'); };
    if (/^- /.test(l)) { if (!list) { out.push("<ul>"); list = true; } out.push("<li>" + inline(l.slice(2)) + "</li>"); return; }
    if (list) { out.push("</ul>"); list = false; }
    var heading = l.match(/^#{1,6} (.+)$/);
    if (heading) {
      if (keepHeadings) out.push("<h3>" + inline(heading[1]) + "</h3>");
      return;
    }
    if (/^<!--/.test(l) || !l) { out.push(""); return; }
    out.push("<p>" + inline(l) + "</p>");
  });
  if (list) out.push("</ul>");
  return out.join("\n").replace(/<\/p>\n<p>/g, "</p><p>");
}
function repoURL() {
  if (config.repository) return config.repository;
  var host = location.hostname, path = location.pathname.split("/").filter(Boolean);
  if (/\.github\.io$/.test(host)) return "https://github.com/" + host.split(".")[0] + "/" + (path[0] || host);
  return null;
}
function about() {
  var a = $("about");
  var rows = config.params.map(function (p) { return "<tr><td><code>" + esc(p.key) + "</code></td><td>" + esc(p.label || "") + "</td><td>" + (p.type === "range" ? esc(p.min + "–" + p.max) : esc(p.type)) + "</td><td>" + esc(p.reason || "") + "</td></tr>"; }).join("");
  a.innerHTML = `<h2>Final Manifesto</h2>
    <div class="manifesto" id="manifesto">…</div>
    <details id="earlier" hidden><summary>Earlier manifestos</summary><div id="earlier-text"></div></details>
    <details><summary>Artwork controls</summary>
      <table><thead><tr><th>Key</th><th>Control</th><th>Range</th><th>Purpose</th></tr></thead><tbody>${rows}</tbody></table>
    </details>
    <details><summary>Process</summary><div id="process">…</div></details>`;
  fetch("manifesto.md", { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
    var heading = /^## Final Manifesto[ \t]*$/m.exec(t);
    var earlier = heading ? t.slice(0, heading.index).replace(/^# Manifesto\s*/, "") : "";
    $("manifesto").innerHTML = md(heading ? t.slice(heading.index + heading[0].length) : t) ||
      "<p>The manifesto is unavailable.</p>";
    $("earlier-text").innerHTML = md(earlier, true);
    $("earlier").hidden = !earlier.trim();
  });
  fetch("process.md", { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) { $("process").innerHTML = md(t) || "<p>Not written yet.</p>"; });
}

// ---------- tabs ----------
function tab(name) {
  document.querySelectorAll(".tabs button").forEach(function (b) {
    var selected = b.dataset.tab === name;
    b.setAttribute("aria-selected", String(selected));
    b.tabIndex = selected ? 0 : -1;
  });
  ["press", "sheet", "about"].forEach(function (t) { $("tab-" + t).hidden = t !== name; });
  if (name === "sheet") sheet();
  if (name === "about") about();
}

// ---------- start ----------
fetch("config/params.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(async function (c) {
  config = c; config.params = config.params || [];
  values = defaults(config);
  var h = readHash();
  config.params.forEach(function (p) { if (h[p.key] != null) values[p.key] = coerce(p, h[p.key]); });
  seed = String(h.seed || config.seed || 1);
  $("title").textContent = config.title || "The First Light";
  var repo = repoURL(); if (repo) $("repo-link").href = repo; else $("repo-link").remove();
  sketch = await createSketch($("stage"), page(config, values), config.background || "#071425");
  buildControls();
  draw();

  $("seed").addEventListener("change", function () { setSeed($("seed").value.trim() || "1"); });
  $("seed-prev").addEventListener("click", function () { var n = parseInt(seed, 10); setSeed(isNaN(n) ? 1 : Math.max(1, n - 1)); });
  $("seed-next").addEventListener("click", function () { var n = parseInt(seed, 10); setSeed(isNaN(n) ? 1 : n + 1); });
  $("seed-rand").addEventListener("click", function () { setSeed(1 + Math.floor(Math.random() * 99999)); });
  $("replay").addEventListener("click", function () { sketch.replay(); });
  $("reset").addEventListener("click", function () { values = defaults(config); buildControls(); draw(); });
  $("dl-svg").addEventListener("click", downloadSVG);
  $("dl-png").addEventListener("click", downloadPNG);
  $("copy-link").addEventListener("click", function () {
    var b = this; navigator.clipboard && navigator.clipboard.writeText(location.href).then(function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy link"; }, 1500); });
  });
  $("sheet-prev").addEventListener("click", function () { sheetStart = Math.max(1, sheetStart - 20); sheet(); });
  $("sheet-next").addEventListener("click", function () { sheetStart += 20; sheet(); });
  document.querySelectorAll(".tabs button").forEach(function (b) { b.addEventListener("click", function () { tab(b.dataset.tab); }); });
  document.querySelector(".tabs").addEventListener("keydown", function (e) {
    var keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(e.key)) return;
    var tabs = Array.from(this.querySelectorAll("button"));
    var current = tabs.indexOf(e.target);
    if (current < 0) return;
    e.preventDefault();
    e.stopPropagation();
    var next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 :
      (current + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    tab(tabs[next].dataset.tab);
    tabs[next].focus();
  });
  document.addEventListener("keydown", function (e) {
    if (e.target.matches("input, select, textarea")) return;
    if (e.key === "ArrowRight") $("seed-next").click();
    if (e.key === "ArrowLeft") $("seed-prev").click();
  });
}).catch(function (error) {
  console.error(error);
  var status = document.createElement("p");
  status.className = "status";
  status.textContent = "Couldn't start the press. Open it through the local preview server or the published site.";
  $("stage").replaceChildren(status);
});
