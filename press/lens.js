const spots = [
  // Position along the wire, horizontal and vertical offsets, radius, disc, brightness.
  [0.13, 0, 0, 0.22, 0, 0.66],
  [0.39, 0, 0, 0.25, 0, 0.82],
  [0.62, 0, 0, 0.27, 0, 0.94],
  [0.85, 0, 0, 0.21, 0, 0.66],
  [0.16, -0.075, 0.11, 0.06, 1, 0.29],
  [0.32, 0.073, -0.13, 0.07, 1, 0.19],
  [0.47, -0.056, 0.14, 0.038, 1, 0.24],
  [0.63, 0.052, -0.15, 0.079, 1, 0.25],
  [0.76, 0.09, 0.09, 0.046, 1, 0.23],
  [0.87, -0.045, -0.10, 0.043, 1, 0.21]
];

function makeLens() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, `
    attribute vec2 position;
    uniform vec4 spot;
    varying vec2 local;
    void main() {
      local = position;
      gl_Position = vec4(spot.xy + position * spot.zw, 0.0, 1.0);
    }
  `], [gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform vec3 tint;
    uniform vec2 profile;
    varying vec2 local;
    void main() {
      float radius = length(local);
      float flare = exp(-4.5 * radius * radius);
      float disc = 1.0 - smoothstep(0.30, 0.90, radius);
      float rim = exp(-48.0 * (radius - 0.66) * (radius - 0.66));
      float falloff = mix(flare, disc * 0.76 + rim * 0.24, profile.x);
      float opacity = profile.y * falloff * (1.0 - smoothstep(0.75, 1.0, radius));
      vec3 light = mix(tint, vec3(1.0), 0.40 * (1.0 - smoothstep(0.0, 0.62, radius)));
      gl_FragColor = vec4(light * opacity, 1.0);
    }
  `]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.useProgram(program);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const spot = gl.getUniformLocation(program, "spot");
  const profile = gl.getUniformLocation(program, "profile");
  const tint = gl.getUniformLocation(program, "tint");

  return {
    canvas,
    paint(cores, page, exposure, warm) {
      // The light is soft enough to render once at screen size, even for print.
      const scale = 720 / Math.max(page.width, page.height);
      canvas.width = Math.round(page.width * scale);
      canvas.height = Math.round(page.height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(tint, 1, warm ? 0.63 : 1, warm ? 0.29 : 1);
      const size = Math.min(page.width, page.height);
      for (const { points } of cores) {
        for (const [along, dx, dy, radius, disc, brightness] of spots) {
          const [x, y] = points[Math.round(along * (points.length - 1))];
          gl.uniform4f(spot, 2 * (x + size * dx) / page.width - 1,
            1 - 2 * (y + size * dy) / page.height,
            2 * size * radius / page.width, 2 * size * radius / page.height);
          gl.uniform2f(profile, disc, exposure * brightness * (disc ? 0.38 : 0.48));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
    }
  };
}

let lens;
const cachedGlare = new WeakMap();

export function lensGlare(cores, page, exposure, warm) {
  if (lens === undefined) lens = makeLens();
  if (!lens) return null;
  // The coil holds still while the echoes move, so reuse its light between frames.
  let glare = cachedGlare.get(cores[0]);
  if (!glare) {
    lens.paint(cores, page, exposure, warm);
    glare = document.createElement("canvas");
    glare.width = lens.canvas.width;
    glare.height = lens.canvas.height;
    glare.getContext("2d").drawImage(lens.canvas, 0, 0);
    cachedGlare.set(cores[0], glare);
  }
  return glare;
}
