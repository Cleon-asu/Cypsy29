// The opening picture: a person (solid sphere), a virtual human (sphere made of dots) and a pane of glass.
// Seen through the glass, the dots merge into a solid form.
(() => {
  const art = document.querySelector(".hero-art");
  const canvas = art?.querySelector("canvas");
  const gl = canvas?.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return;

  const vertex = "attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }";
  const fragment = `
    precision highp float;
    uniform vec2 uSize;
    uniform float uPx, uScale, uDark, uPerson;
    uniform vec2 uA, uB, uPane;
    uniform vec3 uTeal, uGold;

    float shadow(vec2 q) { return clamp(length(q - vec2(-0.38, -0.42)) / 1.42, 0.0, 1.0); }

    vec4 over(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }

    vec3 lit(vec3 c, float s) {
      vec3 light = mix(c, vec3(1.0, 0.97, 0.88), 0.55);
      return mix(mix(light, c, smoothstep(0.0, 0.5, s)), c * 0.74, smoothstep(0.5, 1.0, s));
    }

    // solid: 0 is drawn as dots, 1 is a filled sphere
    vec4 sphere(vec2 p, vec2 c, float r, vec3 tint, float solid) {
      vec2 d = p - c;
      float len = length(d);
      if (len > r + 2.0) return vec4(0.0);
      float g = 15.0 * uScale;
      float row = floor(d.y / (g * 0.866) + 0.5);
      float shift = mod(row, 2.0) * 0.5;
      vec2 cell = vec2((floor(d.x / g - shift + 0.5) + shift) * g, row * g * 0.866);
      vec2 q = cell / r;
      float size = g * mix(0.15, 0.41, shadow(q)) * clamp((1.03 - length(q)) / 0.09, 0.0, 1.0);
      float dots = 1.0 - smoothstep(size - uPx * 0.7, size + uPx * 0.7, length(d - cell));
      float full = 1.0 - smoothstep(r - uPx, r + uPx, len);
      float cover = mix(dots, full, solid);
      vec3 colour = mix(tint, lit(tint, shadow(d / r)), solid);
      return vec4(colour * cover, cover);
    }

    vec4 scene(vec2 p, float glass) {
      vec4 person = sphere(p, uA, 168.0 * uScale, uGold, max(uPerson, glass));
      vec4 virtual_ = sphere(p, uB, 200.0 * uScale, uTeal, glass);
      return over(virtual_, person);
    }

    float pane(vec2 p) {
      vec2 d = p - uPane;
      d = mat2(0.9925, -0.1219, 0.1219, 0.9925) * d;
      vec2 half_ = vec2(112.0, 206.0) * uScale;
      float round_ = 30.0 * uScale;
      vec2 k = abs(d) - half_ + round_;
      return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - round_;
    }

    void main() {
      vec2 p = vec2(gl_FragCoord.x, uSize.y / uPx - gl_FragCoord.y) * uPx;
      float d = pane(p);
      float inside = 1.0 - smoothstep(-uPx * 0.7, uPx * 0.7, d);

      vec4 outer = scene(p, 0.0);
      float fall = max(pane(p - vec2(10.0, 26.0) * uScale), 0.0) / (34.0 * uScale);
      float dim = mix(0.2, 0.5, uDark) * exp(-fall * fall);
      outer = over(vec4(vec3(0.02, 0.13, 0.15) * dim, dim), outer);

      vec4 inner = vec4(0.0);
      if (inside > 0.0) {
        vec2 n = normalize(vec2(pane(p + vec2(0.5, 0.0)) - pane(p - vec2(0.5, 0.0)),
                                pane(p + vec2(0.0, 0.5)) - pane(p - vec2(0.0, 0.5))) + 1e-5);
        float bevel = 30.0 * uScale;
        float t = clamp(-d / bevel, 0.0, 1.0);
        float e = 1.0 - t;
        float slope = min(e / sqrt(max(1.0 - e * e, 0.03)), 3.2);
        vec2 bend = -n * slope * bevel * 0.5 - (p - uPane) * 0.06;

        vec4 r = scene(p + bend * 0.93, 1.0);
        vec4 g = scene(p + bend, 1.0);
        vec4 b = scene(p + bend * 1.07, 1.0);
        inner = vec4(r.r, g.g, b.b, max(r.a, max(g.a, b.a)));

        float edge = e * e * e;
        float toLight = dot(n, vec2(-0.6, -0.8));
        vec2 local = (p - uPane) / (206.0 * uScale);
        float band = local.x * 0.9 + local.y;
        float sheen = smoothstep(-0.62, -0.5, band) * (1.0 - smoothstep(-0.12, 0.0, band));
        float milk = mix(0.15, 0.06, uDark) + sheen * mix(0.13, 0.05, uDark);
        inner = over(vec4(vec3(milk), milk), inner);
        float tint = edge * mix(0.3, 0.22, uDark);
        inner = over(vec4(vec3(0.05, 0.43, 0.43) * tint, tint), inner);
        float shine = edge * (0.95 * pow(max(toLight, 0.0), 1.4) + 0.5 * pow(max(-toLight, 0.0), 2.2));
        shine += 0.55 * (1.0 - smoothstep(0.0, 2.2, abs(d + 1.6)));
        shine = clamp(shine, 0.0, 1.0) * mix(1.0, 0.7, uDark);
        inner = over(vec4(vec3(shine), shine), inner);
      }
      gl_FragColor = mix(outer, inner, inside);
    }`;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name) => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(
    ["uSize", "uPx", "uScale", "uDark", "uPerson", "uA", "uB", "uPane", "uTeal", "uGold"].map((name) => [name, at(name)])
  );

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let ratio = 1;
  let scale = 1;
  let lift = 0.5;
  let pointer = null;
  let offset = { x: 0, y: 0 };
  let onScreen = true;
  let frame = 0;

  const rgb = (name) => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim().slice(1);
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  };

  function colours() {
    gl.uniform3fv(u.uTeal, rgb("--teal"));
    gl.uniform3fv(u.uGold, rgb("--gold"));
    gl.uniform1f(u.uDark, document.documentElement.classList.contains("dark") ? 1 : 0);
  }

  function draw(time) {
    const s = time / 1000;
    const goal = pointer ?? { x: Math.sin(s * 0.42) * width * 0.075, y: Math.cos(s * 0.31) * height * 0.02 };
    offset.x += (goal.x - offset.x) * 0.045;
    offset.y += (goal.y - offset.y) * 0.045;
    gl.uniform2f(u.uPane, width * 0.55 + offset.x, height * lift - 14 * scale + offset.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(time) {
    draw(time);
    frame = onScreen && !still.matches ? requestAnimationFrame(loop) : 0;
  }

  function start() {
    if (!frame) frame = requestAnimationFrame(loop);
  }

  function resize() {
    width = art.clientWidth;
    height = art.clientHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    lift = width > 560 ? 0.53 : 0.49;
    scale = Math.min(width / 590, height / 600);
    gl.uniform2f(u.uSize, width, canvas.height / ratio);
    gl.uniform1f(u.uPx, 1 / ratio);
    gl.uniform1f(u.uScale, scale);
    gl.uniform1f(u.uPerson, art.dataset.people === "0" ? 0 : 1);
    gl.uniform2f(u.uA, width * 0.5 - 118 * scale, height * lift + 96 * scale);
    gl.uniform2f(u.uB, width * 0.5 + 84 * scale, height * lift - 54 * scale);
    draw(performance.now());
  }

  colours();
  new ResizeObserver(resize).observe(art);
  resize();
  art.classList.add("is-live");

  new MutationObserver(() => {
    colours();
    draw(performance.now());
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) start();
  }).observe(art);

  if (window.matchMedia("(hover: hover)").matches) {
    const hero = art.closest(".hero");
    hero.addEventListener("pointermove", (event) => {
      const box = art.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      pointer = { x: Math.max(-0.5, Math.min(0.5, x)) * width * 0.34, y: Math.max(-0.5, Math.min(0.5, y)) * height * 0.12 };
    });
    hero.addEventListener("pointerleave", () => { pointer = null; });
  }
})();
