// The press's engine: turns config + parameter values + a seed into SVG.
// Shared by the web press (press.js) and the batch renderer (render.mjs).
import { createPen, rng, noise2D } from "./pen.js";
import { draw } from "../src/system.js?v=fan-studies1";

export function defaults(config) {
  var v = {};
  (config.params || []).forEach(function (p) { v[p.key] = p.value; });
  return v;
}

export function page(config, values = {}) {
  var pp = config.paper || {};
  var width = pp.width || 420, height = pp.height || 594;
  if ((values.format === "Landscape" && width < height) ||
      (values.format === "Portrait" && width > height)) {
    [width, height] = [height, width];
  }
  return { width, height, margin: pp.margin == null ? 15 : pp.margin };
}

export function drawPage(pen, values, seed, pg) {
  var r = rng(seed), nz = noise2D(seed);
  var chance = Object.assign({}, r, { noise: nz, seed: seed });
  draw(pen, Object.assign({}, values), chance, pg);
}

export function render(config, values, seed) {
  var pg = page(config, values), pen = createPen(pg.width, pg.height);
  drawPage(pen, values, seed, pg);
  var title = (config.identity ? config.identity + " · " : "") + (config.title || "") + " · seed " + seed;
  var background = values.palette === "Black on White" ? "#ffffff" :
    values.palette === "Monochrome" || values.composition === "Mirror Echoes" ? "#000000" : config.background;
  return {
    svg: pen.toSVG({ background: background, title: title }),
    plotSVG: pen.toSVG({ title: title }), // no background: what the plotter draws
    count: pen.count(),
    page: pg
  };
}

// 007_seed-41822_rows-48_scale-1.6
export function fileName(config, values, seed, index) {
  var keys = (config.params || []).filter(function (p) { return p.type === "range" || p.type === "number"; }).slice(0, 2);
  var parts = [String(index == null ? 1 : index).padStart(3, "0"), "seed-" + seed];
  if (values.composition === "Mirror Echoes") parts.push("mirror-echoes");
  if (values.format === "Landscape") parts.push("landscape");
  if (values.palette === "Monochrome") parts.push("monochrome");
  if (values.palette === "Black on White") parts.push("black-on-white");
  keys.forEach(function (p) { parts.push(p.key + "-" + (values[p.key] ?? p.value)); });
  return parts.join("_").replace(/[^a-zA-Z0-9_.-]/g, "");
}
