/**
 * The /path server room: a hand-built WebGL scene of a cold aisle with five lit racks.
 * Geometry and shaders come from the CyberDrill-Racks prototype; this module only draws.
 */

const VERTEX = `
attribute vec3 pos,col; attribute vec2 uv; attribute float mode;
uniform vec4 cam; uniform float ratio;
varying vec3 c,p; varying vec2 t; varying float m;
void main(){
 p=pos;c=col;t=uv;m=mode;
 float z=pos.z+cam.z;
 gl_Position=vec4((pos.x-cam.x)*cam.w,(pos.y-cam.y)*cam.w*ratio,z*1.003-.08,z);
}`;

const FRAGMENT = `
precision highp float;
uniform sampler2D atlas; uniform float time,rackID;
varying vec3 c,p; varying vec2 t; varying float m;
void main(){
 vec3 v=c;
 float y=abs(p.y);
 if(m>0.5&&m<2.5){
  vec3 a=texture2D(atlas,t).rgb;
  v=a*(.78+.34*y)+vec3(.015,.052,.105)*y*.5;
  v+=vec3(.04,.12,.21)*pow(max(0.,cos(6.28*p.x)),16.)*.32;
  if(a.g>.57&&a.r<.52)v+=a*.45;
  if(m<1.5)v+=c*.055;
 }
 if(m>2.5&&m<3.5){
  float k=floor(y*8.);
  v*=.16+.84*step(.27,sin(k*92.+floor(p.x+.5)*45.+time*2.));
 }
 if(m>3.5&&m<4.5){
  float d=abs(fract(p.x+.5)-.5);
  v+=vec3(.07,.16,.31)*exp(-d*8.);
 }
 float dist=abs(floor(p.x+.5)-rackID);
 if(dist<.1&&p.z>-.1)v+=c*.23+vec3(.025,.05,.09);
 if(p.y<0.){
  float u=min(abs(fract(p.x)-.5),abs(fract(p.z*.7)-.5));
  v=v*.33*exp(-y*.51)+vec3(.032,.066,.11)*min(1.,y*3.);
  v*=.7+.3*smoothstep(0.,.008,u);
 }
 gl_FragColor=vec4(v,1.);
}`;

type Rgb = [number, number, number];
type Point = [number, number, number];

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const scale = (color: Rgb, k: number): Rgb => color.map((value) => value * k) as Rgb;

/** Builds the room's vertex data: position, color, atlas uv and shading mode per vertex (9 floats). */
function buildRoom(colors: string[]) {
  const data: number[] = [];
  const rail = rgb("#26384f");
  const ink = rgb("#081322");
  const ice = rgb("#c2ecff");

  function quad(a: Point, b: Point, c: Point, d: Point, color: Rgb, mode = 0, id = 0) {
    const corners = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      data.push(...corners[i], ...color, (id + (i === 1 || i === 2 ? 0.999 : 0.001)) / 8, i < 2 ? 0.999 : 0.001, mode);
    }
  }

  function box(x: number, y: number, z: number, w: number, h: number, l: number, color: Rgb, mode = 0, id = 0) {
    const a = x - w / 2;
    const b = x + w / 2;
    const u = y - h / 2;
    const v = y + h / 2;
    const r = z - l / 2;
    const s = z + l / 2;
    // Each box is drawn twice: once upright and once mirrored below the floor as its reflection.
    for (const f of [1, -1]) {
      const pt = (i: number, j: number, k: number): Point => [i ? b : a, (j ? v : u) * f, k ? s : r];
      const dark = scale(color, color === ice ? 1.2 : 0.45);
      quad(pt(0, 0, 0), pt(1, 0, 0), pt(1, 1, 0), pt(0, 1, 0), color, mode, id);
      for (const i of [0, 1]) {
        quad(pt(i, 0, 0), pt(i, 0, 1), pt(i, 1, 1), pt(i, 1, 0), dark, mode, id);
        quad(pt(0, i, 0), pt(1, i, 0), pt(1, i, 1), pt(0, i, 1), dark);
      }
    }
  }

  box(0, 1.7, 1.55, 14, 3.4, 0.1, rail, 4);
  box(0, 3.24, -3, 12, 0.1, 11, rail);
  for (let j = 0; j < 18; j++) {
    box(0, 3.1, -j * 0.45, 10, 0.08, 0.045, ink);
    for (const s of [-1, 1]) box(s * 2.88, 2.38, -j * 0.45, 0.12, 0.1, 0.04, rail);
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      box(s * 3.15, 1.3, -0.54 - j, 1.03, 2.6, 0.985, ink, 2, j % 8);
      box(s * 2.61, 1.3, -0.05 - j, 0.07, 2.6, 0.072, rail);
      box(s * 2.565, 1.5, -0.05 - j, 0.02, 1.95, 0.014, rgb("#529de4"));
    }
    for (let j = 0; j < 4; j++) {
      box(s * 1.72, 2.98, -j * 2, 0.18, 0.09, 1.95, ink);
      box(s * 1.72, 2.92, -j * 2, 0.108, 0.04, 1.91, ice);
    }
    box(s * 2.48, 1.55, -4.64, 0.18, 3.1, 0.19, ink);
    box(s * 2.39, 1.55, -4.74, 0.032, 3.04, 0.02, ice);
  }
  for (let i = 0; i < 5; i++) {
    const x = i - 2;
    // An empty slot (fewer than five paths) gets a dark, unlit rack.
    const color = colors[i] ? rgb(colors[i]) : rgb("#1b2738");
    box(x, 1.21, 0.57, 0.994, 2.42, 1.08, ink);
    box(x, 1.22, 0.011, 0.831, 2.17, 0.044, color, 1, i);
    box(x, 2.365, -0.024, 0.9, 0.025, 0.04, scale(color, 1.35));
    for (const s of [-1, 1]) {
      box(x + s * 0.456, 1.21, -0.017, 0.067, 2.42, 0.095, rail);
      box(x + s * 0.455, 1.21, -0.07, 0.025, 2.4, 0.02, ink);
      box(x + s * 0.456, 1.21, -0.09, 0.011, 2.3, 0.015, scale(color, 0.65));
      box(x + s * 0.418, 1.21, -0.065, 0.006, 2.18, 0.016, ice);
    }
    for (let j = 0; j < 20; j++) {
      // Accent strip in the path's color; it does not show progress.
      box(x - 0.456, 0.139 + j * 0.112, -0.113, 0.025, 0.091, 0.022, colors[i] ? color : rail);
      box(x + 0.326, 0.18 + j * 0.105, -0.034, 0.015, 0.013, 0.015, scale(color, 1.6), 3);
    }
    box(x + 0.453, 1.18, -0.13, 0.05, 0.31, 0.07, ink);
    box(x + 0.453, 1.18, -0.17, 0.012, 0.215, 0.012, rail);
    for (const s of [-1, 1]) box(x + s * 0.29, 2.68, 0.45, 0.019, 0.56, 0.02, rail);
  }
  box(0, 2.63, 0.29, 5.19, 0.09, 0.38, ink);
  for (let j = 0; j < 5; j++) box(0, 2.71 + j * 0.046, 0.36, 5.15, 0.033, 0.04, j === 1 ? rgb("#3379c3") : rail);
  return new Float32Array(data);
}

export type RoomGraphics = {
  draw: (x: number, y: number, z: number, f: number, time: number, rack: number) => void;
  dispose: () => void;
};

/** Sets up the scene on a canvas. Resolves once the rack texture has loaded; rejects if WebGL fails. */
export function createRoomGraphics(canvas: HTMLCanvasElement, colors: string[], atlasUrl: string): Promise<RoomGraphics> {
  return new Promise((resolve, reject) => {
    const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
    if (!gl) {
      reject(new Error("WebGL is unavailable"));
      return;
    }
    const program = gl.createProgram();
    const shaders: WebGLShader[] = [];
    function shader(type: number, source: string) {
      const item = gl!.createShader(type);
      if (!item) throw new Error("Shader creation failed");
      gl!.shaderSource(item, source);
      gl!.compileShader(item);
      if (!gl!.getShaderParameter(item, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(item) ?? "Shader failed");
      gl!.attachShader(program, item);
      shaders.push(item);
    }
    let buffer: WebGLBuffer | null = null;
    let texture: WebGLTexture | null = null;
    let disposed = false;
    const image = new Image();

    function dispose() {
      disposed = true;
      image.onload = null;
      image.onerror = null;
      if (buffer) gl!.deleteBuffer(buffer);
      if (texture) gl!.deleteTexture(texture);
      for (const item of shaders) gl!.deleteShader(item);
      gl!.deleteProgram(program);
    }

    try {
      shader(gl.VERTEX_SHADER, VERTEX);
      shader(gl.FRAGMENT_SHADER, FRAGMENT);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("WebGL link failed");
      gl.useProgram(program);
      gl.enable(gl.DEPTH_TEST);

      const data = buildRoom(colors);
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [name, size, offset] of [
        ["pos", 3, 0],
        ["col", 3, 3],
        ["uv", 2, 6],
        ["mode", 1, 8],
      ] as const) {
        const location = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 36, offset * 4);
      }
      const uniform = (name: string) => gl.getUniformLocation(program, name);
      const cam = uniform("cam");
      const ratio = uniform("ratio");
      const time = uniform("time");
      const rackId = uniform("rackID");
      const count = data.length / 9;

      image.onload = () => {
        if (disposed) return;
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        resolve({
          draw(x, y, z, f, seconds, rack) {
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clearColor(0.022, 0.048, 0.083, 1);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.uniform4f(cam, x, y, z, f);
            gl.uniform1f(ratio, canvas.width / Math.max(canvas.height, 1));
            gl.uniform1f(time, seconds);
            gl.uniform1f(rackId, rack);
            gl.drawArrays(gl.TRIANGLES, 0, count);
          },
          dispose,
        });
      };
      image.onerror = () => {
        dispose();
        reject(new Error("Rack texture failed to load"));
      };
      image.src = atlasUrl;
    } catch (error) {
      dispose();
      reject(error);
    }
  });
}
