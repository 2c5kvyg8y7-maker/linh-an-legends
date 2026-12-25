import * as THREE from 'three';

/** Generates an ornate Dong Son Bronze Drum (Trong Dong) sunburst texture. */
export function createBronzeDrumTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Antique bronze gradient base
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.5);
  grad.addColorStop(0, '#f3d06d');
  grad.addColorStop(0.32, '#c89b3b');
  grad.addColorStop(0.65, '#8c6922');
  grad.addColorStop(1, '#584116');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric engraved bands
  ctx.strokeStyle = '#3b290c';
  [54, 92, 128, 168, 206, 232].forEach((r, i) => {
    ctx.lineWidth = i % 2 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Central 14-point Dong Son star
  ctx.fillStyle = '#fae08f';
  ctx.strokeStyle = '#47310d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const rays = 14;
  for (let i = 0; i < rays * 2; i++) {
    const ang = (i / (rays * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? 74 : 26;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lac bird silhouette ring
  ctx.fillStyle = '#ffe184';
  const birds = 12;
  for (let i = 0; i < birds; i++) {
    const ang = (i / birds) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(ang) * 148, cy + Math.sin(ang) * 148);
    ctx.rotate(ang + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(0, -10);
    ctx.lineTo(18, 2);
    ctx.lineTo(4, 6);
    ctx.lineTo(-4, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Geometric sawtooth outer band
  ctx.fillStyle = '#d9b153';
  const teeth = 36;
  for (let i = 0; i < teeth; i++) {
    const a1 = (i / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    const a3 = ((i + 1) / teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a1) * 174, cy + Math.sin(a1) * 174);
    ctx.lineTo(cx + Math.cos(a2) * 198, cy + Math.sin(a2) * 198);
    ctx.lineTo(cx + Math.cos(a3) * 174, cy + Math.sin(a3) * 174);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural fallback for ribbed terracotta tiles. */
export function createTerracottaFallbackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b85d3b';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = 'rgba(65, 22, 12, 0.35)';
    ctx.fillRect(0, y + 26, 256, 6);
    for (let x = 0; x < 256; x += 24) {
      const shade = ((x + y) % 48 === 0) ? 'rgba(255,190,150,0.12)' : 'rgba(40,12,8,0.12)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 22, 28);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural fallback for mossy stone wall. */
export function createStoneFallbackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#70685c';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      ctx.fillStyle = (row + col) % 3 === 0 ? '#7d7366' : '#645c51';
      ctx.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
    }
  }
  ctx.fillStyle = 'rgba(45, 106, 79, 0.28)';
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.arc((i * 47) % 256, (i * 83) % 256, 10 + (i % 8), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates animated shimmering waterfall canvas texture. */
export function createWaterfallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(130, 210, 224, 0.15)');
  grad.addColorStop(0.5, 'rgba(218, 244, 248, 0.85)');
  grad.addColorStop(1, 'rgba(130, 210, 224, 0.15)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < 28; i++) {
    const x = (i * 37) % 116 + 4;
    const y = (i * 59) % 256;
    ctx.fillRect(x, y, 4 + (i % 4), 26 + (i % 22));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Warm golden-hour sky dome shader material (Vietnamese misty mountain sunset). */
export function createSkyDome(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x285566) },
      midColor: { value: new THREE.Color(0xc98a5b) },
      horizonColor: { value: new THREE.Color(0xf5d494) },
      sunDir: { value: new THREE.Vector3(0.32, 0.34, -0.88).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, -0.2, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.32, max(h, 0.0)));
        col = mix(col, topColor, smoothstep(0.28, 0.92, max(h, 0.0)));
        float sunDot = max(dot(normalize(vWorldDir), sunDir), 0.0);
        col += vec3(1.0, 0.88, 0.55) * pow(sunDot, 22.0) * 0.45;
        col += vec3(1.0, 0.96, 0.8) * pow(sunDot, 240.0) * 1.1;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(280, 24, 16), mat);
}
