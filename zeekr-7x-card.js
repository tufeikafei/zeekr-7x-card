/**
 * ZEEKR 7X Interactive 3D Card for Home Assistant (v2.42.0 - Top View Nose Up)
 * - ZERO external CDN / internet dependencies (built-in WebGL PBR glTF/GLB renderer)
 * - Default Top-Down View aligned with 4-wheel tyre HUDs (front UP, left/right matched)
 * - One-click smooth toggle between Top-Down ("顶视") and 45° 3D Perspective ("3D视角")
 * - Real-time 4-door + hood + trunk 3D hinge animations
 * - Ultra-fast state diffing (zero lag on HA state updates)
 */

const CARD_VERSION = "2.95.0"
const SCRIPT_BASE_URL = (typeof import.meta !== "undefined" && import.meta.url) ? import.meta.url : window.location.href;

const CAMERA_PRESETS = {
  top: { theta: 0.0,   phi: 0.012, radius: 7.5 }, // 正顶俯视：车头朝上，左前/右前/左后/右后与四角胎压完全对齐
  iso: { theta: -2.42, phi: 1.18,  radius: 5.6 }, // 前左45°立体3D视角
};

const CAR_PAINTS = {
  glacier_silver: { name: "冰川银", swatch: "#c4c8d0", baseColor: [0.44, 0.46, 0.51, 1.0], metallic: 0.68, roughness: 0.25 },
  polar_white:    { name: "极昼白", swatch: "#eef1f5", baseColor: [0.92, 0.93, 0.95, 1.0], metallic: 0.18, roughness: 0.22 },
  star_gray:      { name: "星暮灰", swatch: "#4b525e", baseColor: [0.28, 0.31, 0.36, 1.0], metallic: 0.62, roughness: 0.26 },
  polar_black:    { name: "极夜黑", swatch: "#14171d", baseColor: [0.04, 0.045, 0.055, 1.0], metallic: 0.45, roughness: 0.18 },
  forest_green:   { name: "森野绿", swatch: "#26483e", baseColor: [0.14, 0.28, 0.24, 1.0], metallic: 0.58, roughness: 0.26 },
  dawn_brown:     { name: "曙光棕", swatch: "#6e5848", baseColor: [0.42, 0.34, 0.28, 1.0], metallic: 0.55, roughness: 0.26 },
  stream_blue:    { name: "涧石蓝", swatch: "#5a7691", baseColor: [0.34, 0.45, 0.56, 1.0], metallic: 0.56, roughness: 0.26 },
};
const PAINT_KEYS = Object.keys(CAR_PAINTS);

/* ============================================================================
 * Minimal Zero-Dependency WebGL PBR GLB Viewer (100% Offline, Intranet-Ready)
 * ============================================================================ */
const VS_SRC = `
  precision highp float;
  attribute vec3 aPos;
  attribute vec3 aNorm;
  uniform mat4 uModel;
  uniform mat4 uViewProj;
  uniform mat3 uNormMat;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(uNormMat * aNorm);
    gl_Position = uViewProj * wp;
  }
`;

const FS_SRC = `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  uniform vec3 uCamPos;
  uniform vec4 uBaseColor;
  uniform float uMetallic;
  uniform float uRoughness;
  uniform vec3 uEmissive;
  uniform samplerCube uEnvMap;
  uniform float uHasEnv;
  uniform float uMaterialGain;

  // High-contrast automotive studio environment for authentic metallic car paint
  vec3 studioEnv(vec3 R, float rough) {
    float y = clamp(R.y, -1.0, 1.0);
    vec3 floorCol = vec3(0.12, 0.12, 0.12);
    vec3 darkBand = vec3(0.25, 0.25, 0.25);
    vec3 horizCol = vec3(0.54, 0.55, 0.56);
    vec3 ceilCol  = vec3(0.86, 0.87, 0.88);

    vec3 env;
    if (y < -0.05) {
      env = mix(darkBand, floorCol, pow(clamp((-y - 0.05) / 0.95, 0.0, 1.0), 0.6));
    } else if (y < 0.12) {
      env = mix(darkBand, horizCol, (y + 0.05) / 0.17);
    } else {
      env = mix(horizCol, ceilCol, pow(clamp((y - 0.12) / 0.88, 0.0, 1.0), 0.7));
    }

    // Crisp overhead studio softbox strips (gives Glacier Silver its signature metallic sheen)
    float stripMain = smoothstep(0.68 - rough * 0.30, 0.95, y) * smoothstep(0.55, 0.08, abs(R.x));
    float stripSide = smoothstep(0.15, 0.36, y) * smoothstep(0.62, 0.30, y) * smoothstep(0.45, 0.92, abs(R.x));
    env += vec3(1.00, 1.00, 1.00) * stripMain * (1.0 - rough * 0.75);
    env += vec3(0.62, 0.63, 0.64) * stripSide * (0.85 - rough * 0.60);
    return env;
  }

  vec3 calcDirLight(vec3 L, vec3 lightCol, vec3 N, vec3 V, vec3 albedo, float metallic, float rough) {
    vec3 H = normalize(L + V);
    float NdotL = max(dot(N, L), 0.0);
    float NdotH = max(dot(N, H), 0.0);
    float shininess = mix(160.0, 10.0, rough * rough);
    float spec = pow(NdotH, shininess) * (0.18 + (1.0 - rough) * 0.75);
    vec3 F0 = mix(vec3(0.04), albedo, metallic);
    vec3 diff = albedo * (1.0 - metallic) * NdotL;
    return (diff + F0 * spec * NdotL) * lightCol;
  }

  void main() {
    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 R = reflect(-V, N);
    float NdotV = max(dot(N, V), 0.0);

    vec3 albedo = uBaseColor.rgb;
    float rough = clamp(uRoughness, 0.04, 0.98);
    float met = clamp(uMetallic, 0.0, 1.0);

    // Controlled Schlick Fresnel (keeps dark glass & black trim rich jet-black like Zeekr App)
    vec3 F0 = mix(vec3(0.025), albedo, met);
    float fresnelPow = pow(1.0 - NdotV, 5.0);
    float maxReflect = mix(0.22, 0.92, met);
    vec3 F = F0 + (vec3(maxReflect) - F0) * fresnelPow;

    // Studio IBL
    vec3 envDiff = studioEnv(N, 0.90) * albedo * (1.0 - met) * 0.72;
    // The official 7X cubemap gives body paint, glazing and wheel alloys the same
    // broad studio reflections as the configurator. Keep the analytic studio as fallback.
    vec3 analyticEnv = studioEnv(R, rough);
    vec3 officialEnv = textureCube(uEnvMap, R).rgb * 1.10;
    vec3 reflectedEnv = mix(analyticEnv, officialEnv, 0.62 * uHasEnv);
    vec3 envSpec = reflectedEnv * F * (0.95 - rough * 0.65);
    // Keep dark glazing dark while allowing the tan interior to show through.    
    float isTransparent = 1.0 - step(0.99, uBaseColor.a);
    envDiff *= mix(1.0, 0.10, isTransparent);
    envSpec *= mix(1.0, 0.18, isTransparent);

    // Subtle 3-point sculpting lights
    vec3 l1 = calcDirLight(normalize(vec3(0.60, 0.80, -0.45)), vec3(0.82, 0.82, 0.82), N, V, albedo, met, rough);
    vec3 l2 = calcDirLight(normalize(vec3(-0.65, 0.55, 0.55)), vec3(0.48, 0.48, 0.48), N, V, albedo, met, rough);
    vec3 l3 = calcDirLight(normalize(vec3(0.0, 0.95, 0.25)),   vec3(0.32, 0.32, 0.32), N, V, albedo, met, rough);

    // The cubemap already contains the official studio reflections. Reduce the
    // synthetic direct lights on metallic paint and alloys to avoid double exposure.
    float metallicLightScale = mix(1.0, 0.24, met);
    vec3 studioLights = (l1 + l2 + l3) * mix(1.0, 0.10, isTransparent) * metallicLightScale;
    vec3 color = envDiff + envSpec + studioLights + uEmissive * 1.15;

    // ACES Filmic tone mapping + sRGB gamma
    color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
    color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
    color = clamp(color * uMaterialGain, 0.0, 1.0);
    gl_FragColor = vec4(color, uBaseColor.a);
  }
`;

// Minimal mat4 helpers (column-major Float32Array)
function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f;
  m[10] = (far + near) * nf; m[11] = -1;
  m[14] = (2 * far * near) * nf;
  return m;
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  const m = new Float32Array(16);
  m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0;
  m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0;
  m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
  m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  m[15] = 1;
  return m;
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4TranslateRot(t, axis, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const m = new Float32Array(16);
  m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1;
  if (axis === "y" && angle !== 0) {
    m[0] = c;  m[2] = -s;
    m[8] = s;  m[10] = c;
  } else if (axis === "x" && angle !== 0) {
    m[5] = c;  m[6] = s;
    m[9] = -s; m[10] = c;
  }
  m[12] = t[0]; m[13] = t[1]; m[14] = t[2];
  return m;
}

function mat3FromMat4(m) {
  return new Float32Array([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]);
}

class OfflineGlbViewer {
  constructor(container) {
    this.container = container;
    this.canvas = document.createElement("canvas");
    this.canvas.style.cssText = "width:100%;height:100%;display:block;cursor:grab;touch-action:none;";
    this.statusEl = document.createElement("div");
    this.statusEl.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:#94a3b8;pointer-events:none;z-index:3;";
    this.statusEl.textContent = "正在加载本地 3D 车模...";
    container.innerHTML = "";
    container.appendChild(this.canvas);
    container.appendChild(this.statusEl);

    this.gl = this.canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "high-performance" })
           || this.canvas.getContext("webgl",  { antialias: true, alpha: true });
    if (!this.gl) {
      this.statusEl.textContent = "浏览器不支持 WebGL";
      return;
    }
    this.isWebGL2 = typeof WebGL2RenderingContext !== "undefined" && this.gl instanceof WebGL2RenderingContext;
    if (!this.isWebGL2) {
      this.gl.getExtension("OES_element_index_uint");
    }

    this._initProgram();
    this.envTexture = this._createEnvFallback();
    this.envReady = false;
    this._loadEnvMap();
    this.nodes = [];
    this.materials = [];
    this.loaded = false;
    this.src = "";

    // Camera state & smooth target
    this.cam = { ...CAMERA_PRESETS.top };
    this.camTarget = { ...CAMERA_PRESETS.top };
    this.camAnimating = false;
    this.autoRotate = false;
    this.targetCenter = [0, 0.80, 0];

    // Door, charge-lid & window animation state
    this.doorCur = { Door_LF: 0, Door_RF: 0, Door_LB: 0, Door_RB: 0, Hood: 0, Trunk: 0, Cover_LF: 0 };
    this.doorDst = { Door_LF: 0, Door_RF: 0, Door_LB: 0, Door_RB: 0, Hood: 0, Trunk: 0, Cover_LF: 0 };
    this.winCur  = { Glass_LF: 0, Glass_RF: 0, Glass_LB: 0, Glass_RB: 0 };
    this.winDst  = { Glass_LF: 0, Glass_RF: 0, Glass_LB: 0, Glass_RB: 0 };
    // 3D Headlight & Taillight glow/flash state (0 = off, 1 = unlocked welcome, up to 3.2 = flash pulse)
    this.lightCur = 0.0;
    this.lightDst = 0.0;
    this.flashUntil = 0;
    this.flashStart = 0;
    this.paintKey = null; // Force the selected paint to be applied to the GLB on first sync.
    this.rafId = null;

    this._bindInteraction();
    this._ro = new ResizeObserver(() => this._resize());
    this._ro.observe(container);
    this._resize();
  }

  _initProgram() {
    const gl = this.gl;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS_SRC));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS_SRC));
    gl.linkProgram(prog);
    this.prog = prog;
    this.loc = {
      aPos: gl.getAttribLocation(prog, "aPos"),
      aNorm: gl.getAttribLocation(prog, "aNorm"),
      uModel: gl.getUniformLocation(prog, "uModel"),
      uViewProj: gl.getUniformLocation(prog, "uViewProj"),
      uNormMat: gl.getUniformLocation(prog, "uNormMat"),
      uCamPos: gl.getUniformLocation(prog, "uCamPos"),
      uBaseColor: gl.getUniformLocation(prog, "uBaseColor"),
      uMetallic: gl.getUniformLocation(prog, "uMetallic"),
      uRoughness: gl.getUniformLocation(prog, "uRoughness"),
      uEmissive: gl.getUniformLocation(prog, "uEmissive"),
      uEnvMap: gl.getUniformLocation(prog, "uEnvMap"),
      uHasEnv: gl.getUniformLocation(prog, "uHasEnv"),
      uMaterialGain: gl.getUniformLocation(prog, "uMaterialGain"),
    };
  }

  _createEnvFallback() {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
    const pixel = new Uint8Array([42, 48, 58, 255]);
    for (let face = 0; face < 6; face++) {
      gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    }
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  async _loadEnvMap() {
    const gl = this.gl;
    try {
      const url = new URL("zeekr-7x-studio.ktx", SCRIPT_BASE_URL).href;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const signature = [0xAB, 0x4B, 0x54, 0x58, 0x20, 0x31, 0x31, 0xBB, 0x0D, 0x0A, 0x1A, 0x0A];
      if (!signature.every((value, i) => bytes[i] === value)) throw new Error("不是 KTX 1.1 cubemap");
      const dv = new DataView(buffer);
      const glType = dv.getUint32(16, true);
      const glFormat = dv.getUint32(24, true);
      const width = dv.getUint32(36, true);
      const height = dv.getUint32(40, true);
      const faces = dv.getUint32(52, true);
      const levels = Math.max(1, dv.getUint32(56, true));
      const keyBytes = dv.getUint32(60, true);
      if (glType !== gl.UNSIGNED_BYTE || glFormat !== gl.RGBA || faces !== 6 || width !== height) {
        throw new Error("不支持的 KTX cubemap 格式");
      }

      gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.envTexture);
      let offset = 64 + keyBytes;
      for (let level = 0; level < levels; level++) {
        const imageSize = dv.getUint32(offset, true);
        offset += 4;
        for (let face = 0; face < 6; face++) {
          const facePixels = new Uint8Array(buffer, offset, imageSize);
          const size = Math.max(1, width >> level);
          gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, level, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, facePixels);
          offset += imageSize + ((4 - (imageSize & 3)) & 3);
        }
      }
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (gl.TEXTURE_MAX_LEVEL !== undefined) {
        gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAX_LEVEL, levels - 1);
        gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else {
        gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
      this.envReady = true;
      this.requestRender();
      console.info(`[ZEEKR-7X-CARD] Loaded official 7X studio cubemap (${width}px, ${levels} mip levels)`);
    } catch (err) {
      console.warn("[ZEEKR-7X-CARD] Official studio cubemap unavailable; using local analytic fallback:", err.message || err);
    }
  }

  _resize() {
    if (!this.gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(this.container.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.container.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
      this.requestRender();
    }
  }

  _bindInteraction() {
    let dragging = false;
    let lastX = 0, lastY = 0;
    let pinchDist = 0;

    const onDown = (x, y) => {
      dragging = true;
      lastX = x; lastY = y;
      this.camAnimating = false;
      this.canvas.style.cursor = "grabbing";
    };
    const onMove = (x, y) => {
      if (!dragging) return;
      const dx = x - lastX;
      const dy = y - lastY;
      lastX = x; lastY = y;
      this.cam.theta -= dx * 0.0085;
      this.cam.phi = Math.max(0.012, Math.min(1.52, this.cam.phi - dy * 0.0075));
      this.requestRender();
    };
    const onUp = () => {
      dragging = false;
      this.canvas.style.cursor = "grab";
    };

    this.canvas.addEventListener("pointerdown", (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      onDown(e.clientX, e.clientY);
    });
    this.canvas.addEventListener("pointermove", (e) => onMove(e.clientX, e.clientY));
    this.canvas.addEventListener("pointerup", onUp);
    this.canvas.addEventListener("pointercancel", onUp);
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.camAnimating = false;
      this.cam.radius = Math.max(3.6, Math.min(12.5, this.cam.radius * (1 + e.deltaY * 0.001)));
      this.requestRender();
    }, { passive: false });

    // Touch pinch-zoom
    this.canvas.addEventListener("touchstart", (e) => {
      if (e.touches.length === 2) {
        dragging = false;
        pinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    }, { passive: true });
    this.canvas.addEventListener("touchmove", (e) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (pinchDist > 0) {
          this.camAnimating = false;
          this.cam.radius = Math.max(3.6, Math.min(12.5, this.cam.radius * (pinchDist / d)));
          this.requestRender();
        }
        pinchDist = d;
      }
    }, { passive: true });
  }

  async load(url) {
    if (!this.gl) return;
    const reqKey = url || "__auto__";
    if (this.src === reqKey && this.loaded) return;
    this.src = reqKey;
    this.loaded = false;
    this.statusEl.style.display = "flex";
    this.statusEl.textContent = "正在加载本地 3D 车模...";

    // Build smart fallback candidates (handles legacy saved config like zeekr-7x-silver.glb)
    const sameDirGlb = new URL("zeekr-7x-glacier-v213.glb", SCRIPT_BASE_URL).pathname;
    const candidates = [];
    const addCand = (u) => { if (u && !candidates.includes(u)) candidates.push(u); };

    const isLegacySilver = typeof url === "string" && (url.includes("zeekr-7x-silver.glb") || url.includes("zeekr-7x-glacier-v24.glb") || url.includes("zeekr-7x-glacier-v29.glb") || url.includes("zeekr-7x-glacier-v210.glb") || url.includes("zeekr-7x-glacier-v211.glb"));
    if (url && !isLegacySilver) addCand(url);
    addCand(sameDirGlb);
    addCand("/local/zeekr-7x-card/zeekr-7x-glacier-v213.glb");
    if (isLegacySilver) addCand(url);

    let lastErr = "HTTP 404";
    let lastUrl = candidates[0] || "";
    for (const cand of candidates) {
      lastUrl = cand;
      try {
        const resp = await fetch(cand);
        if (!resp.ok) {
          lastErr = `HTTP ${resp.status}`;
          continue;
        }
        const buf = await resp.arrayBuffer();
        this._parseGlb(buf);
        this.loaded = true;
        this.statusEl.style.display = "none";
        this._resize();
        this.requestRender();
        console.info(`[ZEEKR-7X-CARD] Loaded 3D model from: ${cand}`);
        return;
      } catch (err) {
        lastErr = err.message || String(err);
      }
    }

    this.statusEl.textContent = `3D 模型加载失败 (${lastErr}): ${lastUrl}`;
    console.error("[ZEEKR-7X-CARD] GLB load failed for all candidates:", candidates, lastErr);
  }

  _parseGlb(buf) {
    const gl = this.gl;
    const dv = new DataView(buf);
    const magic = dv.getUint32(0, true);
    if (magic !== 0x46546C67) throw new Error("无效的 GLB 文件");
    const jsonLen = dv.getUint32(12, true);
    const jsonText = new TextDecoder("utf-8").decode(new Uint8Array(buf, 20, jsonLen));
    const gltf = JSON.parse(jsonText);
    const binStart = 20 + jsonLen + 8;

    // Parse & calibrate materials to match authentic Zeekr 7X 冰川银 (Glacier Silver)
    const MAT_TUNING = {
      GlacierSilver: { baseColor: [0.44, 0.46, 0.51, 1.0], metallic: 0.68, roughness: 0.25 },
      DarkGlass:     { baseColor: [0.008, 0.010, 0.013, 0.90], metallic: 0.0, roughness: 0.14 },
      LampGlass:     { baseColor: [0.01, 0.012, 0.018, 0.22], metallic: 0.0, roughness: 0.10 },
      GlossBlack:    { baseColor: [0.004, 0.005, 0.007, 1.0], metallic: 0.08, roughness: 0.20 },
      MatteDark:     { baseColor: [0.008, 0.009, 0.012, 1.0], metallic: 0.02, roughness: 0.78 },
      TireRubber:    { baseColor: [0.007, 0.008, 0.010, 1.0], metallic: 0.0,  roughness: 0.90 },
      RimDark:       { baseColor: [0.008, 0.010, 0.013, 1.0], metallic: 0.15, roughness: 0.30 },
      ChromeAlloy:   { baseColor: [0.78, 0.80, 0.84, 1.0], metallic: 0.90, roughness: 0.26 },
      Caliper:       { baseColor: [0.15, 0.16, 0.18, 1.0], metallic: 0.48, roughness: 0.38 },
      InteriorSeat:  { baseColor: [0.54, 0.42, 0.29, 1.0], metallic: 0.0,  roughness: 0.90 },
    };
    this.materials = (gltf.materials || []).map((m) => {
      const pbr = m.pbrMetallicRoughness || {};
      const tune = MAT_TUNING[m.name] || {};
      return {
        name: m.name || "",
        baseColor: tune.baseColor || pbr.baseColorFactor || [0.54, 0.60, 0.68, 1.0],
        metallic: tune.metallic ?? pbr.metallicFactor ?? 0.2,
        roughness: tune.roughness ?? pbr.roughnessFactor ?? 0.5,
        emissive: m.emissiveFactor || [0, 0, 0],
        transparent: m.alphaMode === "BLEND",
      };
    });
    const curPaint = CAR_PAINTS[this.paintKey];
    if (curPaint) {
      for (const mat of this.materials) {
        if (mat.name === "GlacierSilver") {
          mat.baseColor = curPaint.baseColor;
          mat.metallic = curPaint.metallic;
          mat.roughness = curPaint.roughness;
        }
      }
    }

    const getSlice = (accIdx) => {
      const acc = gltf.accessors[accIdx];
      const bv = gltf.bufferViews[acc.bufferView];
      const off = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
      if (acc.componentType === 5126) {
        const compCount = acc.type === "VEC3" ? 3 : acc.type === "VEC2" ? 2 : 1;
        return new Float32Array(buf, off, acc.count * compCount);
      }
      if (acc.componentType === 5125) return new Uint32Array(buf, off, acc.count);
      if (acc.componentType === 5123) return new Uint16Array(buf, off, acc.count);
      return null;
    };

    // Build GPU buffers per node
    this.nodes = [];
    for (const n of (gltf.nodes || [])) {
      if (n.mesh === undefined) continue;
      const mesh = gltf.meshes[n.mesh];
      const prims = [];
      for (const p of mesh.primitives) {
        const pos = getSlice(p.attributes.POSITION);
        const norm = getSlice(p.attributes.NORMAL);
        const idx = getSlice(p.indices);
        const posBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
        gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);

        const normBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
        gl.bufferData(gl.ARRAY_BUFFER, norm, gl.STATIC_DRAW);

        const idxBuf = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

        prims.push({
          posBuf, normBuf, idxBuf,
          count: idx.length,
          idxType: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
          matIdx: p.material ?? 0,
        });
      }
      const name = n.name || "";
      const axis = (name === "Hood" || name === "Trunk") ? "x" : "y";
      this.nodes.push({
        name,
        axis,
        translation: n.translation || [0, 0, 0],
        prims,
      });
    }
  }

  setCameraPreset(mode, animate = true) {
    const preset = CAMERA_PRESETS[mode] || CAMERA_PRESETS.top;
    this.camTarget = { ...preset };
    if (!animate) {
      this.cam = { ...preset };
      this.camAnimating = false;
    } else {
      this.camAnimating = true;
    }
    this.requestRender();
  }

  setDoors(targets) {
    let changed = false;
    for (const k of Object.keys(this.doorDst)) {
      const v = targets[k] || 0;
      if (this.doorDst[k] !== v) {
        this.doorDst[k] = v;
        changed = true;
      }
    }
    if (changed) this.requestRender();
  }

  setWindows(targets) {
    let changed = false;
    for (const k of Object.keys(this.winDst)) {
      const v = Math.max(0, Math.min(1, targets[k] || 0));
      if (Math.abs(this.winDst[k] - v) > 0.001) {
        this.winDst[k] = v;
        changed = true;
      }
    }
    if (changed) this.requestRender();
  }

  setLights(isUnlocked) {
    const target = isUnlocked ? 1.45 : 0.06;
    if (Math.abs(this.lightDst - target) > 0.01) {
      this.lightDst = target;
      this.requestRender();
    }
  }

  triggerFlash(durationMs = 2400) {
    const now = performance.now();
    this.flashStart = now;
    this.flashUntil = now + durationMs;
    this.requestRender();
  }

  setPaint(paintKey) {
    const key = CAR_PAINTS[paintKey] ? paintKey : "glacier_silver";
    if (this.paintKey === key) return;
    this.paintKey = key;
    const p = CAR_PAINTS[key];
    for (const mat of this.materials) {
      if (mat.name === "GlacierSilver") {
        mat.baseColor = p.baseColor;
        mat.metallic = p.metallic;
        mat.roughness = p.roughness;
      }
    }
    this.requestRender();
  }

  setAutoRotate(flag) {
    if (this.autoRotate !== flag) {
      this.autoRotate = flag;
      if (flag) this.requestRender();
    }
  }

  requestRender() {
    if (this.rafId || !this.gl) return;
    this.rafId = requestAnimationFrame(() => this._frame());
  }

  _frame() {
    this.rafId = null;
    if (!this.loaded || !this.gl) return;

    let keepGoing = false;

    // 1. Smooth camera interpolation
    if (this.camAnimating) {
      const sp = 0.14;
      const dTheta = this.camTarget.theta - this.cam.theta;
      const dPhi = this.camTarget.phi - this.cam.phi;
      const dRad = this.camTarget.radius - this.cam.radius;
      if (Math.abs(dTheta) > 0.003 || Math.abs(dPhi) > 0.003 || Math.abs(dRad) > 0.01) {
        this.cam.theta += dTheta * sp;
        this.cam.phi += dPhi * sp;
        this.cam.radius += dRad * sp;
        keepGoing = true;
      } else {
        this.cam = { ...this.camTarget };
        this.camAnimating = false;
      }
    } else if (this.autoRotate) {
      this.cam.theta += 0.005;
      keepGoing = true;
    }

    // 2. Smooth door & charge-lid hinge interpolation
    for (const k of Object.keys(this.doorDst)) {
      const diff = this.doorDst[k] - this.doorCur[k];
      if (Math.abs(diff) > 0.003) {
        this.doorCur[k] += diff * 0.15;
        keepGoing = true;
      } else if (this.doorCur[k] !== this.doorDst[k]) {
        this.doorCur[k] = this.doorDst[k];
        keepGoing = true;
      }
    }
    // 3. Smooth window glass vertical slide interpolation (0 = closed, 1 = fully down)
    for (const k of Object.keys(this.winDst)) {
      const diff = this.winDst[k] - this.winCur[k];
      if (Math.abs(diff) > 0.003) {
        this.winCur[k] += diff * 0.15;
        keepGoing = true;
      } else if (this.winCur[k] !== this.winDst[k]) {
        this.winCur[k] = this.winDst[k];
        keepGoing = true;
      }
    }

    // 4. Smooth 3D headlight / taillight welcome glow & flash pulse
    const now = performance.now();
    if (now < this.flashUntil) {
      const elapsed = (now - this.flashStart) / 1000;
      // 4 crisp automotive double-flash pulses
      const pulse = Math.pow(Math.max(0, Math.sin(elapsed * Math.PI * 3.5)), 2);
      this.lightCur = 0.15 + pulse * 3.1;
      keepGoing = true;
    } else {
      const lDiff = this.lightDst - this.lightCur;
      if (Math.abs(lDiff) > 0.008) {
        this.lightCur += lDiff * 0.14;
        keepGoing = true;
      } else if (this.lightCur !== this.lightDst) {
        this.lightCur = this.lightDst;
        keepGoing = true;
      }
    }

    this._draw();
    if (keepGoing) this.requestRender();
  }

  _draw() {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = mat4Perspective(38 * Math.PI / 180, aspect, 0.1, 80.0);
    const t = this.targetCenter;
    const sinP = Math.sin(this.cam.phi), cosP = Math.cos(this.cam.phi);
    const eye = [
      t[0] + this.cam.radius * sinP * Math.sin(this.cam.theta),
      t[1] + this.cam.radius * cosP,
      t[2] + this.cam.radius * sinP * Math.cos(this.cam.theta),
    ];
    const view = mat4LookAt(eye, t, [0, 1, 0]);
    const viewProj = mat4Mul(proj, view);

    gl.useProgram(this.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.envTexture);
    gl.uniform1i(this.loc.uEnvMap, 0);
    gl.uniform1f(this.loc.uHasEnv, this.envReady ? 1.0 : 0.0);
    gl.uniformMatrix4fv(this.loc.uViewProj, false, viewProj);
    gl.uniform3fv(this.loc.uCamPos, eye);

    const drawPass = (wantTransparent) => {
      if (wantTransparent) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      } else {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }

      const GLASS_TO_DOOR = { Glass_LF: "Door_LF", Glass_RF: "Door_RF", Glass_LB: "Door_LB", Glass_RB: "Door_RB" };
      for (const node of this.nodes) {
        const parentDoor = GLASS_TO_DOOR[node.name];
        const angle = parentDoor ? (this.doorCur[parentDoor] || 0) : (this.doorCur[node.name] || 0);
        const slideY = parentDoor ? (this.winCur[node.name] || 0) * 0.48 : 0;
        const trans = slideY > 0 ? [node.translation[0], node.translation[1] - slideY, node.translation[2]] : node.translation;
        const model = mat4TranslateRot(trans, node.axis, angle);
        const normMat = mat3FromMat4(model);
        gl.uniformMatrix4fv(this.loc.uModel, false, model);
        gl.uniformMatrix3fv(this.loc.uNormMat, false, normMat);

        for (const p of node.prims) {
          const mat = this.materials[p.matIdx] || this.materials[0];
          if (Boolean(mat.transparent) !== wantTransparent) continue;

          let baseCol = mat.baseColor;
          let emissive = mat.emissive;
          if (mat.name === "HeadlightLED") {
            const g = this.lightCur;
            const dim = 0.22 + Math.min(1.0, g) * 0.78;
            baseCol = [mat.baseColor[0] * dim, mat.baseColor[1] * dim, mat.baseColor[2] * dim, 1.0];
            emissive = [mat.emissive[0] * g, mat.emissive[1] * g, mat.emissive[2] * g];
          } else if (mat.name === "TaillightRed") {
            const g = this.lightCur;
            const dim = 0.35 + Math.min(1.0, g) * 0.65;
            baseCol = [mat.baseColor[0] * dim, mat.baseColor[1] * dim, mat.baseColor[2] * dim, 1.0];
            emissive = [mat.emissive[0] * g, mat.emissive[1] * g, mat.emissive[2] * g];
          }
          gl.uniform4fv(this.loc.uBaseColor, baseCol);
          gl.uniform1f(this.loc.uMetallic, mat.metallic);
          gl.uniform1f(this.loc.uRoughness, mat.roughness);
          gl.uniform3fv(this.loc.uEmissive, emissive);
          const materialGain = mat.name === "GlacierSilver" ? 0.88 : (mat.name === "ChromeAlloy" ? 0.86 : 1.0);
          gl.uniform1f(this.loc.uMaterialGain, materialGain);

          gl.bindBuffer(gl.ARRAY_BUFFER, p.posBuf);
          gl.enableVertexAttribArray(this.loc.aPos);
          gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);

          gl.bindBuffer(gl.ARRAY_BUFFER, p.normBuf);
          gl.enableVertexAttribArray(this.loc.aNorm);
          gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);

          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.idxBuf);
          gl.drawElements(gl.TRIANGLES, p.count, p.idxType, 0);
        }
      }
    };

    drawPass(false);
    drawPass(true);
    gl.depthMask(true);
  }
}

/* ============================================================================
 * Home Assistant Lovelace Card
 * ============================================================================ */
const ENTITY_SCHEMA = {
  battery_level:        { domain: "sensor", zh: "电量", keys: ["battery_level", "dian_liang"] },
  range:                { domain: "sensor", zh: "续航", keys: ["range", "xu_hang"] },
  odometer:             { domain: "sensor", zh: "总里程", keys: ["odometer", "zong_li_cheng"] },
  speed:                { domain: "sensor", zh: "车速", keys: ["speed", "che_su"] },
  power_consumption:    { domain: "sensor", zh: "平均能耗", keys: ["power_consumption", "ping_jun_neng_hao"] },
  inside_temp:          { domain: "sensor", zh: "车内温度", keys: ["inside_temperature", "che_nei_wen_du"] },
  outside_temp:         { domain: "sensor", zh: "车外温度", keys: ["outside_temperature", "che_wai_wen_du"] },
  target_temp:          { domain: "sensor", zh: "空调设定温度", keys: ["climate_target_temperature"] },
  charge_power:         { domain: "sensor", zh: "充电功率", keys: ["charge_power", "chong_dian_gong_lu"] },
  charge_voltage:       { domain: "sensor", zh: "充电电压", keys: ["charge_voltage", "chong_dian_dian_ya"] },
  charge_current:       { domain: "sensor", zh: "充电电流", keys: ["charge_current", "chong_dian_dian_liu"] },
  remaining_charge_min: { domain: "sensor", zh: "预计充满时间", keys: ["remaining_charge_time"] },
  charge_limit_sensor:  { domain: "sensor", zh: "充电上限", keys: ["charge_limit"] },
  aux_voltage:          { domain: "sensor", zh: "12V电瓶电压", keys: ["aux_battery_voltage"] },
  aux_level:            { domain: "sensor", zh: "12V电瓶电量", keys: ["aux_battery_level"] },
  service_distance:     { domain: "sensor", zh: "保养剩余里程", keys: ["service_distance"] },
  service_days:         { domain: "sensor", zh: "保养剩余天数", keys: ["service_days"] },
  report_time:          { domain: "sensor", zh: "车况上报时间", keys: ["report_time"] },
  tyre_p_fl:            { domain: "sensor", zh: "胎压 左前", keys: ["tyre_pressure_fl"] },
  tyre_p_fr:            { domain: "sensor", zh: "胎压 右前", keys: ["tyre_pressure_fr"] },
  tyre_p_rl:            { domain: "sensor", zh: "胎压 左后", keys: ["tyre_pressure_rl"] },
  tyre_p_rr:            { domain: "sensor", zh: "胎压 右后", keys: ["tyre_pressure_rr"] },
  tyre_t_fl:            { domain: "sensor", zh: "胎温 左前", keys: ["tyre_temperature_fl"] },
  tyre_t_fr:            { domain: "sensor", zh: "胎温 右前", keys: ["tyre_temperature_fr"] },
  tyre_t_rl:            { domain: "sensor", zh: "胎温 左后", keys: ["tyre_temperature_rl"] },
  tyre_t_rr:            { domain: "sensor", zh: "胎温 右后", keys: ["tyre_temperature_rr"] },

  charging:             { domain: "binary_sensor", zh: "充电中", keys: ["charging"] },
  plugged_in:           { domain: "binary_sensor", zh: "已连接充电枪", keys: ["plugged_in"] },
  door_fl:              { domain: "binary_sensor", zh: "左前门", keys: ["door_open_fl"] },
  door_fr:              { domain: "binary_sensor", zh: "右前门", keys: ["door_open_fr"] },
  door_rl:              { domain: "binary_sensor", zh: "左后门", keys: ["door_open_rl"] },
  door_rr:              { domain: "binary_sensor", zh: "右后门", keys: ["door_open_rr"] },
  trunk:                { domain: "binary_sensor", zh: "后备箱", keys: ["trunk_open"] },
  btn_trunk:            { domain: "button", zh: "打开后备箱", keys: ["trunk_release"] },
  hood:                 { domain: "binary_sensor", zh: "前机盖", keys: ["hood_open"] },
  window_fl:            { domain: "binary_sensor", zh: "左前车窗", keys: ["window_open_fl"] },
  window_fr:            { domain: "binary_sensor", zh: "右前车窗", keys: ["window_open_fr"] },
  window_rl:            { domain: "binary_sensor", zh: "左后车窗", keys: ["window_open_rl"] },
  window_rr:            { domain: "binary_sensor", zh: "右后车窗", keys: ["window_open_rr"] },
  tyre_w_fl:            { domain: "binary_sensor", zh: "胎压报警 左前", keys: ["tyre_warning_fl"] },
  tyre_w_fr:            { domain: "binary_sensor", zh: "胎压报警 右前", keys: ["tyre_warning_fr"] },
  tyre_w_rl:            { domain: "binary_sensor", zh: "胎压报警 左后", keys: ["tyre_warning_rl"] },
  tyre_w_rr:            { domain: "binary_sensor", zh: "胎压报警 右后", keys: ["tyre_warning_rr"] },

  central_lock:         { domain: "lock", zh: "车门锁", keys: ["central_lock", "lock"] },
  charge_lid:           { domain: "lock", zh: "充电口盖", keys: ["charge_lid"] },
  sunshade:             { domain: "cover", zh: "遮阳帘", keys: ["sunshade"] },
  windows:              { domain: "cover", zh: "所有车窗", keys: ["windows"] },
  climate:              { domain: "climate", zh: "空调", keys: ["climate"] },
  charging_switch:      { domain: "switch", zh: "充电", keys: ["charging"] },
  defrost:              { domain: "switch", zh: "前风挡除霜", keys: ["defrost"] },
  steering_heat:        { domain: "switch", zh: "方向盘加热", keys: ["steering_wheel_heat"] },
  sentry:               { domain: "switch", zh: "哨兵模式", keys: ["sentry"] },
  charge_limit_num:     { domain: "number", zh: "充电上限", keys: ["charge_limit"] },
  ac_duration_num:      { domain: "number", zh: "空调运行时长", keys: ["ac_duration"] },
  seat_heat_fl:         { domain: "select", zh: "座椅 · 主驾加热", keys: ["seat_heat_driver"] },
  seat_heat_fr:         { domain: "select", zh: "座椅 · 副驾加热", keys: ["seat_heat_passenger"] },
  seat_heat_rl:         { domain: "select", zh: "座椅 · 左后加热", keys: ["seat_heat_rear_left"] },
  seat_heat_rr:         { domain: "select", zh: "座椅 · 右后加热", keys: ["seat_heat_rear_right"] },
  seat_vent_fl:         { domain: "select", zh: "座椅 · 主驾通风", keys: ["seat_vent_driver"] },
  seat_vent_fr:         { domain: "select", zh: "座椅 · 副驾通风", keys: ["seat_vent_passenger"] },
  btn_flash:            { domain: "button", zh: "闪灯", keys: ["flash_blinkers"] },
  btn_honk:             { domain: "button", zh: "鸣笛并闪灯", keys: ["honk_flash"] },
  btn_quick_cool:       { domain: "button", zh: "极速降温", keys: ["quick_cool"] },
  btn_quick_heat:       { domain: "button", zh: "极速升温", keys: ["quick_heat"] },
  btn_refresh:          { domain: "button", zh: "立即刷新", keys: ["refresh"] },
  tracker:              { domain: "device_tracker", zh: "位置", keys: ["location", "position"] },
};

const SEAT_OPTIONS = ["关闭", "1档", "2档", "3档"];

function createMockState() {
  return {
    battery_level: 78, range: 486, odometer: 14280, speed: 0, power_consumption: 15.8,
    inside_temp: 24.5, outside_temp: 19.0, target_temp: 22.0,
    charge_power: 11.2, charge_voltage: 382, charge_current: 29.3,
    remaining_charge_min: 75, charge_limit: 90, aux_voltage: 13.8, aux_level: 94,
    service_distance: 5720, service_days: 142, report_time: "刚刚",
    tyre_p_fl: 252, tyre_p_fr: 250, tyre_p_rl: 255, tyre_p_rr: 254,
    tyre_t_fl: 26,  tyre_t_fr: 26,  tyre_t_rl: 25,  tyre_t_rr: 25,
    tyre_w_fl: false, tyre_w_fr: false, tyre_w_rl: false, tyre_w_rr: false,
    charging: false, plugged_in: false,
    door_fl: false, door_fr: false, door_rl: false, door_rr: false,
    trunk: false, hood: false,
    window_fl: false, window_fr: false, window_rl: false, window_rr: false,
    win_pos_fl: 0, win_pos_fr: 0, win_pos_rl: 0, win_pos_rr: 0,
    locked: true, charge_lid_open: false, sunshade_open: false, windows_open: false,
    climate_on: false, climate_mode: "off", defrost: false, steering_heat: false,
    sentry: false, ac_duration: 15,
    seat_heat_fl: "关闭", seat_heat_fr: "关闭", seat_heat_rl: "关闭", seat_heat_rr: "关闭",
    seat_vent_fl: "关闭", seat_vent_fr: "关闭", location: "home",
  };
}

class Zeekr7xCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._activeTab = "controls";
    this._demoMode = false;
    this._mock = createMockState();
    this._entityMap = {};
    this._entityMapHash = "";
    this._lastRenderKey = "";
    this._shellBuilt = false;
    this._viewMode = "top";
    this._zoomLevel = 0;
    this._hasAppliedDefaultView = false;
    this._carColor = "glacier_silver";
    this._viewer = null;
    this._officialFrame = null;
    this._officialReady = false;
    this._officialStateKey = "";
    this._officialMessageHandler = null;
    this._refreshing = false;
    this._toastMsg = "";
    this._toastTimer = null;
  }

  static getConfigElement() {
    return document.createElement("zeekr-7x-card-editor");
  }

  static getStubConfig() {
    return {
      title: "ZEEKR 7X",
      model_3d: "/local/zeekr-7x-card/zeekr-7x-glacier-v213.glb",
      default_view: "top",
      car_color: "glacier_silver",
      pressure_unit: "bar",
      demo_mode: false,
      light_effects: false,
      device_id: "",
      entity_prefix: "",
    };
  }

  setConfig(config) {
    this._config = {
      title: "ZEEKR 7X",
      model_3d: "/local/zeekr-7x-card/zeekr-7x-glacier-v213.glb",
      default_view: "top",
      car_color: "glacier_silver",
      pressure_unit: "bar",
      demo_mode: false,
      light_effects: false,
      device_id: "",
      entity_prefix: "",
      entities: {},
      ...config,
    };
    this._demoMode = Boolean(this._config.demo_mode);
    this._viewMode = this._config.default_view === "iso" ? "iso" : "top";
    const cfgColor = this._config.car_color || "";
    this._carColor = CAR_PAINTS[cfgColor] ? cfgColor : "glacier_silver";
    this._entityMapHash = "";
    this._lastRenderKey = "";
    this._render(true);
  }

  set hass(hass) {
    this._hass = hass;
    this._resolveEntities();
    this._render(false);
  }

  getCardSize() {
    return 9;
  }

  getGridOptions() {
    return {
      columns: 12,
      min_columns: 6,
      max_columns: 24,
      rows: "auto",
      min_rows: 6,
    };
  }

  _resolveEntities() {
    if (!this._hass) return;
    const states = this._hass.states || {};
    const stateKeys = Object.keys(states);
    const hash = `${stateKeys.length}|${this._config.device_id}|${this._config.entity_prefix}|${JSON.stringify(this._config.entities || {})}`;
    if (hash === this._entityMapHash) return;
    this._entityMapHash = hash;

    const map = {};
    const overrides = this._config.entities || {};
    const prefix = (this._config.entity_prefix || "").trim().toLowerCase();
    const targetDeviceId = (this._config.device_id || "").trim();

    const regEntities = this._hass.entities || {};
    let zeekrDeviceIds = new Set();
    let candidateIds = [];

    for (const [eid, meta] of Object.entries(regEntities)) {
      if (meta && meta.platform === "zeekr_ev") {
        if (meta.device_id) zeekrDeviceIds.add(meta.device_id);
        if (!targetDeviceId || meta.device_id === targetDeviceId) {
          candidateIds.push(eid);
        }
      }
    }

    if (!targetDeviceId && zeekrDeviceIds.size > 1) {
      const firstDev = Array.from(zeekrDeviceIds)[0];
      candidateIds = candidateIds.filter((eid) => regEntities[eid]?.device_id === firstDev);
    }

    if (candidateIds.length === 0) {
      candidateIds = stateKeys.filter((eid) => {
        if (prefix) return eid.toLowerCase().includes(prefix);
        const fn = (states[eid]?.attributes?.friendly_name || "").toLowerCase();
        return eid.toLowerCase().includes("zeekr") || fn.includes("zeekr") || fn.includes("极氪") || fn.includes("7x");
      });
    }

    for (const [slot, spec] of Object.entries(ENTITY_SCHEMA)) {
      if (overrides[slot]) { map[slot] = overrides[slot]; continue; }
      const domPrefix = `${spec.domain}.`;
      const pool = candidateIds.filter((id) => id.startsWith(domPrefix));
      let found = pool.find((id) => {
        const fn = (states[id]?.attributes?.friendly_name || "").trim();
        return fn === spec.zh || fn.endsWith(` ${spec.zh}`) || fn.endsWith(spec.zh);
      });
      if (!found) {
        found = pool.find((id) => {
          const low = id.toLowerCase();
          return spec.keys.some((k) => low.endsWith(`_${k}`) || low.includes(k));
        });
      }
      if (found) map[slot] = found;
    }
    this._entityMap = map;
  }

  _getStateObj(slot) {
    if (!this._hass) return null;
    const eid = this._entityMap[slot];
    return eid ? this._hass.states[eid] : null;
  }

  _num(slot, fallback = null) {
    const obj = this._getStateObj(slot);
    if (!obj || obj.state === "unavailable" || obj.state === "unknown") return fallback;
    const n = parseFloat(obj.state);
    return Number.isFinite(n) ? n : fallback;
  }

  _bool(slot, fallback = false) {
    const obj = this._getStateObj(slot);
    if (!obj || obj.state === "unavailable" || obj.state === "unknown") return fallback;
    return obj.state === "on" || obj.state === "open" || obj.state === "unlocked";
  }

  _str(slot, fallback = "") {
    const obj = this._getStateObj(slot);
    if (!obj || obj.state === "unavailable" || obj.state === "unknown") return fallback;
    return obj.state;
  }

  _winPos(slot, windowsCoverObj) {
    const obj = this._getStateObj(slot);
    // 1. Exact per-window position attribute exposed by zeekr_ev v4+ (0..100)
    const rawPos = obj?.attributes?.position ?? obj?.attributes?.window_pos;
    if (rawPos !== undefined && rawPos !== null && Number.isFinite(Number(rawPos))) {
      return Math.max(0, Math.min(100, Number(rawPos)));
    }
    // 2. Fallback: if binary_sensor is on, use cover.all_windows current_position if > 0, else 100
    const isOpen = this._bool(slot, false);
    if (!isOpen) return 0;
    const coverPos = windowsCoverObj?.attributes?.current_position;
    if (coverPos !== undefined && coverPos !== null && Number(coverPos) > 0) {
      return Math.max(0, Math.min(100, Number(coverPos)));
    }
    return 100;
  }

  _collectData() {
    const matchedCount = Object.keys(this._entityMap).length;
    if (this._demoMode || !this._hass || matchedCount === 0) {
      return { ...this._mock, isDemo: true, matchedCount };
    }

    const climateObj = this._getStateObj("climate");
    const hvacMode = climateObj?.state || "off";
    const climateOn = hvacMode !== "off" && hvacMode !== "unavailable" && hvacMode !== "unknown";
    const targetTemp = climateObj?.attributes?.temperature ?? this._num("target_temp", 22);
    const insideTemp = this._num("inside_temp", climateObj?.attributes?.current_temperature ?? null);
    let climateVisualMode = "off";
    if (climateOn) {
      if (hvacMode === "heat") climateVisualMode = "heat";
      else if (hvacMode === "cool") climateVisualMode = "cool";
      else climateVisualMode = insideTemp !== null && targetTemp > insideTemp ? "heat" : "cool";
    }

    const lockObj = this._getStateObj("central_lock");
    const locked = lockObj ? lockObj.state === "locked" : true;
    const lidObj = this._getStateObj("charge_lid");
    const chargeLidOpen = lidObj ? lidObj.state === "unlocked" : false;
    const sunshadeObj = this._getStateObj("sunshade");
    const sunshadeOpen = sunshadeObj ? sunshadeObj.state === "open" : false;
    const windowsObj = this._getStateObj("windows");
    const windowsOpen = windowsObj ? windowsObj.state === "open" : false;

    let reportLabel = "--";
    const repRaw = this._str("report_time", "");
    if (repRaw) {
      const dt = new Date(repRaw);
      if (!isNaN(dt.getTime())) {
        const diffMin = Math.max(0, Math.round((Date.now() - dt.getTime()) / 60000));
        reportLabel = diffMin < 1 ? "刚刚" : diffMin < 60 ? `${diffMin}分钟前` : `${Math.floor(diffMin / 60)}小时前`;
      }
    }

    const chargePower = this._num("charge_power", 0);
    const chargeVoltage = this._num("charge_voltage", 0);
    const chargeCurrent = this._num("charge_current", 0);
    const remChargeMin = this._num("remaining_charge_min", 0);
    const rawCharging = this._bool("charging", false);
    const isActuallyCharging = (rawCharging && (chargePower > 0.05 || chargeCurrent > 0.1 || remChargeMin > 0)) || chargePower > 0.2;

    return {
      isDemo: false, matchedCount,
      battery_level: this._num("battery_level", 0),
      range: this._num("range", 0),
      odometer: this._num("odometer", 0),
      speed: this._num("speed", 0),
      power_consumption: this._num("power_consumption", null),
      inside_temp: insideTemp,
      outside_temp: this._num("outside_temp", null),
      target_temp: targetTemp,
      charge_power: chargePower,
      charge_voltage: chargeVoltage,
      charge_current: chargeCurrent,
      remaining_charge_min: remChargeMin,
      charge_limit: this._num("charge_limit_num", this._num("charge_limit_sensor", 90)),
      aux_voltage: this._num("aux_voltage", null),
      aux_level: this._num("aux_level", null),
      service_distance: this._num("service_distance", null),
      service_days: this._num("service_days", null),
      report_time: reportLabel,
      tyre_p_fl: this._num("tyre_p_fl", null), tyre_p_fr: this._num("tyre_p_fr", null),
      tyre_p_rl: this._num("tyre_p_rl", null), tyre_p_rr: this._num("tyre_p_rr", null),
      tyre_t_fl: this._num("tyre_t_fl", null), tyre_t_fr: this._num("tyre_t_fr", null),
      tyre_t_rl: this._num("tyre_t_rl", null), tyre_t_rr: this._num("tyre_t_rr", null),
      tyre_w_fl: this._bool("tyre_w_fl", false), tyre_w_fr: this._bool("tyre_w_fr", false),
      tyre_w_rl: this._bool("tyre_w_rl", false), tyre_w_rr: this._bool("tyre_w_rr", false),
      charging: isActuallyCharging,
      plugged_in: this._bool("plugged_in", false),
      door_fl: this._bool("door_fl", false), door_fr: this._bool("door_fr", false),
      door_rl: this._bool("door_rl", false), door_rr: this._bool("door_rr", false),
      trunk: this._bool("trunk", false), hood: this._bool("hood", false),
      window_fl: this._bool("window_fl", false) || windowsOpen,
      window_fr: this._bool("window_fr", false) || windowsOpen,
      window_rl: this._bool("window_rl", false) || windowsOpen,
      window_rr: this._bool("window_rr", false) || windowsOpen,
      win_pos_fl: this._winPos("window_fl", windowsObj),
      win_pos_fr: this._winPos("window_fr", windowsObj),
      win_pos_rl: this._winPos("window_rl", windowsObj),
      win_pos_rr: this._winPos("window_rr", windowsObj),
      locked, charge_lid_open: chargeLidOpen, sunshade_open: sunshadeOpen, windows_open: windowsOpen,
      climate_on: climateOn, climate_mode: climateVisualMode,
      defrost: this._bool("defrost", false), steering_heat: this._bool("steering_heat", false),
      sentry: this._bool("sentry", false), ac_duration: this._num("ac_duration_num", 15),
      seat_heat_fl: this._str("seat_heat_fl", "关闭"), seat_heat_fr: this._str("seat_heat_fr", "关闭"),
      seat_heat_rl: this._str("seat_heat_rl", "关闭"), seat_heat_rr: this._str("seat_heat_rr", "关闭"),
      seat_vent_fl: this._str("seat_vent_fl", "关闭"), seat_vent_fr: this._str("seat_vent_fr", "关闭"),
      location: this._str("tracker", "--"),
    };
  }

  _toast(msg) {
    this._toastMsg = msg;
    clearTimeout(this._toastTimer);
    this._render(true);
    this._toastTimer = setTimeout(() => {
      this._toastMsg = "";
      this._render(true);
    }, 2400);
  }

  _call(domain, service, data) {
    if (!this._hass) return;
    this._hass.callService(domain, service, data);
  }

  _handleAction(action, payload) {
    const d = this._collectData();

    if (action === "toggle_view") {
      const next = this._viewMode === "top" ? "iso" : "top";
      this._viewMode = next;
      if (this._officialFrame?.contentWindow) this._officialFrame.contentWindow.postMessage({ type: "updateModel", carStatus: { commandAction: next === "top" ? "2" : "1" } }, "*");
      if (next === "top") this._zoomLevel = 0;
      this._toast(next === "top" ? "已复位至正顶俯视图" : "已切换至 45° 立体视角");
      return;
    }

    if (action === "zoom_in" || action === "zoom_out") {
      this._officialFrame?.contentWindow?.postMessage({ type: "adjustCameraZoom", direction: action === "zoom_in" ? 1 : -1 }, "*");
      return;
    }

    if (action === "cycle_color") {
      const idx = PAINT_KEYS.indexOf(this._carColor);
      const nextKey = PAINT_KEYS[(idx + 1) % PAINT_KEYS.length];
      this._carColor = nextKey;
      try { localStorage.setItem("zeekr_7x_car_color", nextKey); } catch (_) {}
      this._officialStateKey = "";
      this._sendOfficialUpdate(this._collectData());
      this._toast(`车漆已切换: ${CAR_PAINTS[nextKey].name}`);
      return;
    }

    if (action === "toggle_demo") {
      this._demoMode = !this._demoMode;
      this._toast(this._demoMode ? "已进入模拟演示模式 (可测试开关门)" : "已切回实时车辆数据");
      return;
    }

    if (action === "tab") {
      this._activeTab = payload;
      this._render(true);
      return;
    }

    if (action === "flash" || action === "honk") {

      if (!d.isDemo) {
        const eid = this._entityMap[action === "flash" ? "btn_flash" : "btn_honk"];
        if (eid) this._call("button", "press", { entity_id: eid });
      }
      this._toast(action === "flash" ? "已发送闪灯指令" : "已发送鸣笛闪灯指令");
      return;
    }

    if (action === "refresh") {
      this._refreshing = true;
      this._render(true);
      setTimeout(() => { this._refreshing = false; this._render(true); }, 1000);
      if (!d.isDemo && this._entityMap.btn_refresh) {
        this._call("button", "press", { entity_id: this._entityMap.btn_refresh });
      }
      this._toast("正在刷新极氪 7X 车况...");
      return;
    }

    if (action === "trunk") {
      if (d.isDemo) {
        this._mock.trunk = !this._mock.trunk;
        this._toast(this._mock.trunk ? "模拟后备箱已打开" : "模拟后备箱已关闭");
      } else if (this._entityMap.btn_trunk) {
        this._call("button", "press", { entity_id: this._entityMap.btn_trunk });
        this._toast("已发送后备箱解锁指令；若尾门未自动抬起，请手动抬起");
      } else {
        this._toast("未找到后备箱控制实体，请重载 zeekr_ev 集成");
      }
      return;
    }

    if (d.isDemo) {
      switch (action) {
        case "lock": this._mock.locked = !this._mock.locked; this._toast(this._mock.locked ? "已落锁" : "已解锁"); break;
        case "charge_lid": this._mock.charge_lid_open = !this._mock.charge_lid_open; this._toast(this._mock.charge_lid_open ? "充电口盖已打开" : "充电口盖已关闭"); break;
        case "sentry": this._mock.sentry = !this._mock.sentry; this._toast(this._mock.sentry ? "哨兵模式已布防" : "哨兵模式已关闭"); break;
        case "sunshade": this._mock.sunshade_open = !this._mock.sunshade_open; this._toast(this._mock.sunshade_open ? "遮阳帘已打开" : "遮阳帘已关闭"); break;
        case "windows":
          this._mock.windows_open = !this._mock.windows_open;
          this._mock.window_fl = this._mock.window_fr = this._mock.window_rl = this._mock.window_rr = this._mock.windows_open;
          this._mock.win_pos_fl = this._mock.win_pos_fr = this._mock.win_pos_rl = this._mock.win_pos_rr = this._mock.windows_open ? 100 : 0;
          this._toast(this._mock.windows_open ? "所有车窗已降下 (100%)" : "所有车窗已关闭 (0%)");
          break;
        case "cycle_demo_win": {
          const nextPct = this._mock.win_pos_fl >= 100 ? 0 : this._mock.win_pos_fl >= 50 ? 100 : 50;
          this._mock.win_pos_fl = this._mock.win_pos_fr = this._mock.win_pos_rl = this._mock.win_pos_rr = nextPct;
          this._mock.windows_open = nextPct > 0;
          this._mock.window_fl = this._mock.window_fr = this._mock.window_rl = this._mock.window_rr = nextPct > 0;
          this._toast(`模拟车窗开度: ${nextPct}%`);
          break;
        }
        case "charging":
          this._mock.charging = !this._mock.charging;
          this._mock.plugged_in = this._mock.charging;
          this._mock.charge_lid_open = this._mock.charging;
          this._toast(this._mock.charging ? "模拟开始充电 (11.2 kW)" : "已停止充电");
          break;
        case "climate_toggle":
          this._mock.climate_on = !this._mock.climate_on;
          this._mock.climate_mode = this._mock.climate_on ? (this._mock.target_temp > this._mock.inside_temp ? "heat" : "cool") : "off";
          this._toast(this._mock.climate_on ? "空调已开启" : "空调已关闭");
          break;
        case "temp_delta":
          this._mock.target_temp = Math.min(30, Math.max(16, +(this._mock.target_temp + payload).toFixed(1)));
          if (this._mock.climate_on) this._mock.climate_mode = this._mock.target_temp > this._mock.inside_temp ? "heat" : "cool";
          break;
        case "quick_cool": this._mock.climate_on = true; this._mock.target_temp = 16; this._mock.climate_mode = "cool"; this._toast("已开启极速降温 (16°C)"); break;
        case "quick_heat": this._mock.climate_on = true; this._mock.target_temp = 30; this._mock.climate_mode = "heat"; this._toast("已开启极速升温 (30°C)"); break;
        case "defrost": this._mock.defrost = !this._mock.defrost; this._toast(this._mock.defrost ? "前风挡除霜已开启" : "前风挡除霜已关闭"); break;
        case "steering_heat": this._mock.steering_heat = !this._mock.steering_heat; this._toast(this._mock.steering_heat ? "方向盘加热已开启" : "方向盘加热已关闭"); break;
        case "cycle_seat": {
          const cur = this._mock[payload] || "关闭";
          const next = SEAT_OPTIONS[(SEAT_OPTIONS.indexOf(cur) + 1) % SEAT_OPTIONS.length];
          this._mock[payload] = next;
          this._toast(`座椅档位已切换: ${next}`);
          break;
        }
        case "toggle_door":
          this._mock[payload] = !this._mock[payload];
          break;
        case "charge_limit":
          this._mock.charge_limit = Number(payload);
          this._toast(`充电上限已设为 ${payload}%`);
          break;
      }
      this._render(true);
      return;
    }

    switch (action) {
      case "lock":
        if (this._entityMap.central_lock) { this._call("lock", d.locked ? "unlock" : "lock", { entity_id: this._entityMap.central_lock }); this._toast(d.locked ? "正在解锁车门..." : "正在落锁车门..."); }
        break;
      case "charge_lid":
        if (this._entityMap.charge_lid) { this._call("lock", d.charge_lid_open ? "lock" : "unlock", { entity_id: this._entityMap.charge_lid }); this._toast(d.charge_lid_open ? "正在关闭充电口盖..." : "正在打开充电口盖..."); }
        break;
      case "sentry":
        if (this._entityMap.sentry) { this._call("switch", d.sentry ? "turn_off" : "turn_on", { entity_id: this._entityMap.sentry }); this._toast(d.sentry ? "正在关闭哨兵模式..." : "正在开启哨兵模式..."); }
        break;
      case "sunshade":
        if (this._entityMap.sunshade) { this._call("cover", d.sunshade_open ? "close_cover" : "open_cover", { entity_id: this._entityMap.sunshade }); this._toast(d.sunshade_open ? "正在关闭遮阳帘..." : "正在打开遮阳帘..."); }
        break;
      case "windows":
        if (this._entityMap.windows) { this._call("cover", d.windows_open ? "close_cover" : "open_cover", { entity_id: this._entityMap.windows }); this._toast(d.windows_open ? "正在关闭所有车窗..." : "正在开启车窗通风..."); }
        break;
      case "charging":
        if (this._entityMap.charging_switch) { this._call("switch", d.charging ? "turn_off" : "turn_on", { entity_id: this._entityMap.charging_switch }); this._toast(d.charging ? "正在停止充电..." : "正在启动充电..."); }
        break;
      case "climate_toggle":
        if (this._entityMap.climate) { this._call("climate", d.climate_on ? "turn_off" : "turn_on", { entity_id: this._entityMap.climate }); this._toast(d.climate_on ? "正在关闭空调..." : "正在开启空调..."); }
        break;
      case "temp_delta":
        if (this._entityMap.climate) {
          const nextT = Math.min(30, Math.max(16, +(d.target_temp + payload).toFixed(1)));
          this._call("climate", "set_temperature", { entity_id: this._entityMap.climate, temperature: nextT });
          this._toast(`空调设定温度: ${nextT}°C`);
        }
        break;
      case "quick_cool":
        if (this._entityMap.btn_quick_cool) { this._call("button", "press", { entity_id: this._entityMap.btn_quick_cool }); this._toast("已发送极速降温指令"); }
        break;
      case "quick_heat":
        if (this._entityMap.btn_quick_heat) { this._call("button", "press", { entity_id: this._entityMap.btn_quick_heat }); this._toast("已发送极速升温指令"); }
        break;
      case "defrost":
        if (this._entityMap.defrost) { this._call("switch", d.defrost ? "turn_off" : "turn_on", { entity_id: this._entityMap.defrost }); this._toast(d.defrost ? "正在关闭前风挡除霜..." : "正在开启前风挡除霜..."); }
        break;
      case "steering_heat":
        if (this._entityMap.steering_heat) { this._call("switch", d.steering_heat ? "turn_off" : "turn_on", { entity_id: this._entityMap.steering_heat }); this._toast(d.steering_heat ? "正在关闭方向盘加热..." : "正在开启方向盘加热..."); }
        break;
      case "cycle_seat": {
        const eid = this._entityMap[payload];
        if (eid) {
          const cur = d[payload] || "关闭";
          const next = SEAT_OPTIONS[(SEAT_OPTIONS.indexOf(cur) + 1) % SEAT_OPTIONS.length];
          this._call("select", "select_option", { entity_id: eid, option: next });
          this._toast(`座椅已切换至: ${next}`);
        }
        break;
      }
      case "charge_limit":
        if (this._entityMap.charge_limit_num) { this._call("number", "set_value", { entity_id: this._entityMap.charge_limit_num, value: Number(payload) }); this._toast(`充电上限已设为 ${payload}%`); }
        break;
    }
  }

  _fmtPressure(kpa) {
    if (kpa === null || kpa === undefined) return "--";
    if (this._config.pressure_unit === "kpa") return `${Math.round(kpa)} kPa`;
    return `${(kpa / 100).toFixed(2)} bar`;
  }

  _seatLevel(str) {
    const idx = SEAT_OPTIONS.indexOf(str);
    return idx > 0 ? idx : 0;
  }

  _officialProductCodes() {
    const paintCodes = {
      glacier_silver: "Z008PC044", polar_white: "Z008PC003", star_gray: "Z008PC043",
      polar_black: "Z008PC006", forest_green: "Z008PC005", dawn_brown: "Z008PC066", stream_blue: "Z008PC004",
    };
    return [paintCodes[this._carColor] || "Z008PC044", "Z008PC010", "Z008PC012", "Z008PC036", "Z008PC015", "Z008PC023"];
  }

  _officialVehicleStatus(d) {
    const winStatus = (position, open) => {
      const p = position ?? (open ? 100 : 0);
      return p <= 0 ? 2 : p >= 95 ? 1 : 0;
    };
    return {
      carLock: d.locked ? 0 : 1,
      door1Status: d.door_fl ? 1 : 0, door2Status: d.door_fr ? 1 : 0,
      door3Status: d.door_rr ? 1 : 0, door4Status: d.door_rl ? 1 : 0,
      window1Status: winStatus(d.win_pos_fl, d.window_fl), window2Status: winStatus(d.win_pos_fr, d.window_fr),
      window3Status: winStatus(d.win_pos_rr, d.window_rr), window4Status: winStatus(d.win_pos_rl, d.window_rl),
      frontHoodStatus: d.hood ? 1 : 0, rearTrunkStatus: d.trunk ? 1 : 0,
      chongdianKougai: d.charge_lid_open ? 1 : 0, sunShade1: d.sunshade_open ? 1 : 0,
    };
  }

  _sendOfficialUpdate(d) {
    if (!this._officialReady || !this._officialFrame?.contentWindow) return;
    const codes = this._officialProductCodes();
    const status = this._officialVehicleStatus(d);
    const stateKey = `${codes.join(",")}|${JSON.stringify(status)}`;
    if (stateKey === this._officialStateKey) return;
    this._officialStateKey = stateKey;
    this._officialFrame.contentWindow.postMessage({
      type: "updateModel",
      carAppearence: { versionId: "", productList: codes, carOrdersType: 0 },
      isVehicle: 0,
      carStatus: status,
    }, "*");
  }

  _sync3d(d) {
    const stage3d = this.shadowRoot.getElementById("stage3d");
    if (!stage3d) return;
    if (!this._officialFrame) {
      const frame = document.createElement("iframe");
      frame.title = "ZEEKR 7X 官网 3D 车型素材";
      frame.src = "/local/zeekr-7x-card/official7x-v237/index.html?bgColor=101827&v=2.95";
      frame.setAttribute("allow", "autoplay; fullscreen");
      frame.setAttribute("loading", "eager");
      frame.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0;background:#101827;";
      stage3d.innerHTML = "";
      stage3d.appendChild(frame);
      this._officialFrame = frame;
      this._officialMessageHandler = (event) => {
        if (event.source !== frame.contentWindow || !event.data?.type) return;
        if (event.data.type === "cameraInteraction") {
          this._cameraInteracted = true;
          if (this._viewMode !== "iso") {
            this._viewMode = "iso";
            this._render(true);
          }
          return;
        }
        if (event.data.type === "LayaInit") {
          this._officialReady = true;
          this._officialStateKey = "";
          frame.contentWindow.postMessage({
            type: "init", cartype: "7XA2",
            carAppearence: { versionId: "", productList: this._officialProductCodes(), carOrdersType: 0 },
            isVehicle: 0,
          }, "*");
          this._syncOfficialLightEffects();
          this._sendOfficialUpdate(this._collectData());
        } else if (event.data.type === "LoadCarComplete") {
          this._officialReady = true;
          this._officialStateKey = "";
          this._syncOfficialLightEffects();
          this._sendOfficialUpdate(this._collectData());
          if (!this._hasAppliedDefaultView) {
            this._officialFrame.contentWindow.postMessage({ type: "updateModel", carStatus: { commandAction: "2" } }, "*");
                        this._zoomLevel = 0;
            this._hasAppliedDefaultView = true;
          }
        }
      };
      window.addEventListener("message", this._officialMessageHandler);
    }
    this._sendOfficialUpdate(d);
    this._syncOfficialLightEffects();
  }
  _syncOfficialLightEffects() {
    if (!this._officialFrame?.contentWindow) return;
    this._officialFrame.contentWindow.postMessage({
      type: "setLightEffects",
      enabled: Boolean(this._config?.light_effects),
    }, "*");
  }
  _buildShellOnce() {
    if (this._shellBuilt) return;
    this._shellBuilt = true;
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Segoe UI", Roboto, sans-serif;
          --z-bg: linear-gradient(155deg, #0d131f 0%, #141d2e 55%, #0c111b 100%);
          --z-surface: rgba(255, 255, 255, 0.045);
          --z-surface-hover: rgba(255, 255, 255, 0.09);
          --z-border: rgba(255, 255, 255, 0.09);
          --z-text: #f1f5f9;
          --z-muted: #94a3b8;
          --z-green: #10b981;
          --z-amber: #f59e0b;
          --z-red: #ef4444;
        }
        ha-card {
          container-type: inline-size;
          container-name: zeekr-card;
          background: var(--z-bg); color: var(--z-text); border-radius: 22px;
          border: 1px solid var(--z-border); overflow: hidden; position: relative;
          box-shadow: 0 18px 40px rgba(0,0,0,0.45); padding: 16px;
        }
        .card-body {
          display: flex;
          flex-direction: column;
        }
        .col-visual, .col-panel {
          min-width: 0;
        }
        /* Mobile keeps the original order: Energy -> Stage -> Controls */
        .col-panel { display: contents; }
        #energySlot { order: 1; }
        .col-visual { order: 2; }
        #bottomSlot { order: 3; }

        /* Tablet & PC Widescreen (>= 580px): 2-Column Side-by-Side Layout */
        @container zeekr-card (min-width: 580px) {
          .card-body {
            display: grid;
            grid-template-columns: minmax(0, 1.25fr) minmax(300px, 1fr);
            gap: 16px;
            align-items: stretch;
          }
          .col-visual {
            order: 1;
            display: flex;
            flex-direction: column;
          }
          .col-panel {
            order: 2;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
          }
          .stage {
            height: 100%;
            min-height: 410px;
            margin-bottom: 0;
          }
          .hud-badge {
            font-size: 11.5px;
            padding: 5px 10px;
          }
          .hud-tyre .p { font-size: 12.5px; }
          .hud-tyre .t { font-size: 11px; }
          .ctrl-btn {
            padding: 12px 8px;
            font-size: 12px;
          }
          .ctrl-ico { font-size: 20px; }
        }

        /* Large Desktop (>= 860px): Even larger 3D showcase */
        @container zeekr-card (min-width: 860px) {
          .card-body {
            grid-template-columns: minmax(0, 1.45fr) minmax(360px, 1fr);
            gap: 20px;
          }
          .stage {
            min-height: 480px;
          }
          .soc-num { font-size: 36px; }
          .range-val { font-size: 24px; }
          .title-wrap h2 { font-size: 17px; }
        }
        .header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
        .brand { display: flex; align-items: center; gap: 10px; }
        .brand-mark {
          width: 30px; height: 30px; border-radius: 9px;
          background: linear-gradient(135deg, rgba(255,255,255,0.14), rgba(255,255,255,0.03));
          border: 1px solid rgba(255,255,255,0.16); display: grid; place-items: center;
          font-weight: 800; font-size: 13px; color: #fff;
        }
        .title-wrap h2 { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: 1px; }
        .sub { font-size: 11px; color: var(--z-muted); display: flex; align-items: center; gap: 6px; margin-top: 2px; }
        .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--z-green); box-shadow: 0 0 8px var(--z-green); }
        .header-actions { display: flex; align-items: center; gap: 6px; }
        .pill-btn {
          background: var(--z-surface); border: 1px solid var(--z-border); color: var(--z-text);
          border-radius: 999px; padding: 5px 10px; font-size: 11px; cursor: pointer;
          display: inline-flex; align-items: center; gap: 4px; transition: all 0.2s;
        }
        .pill-btn:hover { background: var(--z-surface-hover); }
        .pill-btn.active { background: rgba(56,189,248,0.18); border-color: rgba(56,189,248,0.45); color: #7dd3fc; }
        .spin { animation: spin 0.9s linear infinite; }

        .energy-bar { background: var(--z-surface); border: 1px solid var(--z-border); border-radius: 16px; padding: 12px 14px; margin-bottom: 12px; }
        .energy-top { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 8px; }
        .soc-main { display: flex; align-items: baseline; gap: 8px; }
        .soc-num { font-size: 30px; font-weight: 800; line-height: 1; }
        .soc-unit { font-size: 13px; color: var(--z-muted); font-weight: 600; }
        .range-box { text-align: right; }
        .range-val { font-size: 20px; font-weight: 700; }
        .range-lbl { font-size: 11px; color: var(--z-muted); }
        .soc-track { height: 8px; border-radius: 999px; background: rgba(255,255,255,0.08); position: relative; overflow: hidden; }
        .soc-fill { height: 100%; border-radius: 999px; transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1); position: relative; }
        .soc-fill.charging::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.65), transparent); animation: shimmer 1.4s infinite; }
        .soc-limit-mark { position: absolute; top: -2px; bottom: -2px; width: 2px; background: #fff; opacity: 0.7; }
        .energy-meta { display: flex; justify-content: space-between; margin-top: 8px; font-size: 11px; color: var(--z-muted); flex-wrap: wrap; gap: 6px; }
        .charge-banner { margin-top: 8px; padding: 7px 10px; border-radius: 10px; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.32); display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; color: #6ee7b7; }

        .stage {
          position: relative; height: 310px; border-radius: 18px;
          background: radial-gradient(ellipse at 50% 50%, rgba(56, 189, 248, 0.09) 0%, rgba(10, 14, 23, 0.6) 72%);
          border: 1px solid var(--z-border); margin-bottom: 12px; overflow: hidden;
          display: flex; align-items: center; justify-content: center;
        }
        .stage-grid {
          position: absolute; inset: 0; opacity: 0.16; pointer-events: none;
          background-image: linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px);
          background-size: 24px 24px; mask-image: radial-gradient(circle at center, black 40%, transparent 85%);
        }
        .stage::before, .stage::after { content:""; position:absolute; pointer-events:none; z-index:1; }
        .stage::before { left:50%; top:70%; width:82%; height:18%; transform:translate(-50%,-50%); background:radial-gradient(ellipse, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.16) 42%, transparent 72%); filter:blur(8px); }
        .stage::after { inset:12% 6% 22%; background:radial-gradient(ellipse at 50% 58%, rgba(239,243,248,0.17) 0%, rgba(205,214,226,0.08) 38%, transparent 75%); }
        #stage3d { position: absolute; inset: 0; z-index: 2; }

        .hud-badge {
          position: absolute; z-index: 4; background: rgba(15, 23, 42, 0.78); backdrop-filter: blur(8px);
          border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 4px 8px;
          font-size: 10.5px; line-height: 1.3; pointer-events: none;
        }
        .hud-tyre { min-width: 68px; }
        .hud-tyre.warn { border-color: rgba(239, 68, 68, 0.8); background: rgba(127, 29, 29, 0.75); animation: pulseRed 1.4s infinite; }
        .hud-tyre .p { font-weight: 700; color: #f8fafc; font-size: 11px; }
        .hud-tyre .t { color: var(--z-muted); font-size: 10px; }
        .tyre-fl { top: 58px; left: 10px; }
        .tyre-fr { top: 58px; right: 10px; text-align: right; }
        .tyre-rl { bottom: 54px; left: 10px; }
        .tyre-rr { bottom: 54px; right: 10px; text-align: right; }
        .hud-temp-in { top: 10px; left: 10px; display: flex; align-items: center; gap: 5px; }
        .hud-temp-out { top: 10px; right: 10px; display: flex; align-items: center; gap: 5px; }
        .hud-status { bottom: 10px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; white-space: nowrap; }
        .tag { font-weight: 600; }
        .tag.ok { color: #34d399; }
        .tag.warn { color: #fbbf24; }

        .demo-doors { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin: -4px 0 10px 0; }
        .demo-doors .pill-btn { font-size: 10.5px; padding: 4px 8px; }
        .tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: rgba(0,0,0,0.25); padding: 4px; border-radius: 12px; margin-bottom: 12px; }
        .tab-btn { border: none; background: transparent; color: var(--z-muted); padding: 7px 6px; border-radius: 9px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
        .tab-btn.active { background: rgba(255,255,255,0.1); color: #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.25); }
        .ctrl-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
        .ctrl-btn { background: var(--z-surface); border: 1px solid var(--z-border); border-radius: 14px; padding: 10px 6px; color: var(--z-text); display: flex; flex-direction: column; align-items: center; gap: 5px; cursor: pointer; transition: all 0.2s; font-size: 11px; }
        .ctrl-btn:hover { background: var(--z-surface-hover); transform: translateY(-1px); }
        .ctrl-btn.on { background: rgba(56, 189, 248, 0.16); border-color: rgba(56, 189, 248, 0.5); color: #e0f2fe; }
        .ctrl-btn.on-green { background: rgba(16, 185, 129, 0.18); border-color: rgba(16, 185, 129, 0.5); color: #d1fae5; }
        .ctrl-btn.on-amber { background: rgba(245, 158, 11, 0.18); border-color: rgba(245, 158, 11, 0.5); color: #fef3c7; }
        .ctrl-ico { font-size: 18px; line-height: 1; }
        .ctrl-state { font-size: 10px; color: var(--z-muted); }
        .climate-row { display: flex; align-items: center; justify-content: space-between; background: var(--z-surface); border: 1px solid var(--z-border); border-radius: 14px; padding: 10px 14px; margin-bottom: 10px; }
        .temp-ctrl { display: flex; align-items: center; gap: 12px; }
        .round-btn { width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--z-border); background: rgba(255,255,255,0.08); color: #fff; font-size: 16px; cursor: pointer; display: grid; place-items: center; }
        .temp-readout { font-size: 22px; font-weight: 800; min-width: 62px; text-align: center; }
        .seat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-top: 8px; }
        .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 10px; }
        .info-box { background: var(--z-surface); border: 1px solid var(--z-border); border-radius: 12px; padding: 9px 12px; }
        .info-box .k { font-size: 11px; color: var(--z-muted); }
        .info-box .v { font-size: 15px; font-weight: 700; margin-top: 2px; }
        .slider-box { background: var(--z-surface); border: 1px solid var(--z-border); border-radius: 12px; padding: 10px 12px; }
        .slider-box input[type="range"] { width: 100%; accent-color: var(--z-green); margin-top: 6px; cursor: pointer; }
        .toast { position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%); background: rgba(15, 23, 42, 0.94); border: 1px solid rgba(56, 189, 248, 0.5); color: #e0f2fe; padding: 7px 14px; border-radius: 999px; font-size: 12px; z-index: 20; box-shadow: 0 8px 24px rgba(0,0,0,0.5); white-space: nowrap; }

        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
        @keyframes pulseRed { 0%, 100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.6); } 50% { box-shadow: 0 0 0 6px rgba(239,68,68,0); } }
      </style>
      <ha-card id="cardRoot">
        <div id="headerSlot"></div>
        <div class="card-body">
          <div class="col-visual">
            <div class="stage">
              <div class="stage-grid"></div>
              <div id="stage3d"></div>
              <div id="hudSlot"></div>
            </div>
          </div>
          <div class="col-panel">
            <div id="energySlot"></div>
            <div id="bottomSlot"></div>
          </div>
        </div>
        <div id="toastSlot"></div>
      </ha-card>
    `;

    this.shadowRoot.getElementById("cardRoot").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      e.stopPropagation();
      const act = btn.getAttribute("data-action");
      const rawPayload = btn.getAttribute("data-payload");
      const payload = rawPayload === "-0.5" || rawPayload === "0.5" ? parseFloat(rawPayload) : rawPayload;
      this._handleAction(act, payload);
    });

    this.shadowRoot.getElementById("cardRoot").addEventListener("change", (e) => {
      if (e.target && e.target.id === "chargeLimitSlider") {
        this._handleAction("charge_limit", e.target.value);
      }
    });
  }

  _render(force = false) {
    this._buildShellOnce();
    const d = this._collectData();
    const renderKey = JSON.stringify({
      d, tab: this._activeTab, view: this._viewMode, color: this._carColor,
      rf: this._refreshing, toast: this._toastMsg,
      title: this._config.title, unit: this._config.pressure_unit, m3d: this._config.model_3d,
    });
    if (!force && renderKey === this._lastRenderKey) return;
    this._lastRenderKey = renderKey;

    const soc = Math.max(0, Math.min(100, Math.round(d.battery_level || 0)));
    const socColor = d.charging ? "#10b981" : soc <= 20 ? "#ef4444" : soc <= 40 ? "#f59e0b" : "#38bdf8";
    const anyOpen = d.door_fl || d.door_fr || d.door_rl || d.door_rr || d.trunk || d.hood;

    const seatFLHeat = this._seatLevel(d.seat_heat_fl);
    const seatFRHeat = this._seatLevel(d.seat_heat_fr);
    const seatRLHeat = this._seatLevel(d.seat_heat_rl);
    const seatRRHeat = this._seatLevel(d.seat_heat_rr);
    const seatFLVent = this._seatLevel(d.seat_vent_fl);
    const seatFRVent = this._seatLevel(d.seat_vent_fr);

    // 1. Header Slot & Energy Slot
    this.shadowRoot.getElementById("headerSlot").innerHTML = `
      <div class="header">
        <div class="brand">
          <div class="brand-mark">7X</div>
          <div class="title-wrap">
            <h2>${this._config.title || "ZEEKR 7X"}</h2>
            <div class="sub">
              <span class="dot"></span>
              <span>${d.isDemo ? "模拟演示" : `更新: ${d.report_time}`}</span>
              <span>·</span>
              <span>${d.locked ? "已锁车" : "已解锁"}</span>
            </div>
          </div>
        </div>
        <div class="header-actions">
          <button class="pill-btn" data-action="cycle_color" title="点击一键切换车身颜色">
            <span style="width:10px;height:10px;border-radius:50%;background:${(CAR_PAINTS[this._carColor] || CAR_PAINTS.glacier_silver).swatch};border:1px solid rgba(255,255,255,0.45);display:inline-block;"></span>
            <span>${(CAR_PAINTS[this._carColor] || CAR_PAINTS.glacier_silver).name}</span>
          </button>
          <button class="pill-btn active" data-action="toggle_view" title="一键切换正顶俯视图 / 45°立体3D视角">
            ${this._viewMode === "top" ? "顶视" : "3D视角"}
          </button>
          <button class="pill-btn zoom-btn" data-action="zoom_out" title="缩小车辆">−</button>
          <button class="pill-btn zoom-btn" data-action="zoom_in" title="放大车辆">＋</button>
          <button class="pill-btn ${d.isDemo ? "active" : ""}" data-action="toggle_demo">${d.isDemo ? "演示中" : "模拟"}</button>
          <button class="pill-btn" data-action="refresh"><span class="${this._refreshing ? "spin" : ""}" style="display:inline-block">↻</span></button>
        </div>
      </div>
    `;
    this.shadowRoot.getElementById("energySlot").innerHTML = `
      <div class="energy-bar">
        <div class="energy-top">
          <div class="soc-main">
            <span class="soc-num" style="color:${socColor};text-shadow:0 0 20px ${socColor}44">${soc}</span>
            <span class="soc-unit">% ${d.charging ? "⚡充电中" : d.plugged_in ? "🔌已插枪" : ""}</span>
          </div>
          <div class="range-box">
            <div class="range-val">${Math.round(d.range || 0)} <span style="font-size:12px;color:var(--z-muted)">km</span></div>
            <div class="range-lbl">预估剩余续航</div>
          </div>
        </div>
        <div class="soc-track">
          <div class="soc-fill ${d.charging ? "charging" : ""}" style="width:${soc}%;background:linear-gradient(90deg, ${socColor}aa, ${socColor})"></div>
          <div class="soc-limit-mark" style="left:${Math.min(100, Math.max(0, d.charge_limit || 90))}%"></div>
        </div>
        <div class="energy-meta">
          <span>总里程 ${Math.round(d.odometer || 0).toLocaleString()} km</span>
          <span>平均能耗 ${d.power_consumption !== null ? d.power_consumption + " kWh/100km" : "--"}</span>
          <span>12V ${d.aux_voltage !== null ? d.aux_voltage + "V" : "--"}</span>
        </div>
        ${d.charging ? `
          <div class="charge-banner">
            <span>⚡ ${d.charge_power} kW · ${d.charge_voltage}V / ${d.charge_current}A</span>
            <span>剩余约 ${d.remaining_charge_min} 分钟 (上限 ${d.charge_limit}%)</span>
          </div>
        ` : ""}
      </div>
    `;

    // 2. Persistent 100% Offline 3D Stage
    this._sync3d(d);

    // 3. HUD Slot
    this.shadowRoot.getElementById("hudSlot").innerHTML = `
      <div class="hud-badge hud-temp-in">🌡️ 车内 <b>${d.inside_temp !== null ? d.inside_temp + "°C" : "--"}</b></div>
      <div class="hud-badge hud-temp-out">🌤️ 车外 <b>${d.outside_temp !== null ? d.outside_temp + "°C" : "--"}</b></div>
      <div class="hud-badge hud-tyre tyre-fl ${d.tyre_w_fl ? "warn" : ""}"><div class="p">${this._fmtPressure(d.tyre_p_fl)}</div><div class="t">左前 · ${d.tyre_t_fl !== null ? d.tyre_t_fl + "°C" : "--"}</div></div>
      <div class="hud-badge hud-tyre tyre-fr ${d.tyre_w_fr ? "warn" : ""}"><div class="p">${this._fmtPressure(d.tyre_p_fr)}</div><div class="t">右前 · ${d.tyre_t_fr !== null ? d.tyre_t_fr + "°C" : "--"}</div></div>
      <div class="hud-badge hud-tyre tyre-rl ${d.tyre_w_rl ? "warn" : ""}"><div class="p">${this._fmtPressure(d.tyre_p_rl)}</div><div class="t">左后 · ${d.tyre_t_rl !== null ? d.tyre_t_rl + "°C" : "--"}</div></div>
      <div class="hud-badge hud-tyre tyre-rr ${d.tyre_w_rr ? "warn" : ""}"><div class="p">${this._fmtPressure(d.tyre_p_rr)}</div><div class="t">右后 · ${d.tyre_t_rr !== null ? d.tyre_t_rr + "°C" : "--"}</div></div>
      <div class="hud-badge hud-status">
        <span class="tag ${anyOpen ? "warn" : "ok"}">${anyOpen ? "⚠️ 门/盖未关" : "✓ 门窗安全"}</span>
        <span>·</span>
        <span class="tag ${d.sentry ? "ok" : ""}">${d.sentry ? "🛡️ 哨兵布防" : "哨兵关闭"}</span>
        ${d.climate_on ? `<span>·</span><span class="tag" style="color:${d.climate_mode === "heat" ? "#fb923c" : "#38bdf8"}">❄️ 空调 ${d.target_temp}°C</span>` : ""}
      </div>
    `;

    // 4. Bottom Slot
    this.shadowRoot.getElementById("bottomSlot").innerHTML = `
      ${d.isDemo ? `
        <div class="demo-doors">
          <button class="pill-btn ${d.door_fl ? "active" : ""}" data-action="toggle_door" data-payload="door_fl">左前门</button>
          <button class="pill-btn ${d.door_fr ? "active" : ""}" data-action="toggle_door" data-payload="door_fr">右前门</button>
          <button class="pill-btn ${d.door_rl ? "active" : ""}" data-action="toggle_door" data-payload="door_rl">左后门</button>
          <button class="pill-btn ${d.door_rr ? "active" : ""}" data-action="toggle_door" data-payload="door_rr">右后门</button>
          <button class="pill-btn ${d.hood ? "active" : ""}" data-action="toggle_door" data-payload="hood">前备箱</button>
          <button class="pill-btn ${d.trunk ? "active" : ""}" data-action="toggle_door" data-payload="trunk">后备箱</button>
          <button class="pill-btn ${d.charge_lid_open ? "active" : ""}" data-action="charge_lid">充电口盖</button>
          <button class="pill-btn ${d.win_pos_fl > 0 ? "active" : ""}" data-action="cycle_demo_win">车窗 ${d.win_pos_fl || 0}%</button>
        </div>
      ` : ""}
      <div class="tabs">
        <button class="tab-btn ${this._activeTab === "controls" ? "active" : ""}" data-action="tab" data-payload="controls">快捷控车</button>
        <button class="tab-btn ${this._activeTab === "climate" ? "active" : ""}" data-action="tab" data-payload="climate">空调座舱</button>
        <button class="tab-btn ${this._activeTab === "charge" ? "active" : ""}" data-action="tab" data-payload="charge">充电维保</button>
      </div>
      ${this._activeTab === "controls" ? `
        <div class="ctrl-grid">
          <button class="ctrl-btn ${!d.locked ? "on-amber" : ""}" data-action="lock"><span class="ctrl-ico">${d.locked ? "🔒" : "🔓"}</span><span>车门锁</span><span class="ctrl-state">${d.locked ? "已锁" : "已开"}</span></button>
          <button class="ctrl-btn ${d.trunk ? "on-amber" : ""}" data-action="trunk" title="远程解锁后备箱"><span class="ctrl-ico">🚙</span><span>后备箱</span><span class="ctrl-state">${d.trunk ? "已打开" : "点击解锁"}</span></button>
          <button class="ctrl-btn ${d.sentry ? "on-green" : ""}" data-action="sentry"><span class="ctrl-ico">🛡️</span><span>哨兵模式</span><span class="ctrl-state">${d.sentry ? "开启" : "关闭"}</span></button>
          <button class="ctrl-btn" data-action="flash"><span class="ctrl-ico">💡</span><span>闪灯寻车</span><span class="ctrl-state">触发</span></button>
          <button class="ctrl-btn" data-action="honk"><span class="ctrl-ico">📢</span><span>鸣笛闪灯</span><span class="ctrl-state">触发</span></button>
          <button class="ctrl-btn ${d.windows_open ? "on" : ""}" data-action="windows"><span class="ctrl-ico">🪟</span><span>所有车窗</span><span class="ctrl-state">${d.windows_open ? "已开" : "关闭"}</span></button>
          <button class="ctrl-btn ${d.sunshade_open ? "on" : ""}" data-action="sunshade"><span class="ctrl-ico">☀️</span><span>遮阳帘</span><span class="ctrl-state">${d.sunshade_open ? "已开" : "关闭"}</span></button>
          <button class="ctrl-btn ${d.charge_lid_open ? "on-amber" : ""}" data-action="charge_lid"><span class="ctrl-ico">🔌</span><span>充电口盖</span><span class="ctrl-state">${d.charge_lid_open ? "打开" : "关闭"}</span></button>
          <button class="ctrl-btn ${d.charging ? "on-green" : ""}" data-action="charging"><span class="ctrl-ico">⚡</span><span>充电控制</span><span class="ctrl-state">${d.charging ? "充电中" : "未充"}</span></button>
        </div>
      ` : this._activeTab === "climate" ? `
        <div class="climate-row">
          <div><div style="font-size:13px;font-weight:700;">座舱空调</div><div style="font-size:11px;color:var(--z-muted)">时长 ${d.ac_duration} 分钟 · ${d.climate_on ? "运行中" : "已关闭"}</div></div>
          <div class="temp-ctrl">
            <button class="round-btn" data-action="temp_delta" data-payload="-0.5">−</button>
            <div class="temp-readout" style="color:${d.climate_on ? (d.climate_mode === "heat" ? "#fb923c" : "#38bdf8") : "#94a3b8"}">${d.target_temp}°C</div>
            <button class="round-btn" data-action="temp_delta" data-payload="0.5">+</button>
            <button class="pill-btn ${d.climate_on ? "active" : ""}" data-action="climate_toggle" style="padding:7px 12px;">${d.climate_on ? "关闭" : "开启"}</button>
          </div>
        </div>
        <div class="ctrl-grid">
          <button class="ctrl-btn" data-action="quick_cool"><span class="ctrl-ico">❄️</span><span>极速降温</span></button>
          <button class="ctrl-btn" data-action="quick_heat"><span class="ctrl-ico">🔥</span><span>极速升温</span></button>
          <button class="ctrl-btn ${d.defrost ? "on-amber" : ""}" data-action="defrost"><span class="ctrl-ico">♨️</span><span>前挡除霜</span></button>
          <button class="ctrl-btn ${d.steering_heat ? "on-amber" : ""}" data-action="steering_heat"><span class="ctrl-ico">🎡</span><span>方向盘加热</span></button>
        </div>
        <div class="seat-grid">
          <button class="ctrl-btn ${seatFLHeat ? "on-amber" : ""}" data-action="cycle_seat" data-payload="seat_heat_fl"><span>主驾加热</span><span class="ctrl-state">${d.seat_heat_fl}</span></button>
          <button class="ctrl-btn ${seatFRHeat ? "on-amber" : ""}" data-action="cycle_seat" data-payload="seat_heat_fr"><span>副驾加热</span><span class="ctrl-state">${d.seat_heat_fr}</span></button>
          <button class="ctrl-btn ${seatFLVent ? "on" : ""}" data-action="cycle_seat" data-payload="seat_vent_fl"><span>主驾通风</span><span class="ctrl-state">${d.seat_vent_fl}</span></button>
          <button class="ctrl-btn ${seatRLHeat ? "on-amber" : ""}" data-action="cycle_seat" data-payload="seat_heat_rl"><span>左后加热</span><span class="ctrl-state">${d.seat_heat_rl}</span></button>
          <button class="ctrl-btn ${seatRRHeat ? "on-amber" : ""}" data-action="cycle_seat" data-payload="seat_heat_rr"><span>右后加热</span><span class="ctrl-state">${d.seat_heat_rr}</span></button>
          <button class="ctrl-btn ${seatFRVent ? "on" : ""}" data-action="cycle_seat" data-payload="seat_vent_fr"><span>副驾通风</span><span class="ctrl-state">${d.seat_vent_fr}</span></button>
        </div>
      ` : `
        <div class="info-grid">
          <div class="info-box"><div class="k">实时充电功率</div><div class="v">${d.charging ? `${d.charge_power} kW` : "未充电"}</div></div>
          <div class="info-box"><div class="k">电压 / 电流</div><div class="v">${d.charging ? `${d.charge_voltage}V / ${d.charge_current}A` : "--"}</div></div>
          <div class="info-box"><div class="k">12V 小电瓶</div><div class="v">${d.aux_voltage !== null ? `${d.aux_voltage}V (${d.aux_level ?? "--"}%)` : "--"}</div></div>
          <div class="info-box"><div class="k">保养剩余</div><div class="v">${d.service_distance !== null ? `${d.service_distance} km / ${d.service_days ?? "--"}天` : "--"}</div></div>
        </div>
        <div class="slider-box">
          <div style="display:flex;justify-content:space-between;font-size:12px;"><span>充电上限设定</span><b>${d.charge_limit}%</b></div>
          <input type="range" min="50" max="100" step="5" value="${d.charge_limit}" id="chargeLimitSlider"/>
        </div>
      `}
    `;

    // 5. Toast Slot
    this.shadowRoot.getElementById("toastSlot").innerHTML = this._toastMsg ? `<div class="toast">${this._toastMsg}</div>` : "";
  }
}

class Zeekr7xCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...Zeekr7xCard.getStubConfig(), ...config };
    this._render();
  }

  _update(key, value) {
    this._config = { ...this._config, [key]: value };
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: this._config }, bubbles: true, composed: true,
    }));
  }

  _render() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>
        .form { display: grid; gap: 12px; padding: 8px 0; font-family: sans-serif; }
        label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; }
        input, select { padding: 8px; border-radius: 8px; border: 1px solid #475569; background: transparent; color: inherit; }
        .row { flex-direction: row; align-items: center; gap: 8px; }
      </style>
      <div class="form">
        <label>卡片标题<input id="title" value="${c.title || "ZEEKR 7X"}" /></label>
        <label>3D 车模路径 (.glb)<input id="model_3d" value="${c.model_3d || ""}" /></label>
        <label>默认展示视角
          <select id="default_view">
            <option value="top" ${c.default_view !== "iso" ? "selected" : ""}>正顶俯视图 (对齐四轮胎压)</option>
            <option value="iso" ${c.default_view === "iso" ? "selected" : ""}>45° 立体 3D 视角</option>
          </select>
        </label>
        <label>默认车身颜色
          <select id="car_color">
            ${PAINT_KEYS.map((k) => `<option value="${k}" ${(c.car_color || "glacier_silver") === k ? "selected" : ""}>${CAR_PAINTS[k].name}</option>`).join("")}
          </select>
        </label>
        <label>胎压单位
          <select id="pressure_unit">
            <option value="bar" ${c.pressure_unit === "bar" ? "selected" : ""}>bar (如 2.50 bar)</option>
            <option value="kpa" ${c.pressure_unit === "kpa" ? "selected" : ""}>kPa (如 250 kPa)</option>
          </select>
        </label>
        <label>实体前缀 (留空自动发现 zeekr_ev)<input id="entity_prefix" value="${c.entity_prefix || ""}" /></label>
        <label class="row"><input type="checkbox" id="demo_mode" ${c.demo_mode ? "checked" : ""} />默认开启模拟演示模式</label>
        <label class="row"><input type="checkbox" id="light_effects" ${c.light_effects ? "checked" : ""} />开启动态车灯灯幕效果（默认关闭）</label>
      </div>
    `;
    ["title", "model_3d", "default_view", "car_color", "pressure_unit", "entity_prefix"].forEach((id) => {
      this.shadowRoot.getElementById(id).addEventListener("change", (e) => this._update(id, e.target.value));
    });
    this.shadowRoot.getElementById("demo_mode").addEventListener("change", (e) => this._update("demo_mode", e.target.checked));
    this.shadowRoot.getElementById("light_effects").addEventListener("change", (e) => this._update("light_effects", e.target.checked));
  }
}

if (!customElements.get("zeekr-7x-card")) customElements.define("zeekr-7x-card", Zeekr7xCard);
if (!customElements.get("zeekr-7x-card-editor")) customElements.define("zeekr-7x-card-editor", Zeekr7xCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "zeekr-7x-card",
  name: "ZEEKR 7X 动态车控卡片",
  description: "专为 zeekr_ev 集成打造的极氪 7X 纯内网离线 3D 交互车控插件",
  preview: true,
});

console.info(`%c ZEEKR-7X-CARD %c v${CARD_VERSION} (Offline WebGL) `, "color:#fff;background:#0284c7;font-weight:700", "color:#0284c7;background:#e0f2fe");











