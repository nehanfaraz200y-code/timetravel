import { drawPage } from "./core.js?v=fan-studies1";
import { lensGlare } from "./lens.js?v=fan-studies1";

const REVEAL_SECONDS = 4.5;

// Store each strand with its pen settings so p5 can draw it again during replay.
function strandsFor(values, seed, page) {
  const layers = new Map();
  let layer, name, colour, weight;
  const pen = {
    layer(nextLayer) {
      name = nextLayer;
      if (!layers.has(name)) layers.set(name, []);
      layer = layers.get(name);
      return pen;
    },
    stroke(value) { colour = value; return pen; },
    weight(value) { weight = value; return pen; },
    polyline(points, closed, coil) { layer.push({ points, colour, weight, coil, name }); }
  };
  drawPage(pen, values, seed, page);
  return Array.from(layers.values()).flat();
}

// The moving currents are part of the screen print. The plotter gets the filament.
function paintCurrents(context, page, background, time, monochrome) {
  const height = 340;
  // On wider paper, add vertical currents at the same spacing instead of stretching them.
  const width = page.width > page.height ? height * page.width / page.height : 240;
  const groups = Math.round(28 * width / 240);
  context.save();
  context.scale(page.width / width, page.height / height);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  for (let group = 0; group < groups; group++) {
    const base = (group + 0.5) / groups * width;
    const phase = group * 1.71;
    for (let strand = 0; strand < 5; strand++) {
      const offset = (strand - 2) * 1.05;
      const amplitude = 3 + group % 5 * 1.25 + strand * 0.35;
      const frequency = 5 + group % 4 * 1.1;
      const drift = phase + strand * 0.17;
      const brightness = 0.5 + 0.5 * Math.sin(time * 0.28 + phase + strand * 0.8);
      const lightAt = (time * (11 + strand * 0.35) + group * 37 + strand * 13) % (height + 70) - 35;

      function trace(from, to) {
        context.beginPath();
        for (let y = from; y <= to; y += 2) {
          const u = y / height;
          const x = base + offset + amplitude * Math.sin(u * frequency - time * 0.3 + drift) +
            3 * Math.sin(u * 11 - time * 0.16 + phase * 0.4 + strand * 0.09) +
            1.4 * Math.sin(u * 23 - time * 0.22 + strand);
          if (y === from) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();
      }

      const rgb = monochrome ? "130,130,130" : strand === 2 ? "150,230,255" : "48,178,248";
      const opacity = monochrome ? 0.08 + brightness * 0.12 : 0.16 + brightness * 0.25;
      context.strokeStyle = "rgba(" + rgb + "," + opacity + ")";
      context.lineWidth = strand === 2 ? 0.54 : 0.22;
      trace(-4, height + 4);

      const glow = context.createLinearGradient(0, lightAt - 28, 0, lightAt + 28);
      const glowRGB = monochrome ? "130,130,130" : "190,240,255";
      const clear = "rgba(" + glowRGB + ",0)";
      glow.addColorStop(0, clear);
      glow.addColorStop(0.5, "rgba(" + glowRGB + "," + (monochrome ? 0.16 : 0.52) + ")");
      glow.addColorStop(1, clear);
      context.strokeStyle = glow;
      context.lineWidth = 0.38;
      trace(lightAt - 28, lightAt + 28);
    }
  }

  context.restore();
}

function paintHalo(context, strand, progress, pixelsPerMm, whitePaper, strength) {
  const { points, coil } = strand;
  if (!coil || !strength) return;
  const [first, end] = coil;
  const last = Math.min(end, Math.floor(progress * (points.length - 1)));
  if (last <= first) return;
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(...points[first]);
  for (let i = first + 1; i <= last; i++) context.lineTo(...points[i]);
  const rgb = whitePaper ? "0,0,0" : "255,255,255";
  context.shadowColor = "rgb(" + rgb + ")";
  const spread = Math.sqrt(strength);
  context.shadowBlur = pixelsPerMm * 19 * spread;
  context.lineWidth = 7 * spread;
  context.strokeStyle = "rgba(" + rgb + "," + (whitePaper ? 0.18 : 0.24) * strength + ")";
  context.stroke();
  context.shadowBlur = pixelsPerMm * 7 * spread;
  context.lineWidth = 1;
  context.strokeStyle = "rgba(" + rgb + "," + Math.min(0.98, 0.88 * strength) + ")";
  context.stroke();
  context.restore();
}

function paintEchoes(surface, page, strands, values, time) {
  const context = surface.drawingContext;
  const scale = surface.width / page.width;
  const warm = values.palette === "Colour";
  const lightPaper = values.palette === "Black on White";
  const tint = lightPaper ? "52,38,29" : warm ? "255,140,55" : "237,237,237";
  const strength = [0, 0.25, 0.44, 0.69, 0.85, 1, 1.16, 1.35][values.glow - 1] ?? 0.69;
  const exposure = lightPaper ? 0 : (Math.max(0, values.glow - 4) / 4) ** 1.6;
  context.save();
  context.scale(scale, surface.height / page.height);
  context.fillStyle = lightPaper ? "#ffffff" : "#000000";
  context.fillRect(0, 0, page.width, page.height);
  context.lineCap = "round";
  context.lineJoin = "round";

  function trace(points, ink, weight, opacity) {
    context.beginPath();
    context.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) context.lineTo(...points[i]);
    context.strokeStyle = ink;
    context.lineWidth = weight;
    context.globalAlpha = opacity;
    context.stroke();
  }

  const cores = strands.filter(strand => strand.name === "mirrored-coils");
  const fans = strands.filter(strand => strand.name === "side-fans");
  const echoes = strands.filter(strand => strand.name === "ghost-echoes");
  const phase = time / 5.6 % 1;
  for (const [index, { points, colour, weight }] of fans.entries()) {
    if (values.fanTreatment === "fade") {
      const fade = context.createLinearGradient(points[0][0], 0, points.at(-1)[0], 0);
      fade.addColorStop(0, colour);
      fade.addColorStop(0.35, colour + "bd");
      fade.addColorStop(0.75, colour + "22");
      fade.addColorStop(1, colour + "05");
      trace(points, fade, weight * 1.2, 0.8);
    } else if (values.fanTreatment === "Ghost Fans") {
      trace(points, colour, weight, 0.57);
      for (const offset of [0, 0.5]) {
        const depth = (phase + offset + index * 0.008) % 1;
        const drift = page.height * 0.19 * depth * (index % 34 < 17 ? -1 : 1);
        const copy = points.map(([x, y], i) => [
          x, y + drift * Math.sin(Math.PI * i / (points.length - 1))
        ]);
        trace(copy, warm ? "#da985e" : colour, weight * 1.15, 0.75 * Math.sin(Math.PI * depth) ** 2);
      }
    } else {
      trace(points, colour, weight, 0.7);
    }
  }

  if (strength > 0) {
    context.save();
    context.globalAlpha = 1;
    for (const { points } of cores) {
      for (const [index, offset, power] of [[47, -0.05, 0.17], [91, 0.035, 0.23], [151, 0.06, 0.13]]) {
        const [x, y] = points[index];
        const cy = y + page.height * offset;
        const radius = Math.min(page.width, page.height) * 0.11;
        const bloom = context.createRadialGradient(x, cy, 0, x, cy, radius);
        bloom.addColorStop(0, "rgba(" + tint + "," + power * strength + ")");
        bloom.addColorStop(0.42, "rgba(" + tint + "," + 0.32 * power * strength + ")");
        bloom.addColorStop(1, "rgba(" + tint + ",0)");
        context.fillStyle = bloom;
        context.fillRect(x - radius, cy - radius, radius * 2, radius * 2);
      }
    }
    context.shadowColor = "rgba(" + tint + ",0.82)";
    for (const { points, weight } of cores) {
      context.shadowBlur = scale * 20 * strength;
      trace(points, "rgb(" + tint + ")", weight * 3.4, 0.28 * strength);
      context.shadowBlur = scale * 7 * strength;
      trace(points, "rgb(" + tint + ")", weight * 1.65, 0.48 * strength);
    }
    context.restore();
  }

  if (exposure > 0) {
    context.save();
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = 1;
    const glare = lensGlare(cores, page, exposure, warm);
    if (glare) context.drawImage(glare, 0, 0, page.width, page.height);

    // White spill hugs the filament inside the wider amber glare.
    context.shadowColor = warm ? "#ffc285" : "#ffffff";
    context.shadowBlur = scale * (12 + 14 * exposure);
    for (const { points, weight } of cores) {
      trace(points, warm ? "#ffbd76" : "#eeeeee", weight * (1 + 3 * exposure), 0.52 * exposure);
    }
    context.restore();
  }

  const drifting = echoes.map(strand => ({ ...strand, depth: (strand.coil.depth + phase) % 1 }))
    .sort((a, b) => b.depth - a.depth);
  for (const { coil, depth, colour, weight } of drifting) {
    const birth = Math.min(1, depth / 0.12);
    const opacity = 0.86 * (1 - depth) ** 2.3 * birth * birth * (3 - 2 * birth);
    trace(coil.atDepth(depth), colour, weight * (1 + (1 - depth) * 1.1), opacity);
  }
  for (const { points, colour, weight } of cores) {
    trace(points, exposure >= 0.75 ? "#ffffff" : colour, weight, 0.98);
  }
  context.restore();
}

function paint(surface, page, background, strands, seconds, values) {
  if (values.composition === "Mirror Echoes") {
    paintEchoes(surface, page, strands, values, seconds);
    return;
  }
  const { palette, glow } = values;
  const whitePaper = palette === "Black on White";
  const monochrome = whitePaper || palette === "Monochrome";
  const paperColour = whitePaper ? "#ffffff" : monochrome ? "#000000" : background;
  surface.push();
  surface.scale(surface.width / page.width, surface.height / page.height);
  paintCurrents(surface.drawingContext, page, paperColour, seconds, monochrome);
  surface.noFill();
  surface.strokeCap(surface.ROUND);
  surface.strokeJoin(surface.ROUND);
  const progress = Math.min(1, seconds / REVEAL_SECONDS);

  // Reveal each strand along its path so its loops can double back naturally.
  for (const { points, colour, weight } of strands) {
    const last = progress * (points.length - 1);
    const whole = Math.floor(last);
    surface.stroke(colour);
    surface.strokeWeight(weight);
    surface.beginShape();
    for (let i = 0; i <= whole; i++) surface.vertex(points[i][0], points[i][1]);
    if (last > whole) {
      const [x, y] = points[whole], [nextX, nextY] = points[whole + 1];
      const part = last - whole;
      surface.vertex(x + part * (nextX - x), y + part * (nextY - y));
    }
    surface.endShape();
  }
  if (monochrome) {
    const strength = [0, 0.45, 1, 1.35, 1.7, 2, 2.35, 2.75][glow - 1] ?? 1;
    paintHalo(surface.drawingContext, strands[0], progress, surface.width / page.width, whitePaper, strength);
  }
  surface.pop();
}

export function createSketch(mount, page, background, previewWidth = 960) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  return new Promise(function (resolve, reject) {
    new window.p5(function (p) {
      let strands = [];
      let settings;
      let start = 0;

      function replay() {
        start = performance.now();
        p.loop();
      }

      p.setup = function () {
        try {
          p.pixelDensity(1);
          const canvas = p.createCanvas(previewWidth, Math.round(previewWidth * page.height / page.width));
          canvas.elt.setAttribute("role", "img");
          p.frameRate(24);
          p.noLoop();
          resolve({
            update(values, seed, animate, nextPage = page) {
              if (page.width !== nextPage.width || page.height !== nextPage.height) {
                p.resizeCanvas(previewWidth, Math.round(previewWidth * nextPage.height / nextPage.width), true);
              }
              page = nextPage;
              const wasMirrored = settings?.composition === "Mirror Echoes";
              strands = strandsFor(values, seed, page);
              settings = { ...values };
              const palette = settings.palette;
              const mirrored = settings.composition === "Mirror Echoes";
              canvas.elt.setAttribute("aria-label", mirrored ? (settings.fanTreatment === "Ghost Fans" ?
                "Mirrored filament with receding echoes and moving ghost fans" : "Mirrored filament with receding echoes") :
                palette === "Black on White" ?
                "Black filament with a soft gray halo on white" : palette === "Monochrome" ?
                  "White filament on black" :
                  "Seeded orange and blue filament");
              if (mirrored && !reducedMotion.matches) {
                if (animate || !wasMirrored) replay();
                else p.loop();
              } else if (!animate || reducedMotion.matches) {
                start = performance.now() - REVEAL_SECONDS * 1000;
                p.noLoop();
                p.redraw();
              } else {
                replay();
              }
              return strands.length;
            },
            replay,
            async png(width, height, values, seed, printPage = page) {
              const print = p.createGraphics(width, height);
              try {
                print.pixelDensity(1);
                const stillTime = values.composition === "Mirror Echoes" ? 0 : REVEAL_SECONDS;
                paint(print, printPage, background, strandsFor(values, seed, printPage), stillTime, values);
                return await new Promise(function (done) { print.canvas.toBlob(done, "image/png"); });
              } finally {
                print.remove();
              }
            }
          });
        } catch (error) {
          reject(error);
        }
      };

      p.draw = function () {
        if (!strands.length || document.hidden || mount.closest("[hidden]")) return;
        const time = (performance.now() - start) / 1000;
        const mirrored = settings.composition === "Mirror Echoes";
        const elapsed = mirrored ? (reducedMotion.matches ? 0 : time) : Math.min(REVEAL_SECONDS, time);
        paint(p, page, background, strands, elapsed, settings);
        if ((!mirrored && elapsed >= REVEAL_SECONDS) || (mirrored && reducedMotion.matches)) p.noLoop();
      };
    }, mount);
  });
}
