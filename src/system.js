// Return to the Filament. Time animates the waves and the moths; the seed
// keeps their arrangement reproducible. All coordinates are in millimetres.
export function draw(pen, p, chance, page) {
  var w = page.width, h = page.height, t = p.time || 0;
  var level = Math.max(0, Math.min(2, +p.light || 0));
  var intensity = level / 2, cx = w * .5, cy = h * .48;
  function color(r,g,b) { return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')'; }
  // Thread-like waves flow across the image. The same seed gives the same
  // arrangement, while time changes their curves and their gentle pulse.
  for (var band = 0; band < 11; band++) {
    var base = h * (-.10 + band * .115), phase = chance.range(0, 6.28);
    var amp = chance.range(18, 37), freq = chance.range(.009, .015);
    for (var j = 0; j < 40; j++) {
      var points = [], blue = band % 3 === 2 || (band % 3 === 0 && j > 29);
      var pulse = .85 + .15 * Math.sin(t * .5 + band);
      var bright = (0.50 + intensity * .75) * pulse * (j % 10 === 0 ? 1.8 : .82);
      pen.layer(blue ? 'blue-waves' : 'amber-waves').stroke(blue ? color(9*bright, 108*bright, 190*bright) : color(190*bright, 68*bright, 9*bright)).weight(j % 10 === 0 ? .55 : .20);
      for (var x = -3; x <= w + 3; x += 3) {
        var v = base + (j-20)*.72 + amp*Math.sin(x*freq + phase + t*.13 + j*.045) + 13*Math.sin(x*.018 - t*.12 + band);
        points.push([x, v]);
      }
      pen.polyline(points);
    }
  }
  // Fine intersecting light threads and luminous arcs build the depth around
  // the filament. Translucent strokes keep the fine structure visible.
  for (var fan = 0; fan < 3; fan++) {
    for (var thread = 0; thread < 70; thread++) {
      var q = thread / 69, pts = [];
      var isBlue = fan === 2;
      for (var xx2 = -8; xx2 <= w + 8; xx2 += 4) {
        var a = xx2 / w;
        var yy2 = h * (fan === 0 ? .05 : fan === 1 ? .83 : .30)
          + 90 * Math.sin(a * 3.9 + fan * 1.8 + q * 1.6 + t * .045)
          + (q - .5) * (35 + 180 * a) + 32 * Math.sin(a * 7 + fan + t*.06);
        pts.push([xx2, yy2]);
      }
      var alpha = (.07 + intensity * .09) * (thread % 14 === 0 ? 2.2 : 1);
      pen.layer(isBlue ? 'blue-mesh' : 'amber-mesh').stroke(isBlue ? 'rgba(40,143,250,'+alpha+')' : 'rgba(255,119,16,'+alpha+')').weight(thread % 14 === 0 ? .48 : .18).polyline(pts);
    }
  }
  // Soft luminous highlight on a few contours makes the light feel deep.
  for (var arc = 0; arc < 4; arc++) {
    var path = [];
    for (var ax = -5; ax <= w + 5; ax += 3) {
      path.push([ax, h*(.15 + arc*.22) + 44*Math.sin(ax*.012 + arc*2.2 + t*.07) + 16*Math.sin(ax*.023 + arc)]);
    }
    var blueArc = arc === 2;
    pen.layer('soft-light').stroke(blueArc ? 'rgba(25,133,255,0.035)' : 'rgba(255,115,0,0.035)').weight(6 + intensity*4).polyline(path);
    pen.stroke(blueArc ? 'rgba(55,155,255,0.25)' : 'rgba(255,135,15,0.25)').weight(1.3).polyline(path);
  }
  // The supports and coiled wire stay visible when the bulb is switched off.
  var metal = level > .05 ? '#9d6022' : '#474d53';
  pen.layer('filament').fill('none').stroke(metal).weight(1.1);
  pen.line(cx-75,cy+8,cx-19,cy+142).line(cx+75,cy+8,cx+19,cy+142);
  pen.stroke(level > .05 ? '#f1a041' : '#777e87').weight(.28)
    .line(cx-74,cy+8,cx-18,cy+142).line(cx+74,cy+8,cx+18,cy+142);
  pen.path('M '+(cx-13)+' '+(cy+140)+' L '+(cx-13)+' '+(cy+123)+' Q '+(cx-13)+' '+(cy+116)+' '+cx+' '+(cy+116)+' Q '+(cx+13)+' '+(cy+116)+' '+(cx+13)+' '+(cy+123)+' L '+(cx+13)+' '+(cy+140));
  pen.path('M '+(cx-19)+' '+(cy+142)+' L '+(cx-19)+' '+(cy+119)+' Q '+(cx-19)+' '+(cy+111)+' '+cx+' '+(cy+111)+' Q '+(cx+19)+' '+(cy+111)+' '+(cx+19)+' '+(cy+119)+' L '+(cx+19)+' '+(cy+142));
  var coil=[];
  for(var k=0;k<=1000;k++) {
    var u=k/1000, xx=cx-75+u*150, yy=cy+4+7*Math.sin(u*Math.PI*2);
    coil.push([xx+1.5*Math.sin(u*Math.PI*2*48), yy+3.2*Math.cos(u*Math.PI*2*48)]);
  }
  if(level > .05) {
    var flicker=.88+.12*Math.sin(t*1.1), glow=(.30 + .35*level)*flicker;
    pen.stroke('rgba(255,108,0,0.06)').weight(25).polyline(coil);
    pen.stroke('rgba(255,108,0,0.12)').weight(13).polyline(coil);
    pen.stroke(color(100*glow,35*glow,2)).weight(5).polyline(coil);
    pen.stroke(color(220*glow,82*glow,5)).weight(2.2).polyline(coil);
    pen.stroke(level>1.7?'#ffe1a0':'#d58a35').weight(.65).polyline(coil);
  } else pen.stroke('#686b70').weight(.65).polyline(coil);
  // The two moths enter from opposite sides and flap gently when illuminated.
  if (level > .08) {
    function moth(x,y,dir,size,phase) {
      var flap=.55+.35*Math.sin(t*3+phase), c=level>1.7?'#ed9d45':'#986034';
      function pt(px,py){return (x+dir*px*size)+' '+(y+py*size);}
      pen.layer('moths').stroke(c).weight(.5).fill('none');
      pen.circle(x,y,size*1.3);
      pen.path('M '+pt(-1,0)+' C '+pt(-13,-16*flap)+' '+pt(-25,-18*flap)+' '+pt(-21,-2)+' C '+pt(-17,5)+' '+pt(-8,4)+' '+pt(-1,0));
      pen.path('M '+pt(-2,0)+' C '+pt(-13,9*flap)+' '+pt(-21,12*flap)+' '+pt(-18,2)+' C '+pt(-13,-2)+' '+pt(-7,-1)+' '+pt(-2,0));
      pen.path('M '+pt(1,-1)+' Q '+pt(5,-6)+' '+pt(9,-6)+' M '+pt(1,-1)+' Q '+pt(5,-9)+' '+pt(8,-10));
      pen.stroke('#2376a7').weight(.25).path('M '+pt(-2,-1)+' Q '+pt(-11,-10*flap)+' '+pt(-20,-3)+' M '+pt(-3,0)+' Q '+pt(-12,4*flap)+' '+pt(-18,2));
      // Parallel wing veins blend the moths into the fine light threads.
      for (var vein=0; vein<7; vein++) {
        var v=vein/6;
        pen.stroke(vein%3===0?'rgba(61,148,201,.55)':'rgba(245,149,56,.55)').weight(.20)
          .path('M '+pt(-2,0)+' Q '+pt(-9,-(3+v*10)*flap)+' '+pt(-20+v*4,-(1+v*6)*flap));
      }
      pen.stroke('rgba(255,157,51,.28)').weight(2.5).circle(x,y,size*1.3);
    }
    var entrance = Math.min(1, level * .72);
    moth(cx-120-(1-entrance)*100, cy-70, 1, 1.3, 0);
    moth(cx+120+(1-entrance)*100, cy+58, -1, 1.15, 1.7);
  }
}
