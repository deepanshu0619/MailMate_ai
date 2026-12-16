(function() {
  const canvas = document.getElementById('shader-canvas-ANIMATION_6');
  if (!canvas) return;

  // Sync the WebGL drawing-buffer size with the CSS-driven layout size.
  // This fires on initial layout and whenever the element is resized.
  function syncSize() {
    const w = canvas.clientWidth  || 1280;
    const h = canvas.clientHeight || 720;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width  = w;
      canvas.height = h;
    }
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(syncSize).observe(canvas);
  }
  syncSize();

  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if (!gl) return;
  const vs = `attribute vec2 a_position;
varying vec2 v_texCoord;
void main() {
  v_texCoord = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;
  const fs = `precision highp float;
varying vec2 v_texCoord;
uniform float u_time;
uniform vec2 u_resolution;
uniform float u_isBrutal;

void main() {
    vec2 uv = v_texCoord;
    
    // Increased multipliers on u_time for a faster, more energetic flow
    float color1 = sin(uv.x * 5.0 + u_time * 1.5) * 0.5 + 0.5;
    float color2 = sin(uv.y * 3.0 - u_time * 1.8) * 0.5 + 0.5;
    float color3 = sin((uv.x + uv.y) * 4.0 + u_time * 1.0) * 0.5 + 0.5;
    
    // Neo-brutalist colors
    vec3 brutalCream = vec3(1.0, 0.98, 0.94);
    vec3 brutalOrange = vec3(1.0, 0.82, 0.50);
    vec3 brutalFinal = mix(brutalCream, brutalOrange, color1 * color2);
    
    // Default Blue theme colors
    vec3 blueLight = vec3(0.97, 0.98, 1.0); // Very light blue (bg)
    vec3 blueDark = vec3(0.60, 0.75, 1.0);  // Soft pastel blue
    vec3 blueFinal = mix(blueLight, blueDark, color1 * color2);
    
    // Mix based on active theme
    vec3 finalColor = mix(blueFinal, brutalFinal, u_isBrutal);
    
    gl_FragColor = vec4(finalColor, 1.0);
}`;
  function cs(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, cs(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, cs(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(prog, 'a_position');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uRes = gl.getUniformLocation(prog, 'u_resolution');
  const uMouse = gl.getUniformLocation(prog, 'u_mouse');
  const uIsBrutal = gl.getUniformLocation(prog, 'u_isBrutal');

  // u_mouse is in pixel coordinates matching u_resolution (ShaderToy convention).
  // Shaders that need normalized coords should use: u_mouse / u_resolution.
  let mouse = { x: canvas.width / 2, y: canvas.height / 2 };
  window.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      const nx = (event.clientX - rect.left) / rect.width;
      const ny = 1.0 - (event.clientY - rect.top) / rect.height;
      mouse.x = nx * canvas.width;
      mouse.y = ny * canvas.height;
    }
  });

  function render(t) {
    if (typeof ResizeObserver === 'undefined') syncSize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (uTime) gl.uniform1f(uTime, t * 0.001);
    if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
    if (uMouse) gl.uniform2f(uMouse, mouse.x, mouse.y);
    if (uIsBrutal) {
      const isBrutal = document.body.getAttribute('data-theme') === 'brutal' ? 1.0 : 0.0;
      gl.uniform1f(uIsBrutal, isBrutal);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    
    // Only continue animation if the canvas is visible
    // Wait, the display:none will hide the container.
    // It's fine to keep requesting animation frame, but better to check if it's displayed
    if (canvas.offsetParent !== null) {
      requestAnimationFrame(render);
    } else {
       // Just poll slowly to restart when visible
       setTimeout(() => requestAnimationFrame(render), 100);
    }
  }
  render(0);
})();
