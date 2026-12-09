// Fine strands gather into the loops of a filament, then flow apart again.
// A seed chooses each strand's shape; time moves it without changing the seed.
export function draw(pen, p, chance, page) {
  var w = page.width, h = page.height, cx = w / 2, cy = h / 2;
  var time = p.time || 0, left = cx - w * 0.18, right = cx + w * 0.18;
  var strands = 84, steps = 180;

  for (var i = 0; i < strands; i++) {
    var blue = i % 3 === 0, points = [];
    var spread = chance.range(-0.45, 0.45) * h;
    var ripple = chance.range(8, 28), phase = chance.range(0, Math.PI * 2);
    var coilOffset = chance.range(-1, 1), speed = chance.range(0.12, 0.26);
    var colour = blue ? (i % 6 ? '#1264a0' : '#228bc5') : (i % 5 ? '#a34611' : '#f58b25');
    for (var j = 0; j <= steps; j++) {
      var x = w * j / steps, y, edge, drawnX = x;
      if (x < left || x > right) {
        edge = x < left ? (left - x) / left : (x - right) / (w - right);
        var fan = Math.pow(edge, 0.78);
        y = cy + fan * (spread + ripple * Math.sin(edge * 6 + phase + time * speed));
        y += Math.sin(phase + time * speed) * edge * 8;
      } else {
        var u = (x - left) / (right - left);
        var taper = Math.pow(Math.sin(Math.PI * u), 0.4);
        var bend = 5 * Math.sin(u * Math.PI * 2 - 0.6 + time * 0.08);
        var swell = 1 + 0.18 * Math.sin(u * Math.PI * 3 + 0.5);
        var turn = u * Math.PI * 22 + phase * 0.12 - time * 0.5;
        drawnX += taper * 5 * Math.cos(turn);
        y = cy + taper * (bend + (22 * swell + coilOffset * 5) * Math.sin(turn));
      }
      points.push([drawnX, y]);
    }
    pen.layer(blue ? 'blue-lines' : 'orange-lines').stroke(colour)
      .weight(i % 11 === 0 ? 0.25 : 0.11).polyline(points);
  }

  // Extra fine threads weave through the middle without crowding the outer fan.
  for (var k = 0; k < 70; k++) {
    var centre = [], offset = chance.range(-7, 7), shift = chance.range(-0.32, 0.32);
    var isBlue = k % 7 === 0;
    for (var n = 0; n <= 180; n++) {
      var u = n / 180, taper = Math.pow(Math.sin(Math.PI * u), 0.4);
      var swell = 1 + 0.18 * Math.sin(u * Math.PI * 3 + 0.5);
      var bend = 5 * Math.sin(u * Math.PI * 2 - 0.6 + time * 0.08);
      var turn = u * Math.PI * 22 + shift - time * 0.5;
      var x = left + u * (right - left) + taper * 5 * Math.cos(turn);
      var y = cy + taper * (bend + (22 * swell + offset) * Math.sin(turn));
      centre.push([x, y]);
    }
    pen.layer(isBlue ? 'blue-lines' : 'orange-lines')
      .stroke(isBlue ? '#258bcc' : (k % 4 === 0 ? '#ffc068' : '#e77723'))
      .weight(k % 9 === 0 ? 0.22 : 0.1).polyline(centre);
  }
}
