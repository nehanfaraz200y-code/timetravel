// All strands follow one winding rule. The seed sets the shape they share.
export function draw(pen, p, chance, page) {
  const size = Math.min(page.width, page.height);
  const centerX = page.width / 2;
  const centerY = page.height / 2;
  const spanScale = [0.65, 0.82, 1, 1.17, 1.34, 1.52, 1.72, 1.94][p.span - 1] ?? 1;
  const thickness = [0.5, 0.75, 1, 1.35, 1.75, 2.15, 2.6, 3.1][p.thickness - 1] ?? 1;
  // Give the coil a little more room across the landscape sheet.
  const formatScale = page.width > page.height ? 1.14 : 1;
  const span = size * chance.range(0.25, 0.64) * spanScale * formatScale;
  const radius = size * chance.range(0.045, 0.17);
  const turns = chance.range(2.2, 9.5);
  const tension = chance.range(0.65, 1.65);
  const bend = size * chance.range(-0.15, 0.15);
  const skew = chance.range(-0.65, 0.65);
  const angle = chance.range(-0.87, 0.87);
  const phase = chance.range(0, Math.PI * 2);
  const tailLength = size * chance.range(0.105, 0.145);
  const fan = size * chance.range(0.04, 0.24);
  const strandCount = chance.int(34, 66);
  const cosAngle = Math.cos(angle);
  const sinAngle = Math.sin(angle);
  const tailSteps = 24;
  const strands = [];
  const monochromeInk = p.palette === "Monochrome" ? "#d6d6d6" :
    p.palette === "Black on White" ? "#242424" : null;
  let furthestX = 0;
  let furthestY = 0;

  function rotate(x, y) {
    const rotatedX = x * cosAngle - y * sinAngle;
    const rotatedY = x * sinAngle + y * cosAngle;
    furthestX = Math.max(furthestX, Math.abs(rotatedX));
    furthestY = Math.max(furthestY, Math.abs(rotatedY));
    return [rotatedX, rotatedY];
  }

  for (let strand = 0; strand < strandCount; strand++) {
    const points = [];
    const thread = chance.range(-1, 1);
    const spread = chance.range(-1, 1);
    const rightSpread = spread * 0.65 + chance.range(-0.35, 0.35);
    const ripple = size * chance.range(-0.018, 0.018);
    const blue = strand % 5 === 0;

    function tail(side, distance, opening) {
      const x = side * (span / 2 + distance * tailLength);
      const y = opening * fan * distance ** 1.3 +
        ripple * Math.sin(distance * Math.PI) + thread * size * 0.005;
      return rotate(x, y);
    }

    for (let step = tailSteps; step > 0; step--) {
      points.push(tail(-1, step / tailSteps, spread));
    }

    for (let step = 0; step <= 200; step++) {
      const u = step / 200;
      // Ease the winding in at both ends to join the two fans.
      const taper = Math.sin(Math.PI * u);
      const width = radius * taper ** 0.7 * (1 + skew * (2 * u - 1));
      const turn = phase + Math.PI * 2 * turns * u ** tension + thread * 0.16;
      const x = span * (u - 0.5) + width * 0.43 * Math.cos(turn);
      const y = bend * taper + width * (1 + thread * 0.14) * Math.sin(turn) +
        thread * size * (0.005 + 0.014 * taper);
      points.push(rotate(x, y));
    }

    for (let step = 1; step <= tailSteps; step++) {
      points.push(tail(1, step / tailSteps, rightSpread));
    }

    const colour = blue ? (strand % 10 === 0 ? '#43bcff' : '#198be1') :
      (strand % 7 === 0 ? '#ffc068' : strand % 3 === 0 ? '#ed681b' : '#ff8b2c');
    strands.push({ points, colour: monochromeInk || colour,
      layer: monochromeInk ? 'filament' : blue ? 'blue-lines' : 'orange-lines',
      weight: (strand % 8 === 0 ? 0.43 : 0.25) * thickness });
  }

  // Keep the same fit so widening the fans does not move the coil.
  const margin = Math.min(page.margin || 0, size * 0.45);
  const scale = Math.min(1, (centerX - margin) / furthestX, (centerY - margin) / furthestY);

  if (p.composition === "Mirror Echoes") {
    drawMirroredCoil();
    return;
  }

  function drawMirroredCoil() {
    const wire = strands[0].points.slice(tailSteps, -tailSteps);
    const largestX = Math.max(...wire.map(([x]) => Math.abs(x)));
    const largestY = Math.max(...wire.map(([, y]) => Math.abs(y)));
    const zoomX = Math.min(scale * 1.59, page.width * 0.43 / largestX);
    const zoomY = Math.min(scale * 1.98, page.height * 0.32 / largestY);
    const driftX = page.width * 32 / 594;
    const driftY = page.height * 49 / 420;
    const center = centerX + page.width * 3 / 594;
    const separation = page.height * 22 / 420;
    const warm = p.palette === "Colour";
    const lightPaper = p.palette === "Black on White";
    const filament = lightPaper ? "#181512" : warm ? "#fff3df" : "#f3f3f3";
    const fanInk = lightPaper ? "#c4b7a8" : warm ? "#9b6a39" : "#727272";
    const echoInk = lightPaper ? "#6c6259" : warm ? "#d69658" : "#a2a2a2";

    // Each copy moves farther out and shrinks as it recedes.
    function echoForm(raw, side, depth) {
      const xScale = zoomX * (1 - 0.145 * depth);
      const yScale = zoomY * (1 - 0.212 * depth);
      const xCenter = center + driftX * depth;
      const yCenter = centerY + side * (separation + driftY * depth);
      return raw.map(([x, y]) => [xCenter + x * xScale, yCenter - side * y * yScale]);
    }

    const cores = [-1, 1].map(side => echoForm(wire, side, 0));
    pen.layer("side-fans").stroke(fanInk);
    for (const [edge, tip] of [[0, 0], [page.width, -1]]) {
      const joins = cores.map(points => points.at(tip)).sort((a, b) => a[1] - b[1]);
      for (let i = 0; i < 34; i++) {
        const [x, y] = joins[i < 17 ? 0 : 1];
        const position = i / 33;
        let edgePosition = 0.062 + 0.876 * position;
        let sweep = 0;
        if (p.fanTreatment === "ribbon") {
          const bandPosition = position * 3.999;
          const band = Math.floor(bandPosition);
          const withinBand = bandPosition - band;
          edgePosition = 0.13 + 0.247 * band + 0.065 * (withinBand - 0.5);
          sweep = (band - 1.5) * 0.045;
        } else if (p.fanTreatment === "split") {
          edgePosition = (edge === 0 ? 0.045 : 0.48) + 0.475 * position;
          sweep = edge === 0 ? -0.17 : 0.17;
        }
        const edgeY = page.height * edgePosition;
        const ripple = size * 0.009 * Math.sin(i * 2.399);
        const fan = [];
        for (let step = 0; step <= 32; step++) {
          const t = step / 32;
          const flare = t * (0.4 + 0.6 * t);
          fan.push([x + (edge - x) * t,
            y + (edgeY - y) * flare + (ripple + page.height * sweep) * Math.sin(Math.PI * t)]);
        }
        pen.weight((i % 7 === 0 ? 0.70 : 0.33) * thickness / 1.35).polyline(fan);
      }
    }

    pen.layer("ghost-echoes").stroke(echoInk);
    for (let copy = 17; copy > 0; copy--) {
      const depth = copy / 17;
      for (const side of [-1, 1]) {
        // Reflect around the two centres used by the bright coils.
        const atDepth = t => echoForm(wire, side, t);
        pen.weight(0.64 * thickness / 1.35)
          .polyline(atDepth(depth), false, { depth, atDepth });
      }
    }

    pen.layer("mirrored-coils").stroke(filament).weight(2.2 * thickness / 1.35);
    for (const core of cores) pen.polyline(core);
  }

  function edgeHeights(pointIndex) {
    // Keep each side's strand order while spreading the tips down the edge.
    const ordered = [...strands].sort((a, b) => a.points.at(pointIndex)[1] - b.points.at(pointIndex)[1]);
    return new Map(ordered.map((strand, rank) => [
      strand, margin + (page.height - 2 * margin) * rank / (strandCount - 1)
    ]));
  }

  const leftHeights = edgeHeights(0);
  const rightHeights = edgeHeights(-1);
  for (const strand of strands) {
    const { points, colour, layer, weight } = strand;
    const onPaper = points.map(([x, y]) => [centerX + x * scale, centerY + y * scale]);
    const last = onPaper.length - 1;
    const leftJoin = onPaper[tailSteps][0];
    const rightJoin = onPaper[last - tailSteps][0];
    const leftShift = leftHeights.get(strand) - onPaper[0][1];
    const rightShift = rightHeights.get(strand) - onPaper[last][1];
    // Widen the fans gradually from the coil joins to their new edge positions.
    for (let step = 0; step < tailSteps; step++) {
      const inward = step / tailSteps;
      const flare = (1 - inward) ** 1.3;
      onPaper[step][0] = leftJoin * inward;
      onPaper[last - step][0] = rightJoin * inward + page.width * (1 - inward);
      onPaper[step][1] += leftShift * flare;
      onPaper[last - step][1] += rightShift * flare;
    }
    pen.layer(layer).stroke(colour).weight(weight)
      .polyline(onPaper, false, [tailSteps, last - tailSteps]);
  }
}
