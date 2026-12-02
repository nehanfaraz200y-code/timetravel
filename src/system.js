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
  // The supports and coiled wire stay visible when the bulb is switched off.
  var metal = level > .05 ? '#9d6022' : '#474d53';
  pen.layer('filament').fill('none').stroke(metal).weight(1.1);
  pen.line(cx-75,cy+8,cx-19,cy+142).line(cx+75,cy+8,cx+19,cy+142);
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
    }
    var entrance = Math.min(1, level * .72);
    moth(cx-120-(1-entrance)*100, cy-70, 1, 1.3, 0);
    moth(cx+120+(1-entrance)*100, cy+58, -1, 1.15, 1.7);
  }
}
