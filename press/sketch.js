import { drawPage } from "./core.js?v=monochrome1";

const REVEAL_SECONDS = 4.5;

// Store each strand with its pen settings so p5 can draw it again during replay.
function strandsFor(values, seed, page) {
  const layers = new Map();
  let layer, colour, weight;
  const pen = {
    layer(name) {
      if (!layers.has(name)) layers.set(name, []);
      layer = layers.get(name);
      return pen;
    },
    stroke(value) { colour = value; return pen; },
    weight(value) { weight = value; return pen; },
    polyline(points, closed, coil) { layer.push({ points, colour, weight, coil }); }
  };
  drawPage(pen, values, seed, page);
  return Array.from(layers.values()).flat();
}

// The moving currents are part of the screen print. The plotter gets the filament.
function paintCurrents(context, page, background, time, monochrome) {
  const width = 240, height = 340;
  context.save();
  context.scale(page.width / width, page.height / height);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  for (let group = 0; group < 28; group++) {
    const base = (group + 0.5) / 28 * width;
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

function paintHalo(context, strand, progress, pixelsPerMm) {
  const { points, coil } = strand;
  if (!coil) return;
  const [first, end] = coil;
  const last = Math.min(end, Math.floor(progress * (points.length - 1)));
  if (last <= first) return;
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(...points[first]);
  for (let i = first + 1; i <= last; i++) context.lineTo(...points[i]);
  context.shadowColor = "#ffffff";
  context.shadowBlur = pixelsPerMm * 19;
  context.lineWidth = 7;
  context.strokeStyle = "rgba(255,255,255,0.24)";
  context.stroke();
  context.shadowBlur = pixelsPerMm * 7;
  context.lineWidth = 1;
  context.strokeStyle = "rgba(255,255,255,0.88)";
  context.stroke();
  context.restore();
}

function paint(surface, page, background, strands, seconds, monochrome) {
  surface.push();
  surface.scale(surface.width / page.width, surface.height / page.height);
  paintCurrents(surface.drawingContext, page, monochrome ? "#000000" : background, seconds, monochrome);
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
  if (monochrome) paintHalo(surface.drawingContext, strands[0], progress, surface.width / page.width);
  surface.pop();
}

export function createSketch(mount, page, background) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  return new Promise(function (resolve, reject) {
    new window.p5(function (p) {
      let strands = [];
      let monochrome = false;
      let start = 0;

      function replay() {
        start = performance.now();
        p.loop();
      }

      p.setup = function () {
        try {
          p.pixelDensity(1);
          const canvas = p.createCanvas(960, Math.round(960 * page.height / page.width));
          canvas.elt.setAttribute("role", "img");
          p.frameRate(24);
          p.noLoop();
          resolve({
            update(values, seed) {
              strands = strandsFor(values, seed, page);
              monochrome = values.palette === "Monochrome";
              canvas.elt.setAttribute("aria-label", monochrome ?
                "Glowing white filament on black" : "Seeded orange and blue filament");
              if (reducedMotion.matches) {
                start = performance.now() - REVEAL_SECONDS * 1000;
                p.noLoop();
                p.redraw();
              } else {
                replay();
              }
              return strands.length;
            },
            replay,
            async png(width, height, values, seed) {
              const print = p.createGraphics(width, height);
              try {
                print.pixelDensity(1);
                paint(print, page, background, strandsFor(values, seed, page), REVEAL_SECONDS,
                  values.palette === "Monochrome");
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
        if (!strands.length) return;
        const elapsed = Math.min(REVEAL_SECONDS, (performance.now() - start) / 1000);
        if (!document.hidden) paint(p, page, background, strands, elapsed, monochrome);
        if (elapsed >= REVEAL_SECONDS && !document.hidden) p.noLoop();
      };
    }, mount);
  });
}
