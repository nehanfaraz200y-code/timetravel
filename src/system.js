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
