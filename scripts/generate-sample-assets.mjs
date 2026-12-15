import fs from 'node:fs';
import path from 'node:path';

const OUT_MODELS = path.resolve('public/models');
const OUT_THUMBS = path.resolve('public/thumbnails');
fs.mkdirSync(OUT_MODELS, { recursive: true });
fs.mkdirSync(OUT_THUMBS, { recursive: true });

// --- Minimal Spec-Compliant glTF 2.0 Binary (.glb) Builder ---

class MeshBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.indices = [];
  }

  addTriangle(p0, p1, p2) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    const base = this.positions.length / 3;
    this.positions.push(...p0, ...p1, ...p2);
    this.normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.indices.push(base, base + 1, base + 2);
  }

  addQuad(p0, p1, p2, p3) {
    this.addTriangle(p0, p1, p2);
    this.addTriangle(p0, p2, p3);
  }

  // Axis-aligned or tapered frustum box from y0 to y1
  addTaperedBox(cx, y0, cz, w0, d0, y1, w1, d1, rotY = 0) {
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    const xf = (x, y, z) => [cx + x * cos - z * sin, y, cz + x * sin + z * cos];
    const hw0 = w0 / 2, hd0 = d0 / 2;
    const hw1 = w1 / 2, hd1 = d1 / 2;

    const b0 = xf(-hw0, y0, -hd0);
    const b1 = xf( hw0, y0, -hd0);
    const b2 = xf( hw0, y0,  hd0);
    const b3 = xf(-hw0, y0,  hd0);

    const t0 = xf(-hw1, y1, -hd1);
    const t1 = xf( hw1, y1, -hd1);
    const t2 = xf( hw1, y1,  hd1);
    const t3 = xf(-hw1, y1,  hd1);

    // Bottom (CCW looking from below)
    this.addQuad(b0, b1, b2, b3);
    // Top (CCW looking from above)
    this.addQuad(t3, t2, t1, t0);
    // Front (+Z)
    this.addQuad(b3, b2, t2, t3);
    // Back (-Z)
    this.addQuad(b1, b0, t0, t1);
    // Right (+X)
    this.addQuad(b2, b1, t1, t2);
    // Left (-X)
    this.addQuad(b0, b3, t3, t0);
  }

  // Smooth/faceted prism or cylinder between y0 and y1 with optional twist
  addPrism(cx, y0, cz, rx0, rz0, y1, rx1, rz1, segments = 24, twist = 0, rotY = 0) {
    const ring0 = [];
    const ring1 = [];
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2 + rotY;
      const a1 = a0 + twist;
      ring0.push([cx + Math.cos(a0) * rx0, y0, cz + Math.sin(a0) * rz0]);
      ring1.push([cx + Math.cos(a1) * rx1, y1, cz + Math.sin(a1) * rz1]);
    }
    const bottomCenter = [cx, y0, cz];
    const topCenter = [cx, y1, cz];
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      // Side quad (outward CCW)
      this.addQuad(ring0[i], ring1[i], ring1[next], ring0[next]);
      // Bottom cap
      this.addTriangle(bottomCenter, ring0[i], ring0[next]);
      // Top cap
      this.addTriangle(topCenter, ring1[next], ring1[i]);
    }
  }

  // Torus / Ring in XY plane centered at (cx, cy, cz)
  addRing(cx, cy, cz, majorR, minorR, majorSeg = 32, minorSeg = 12, scaleX = 1, scaleY = 1, scaleZ = 1) {
    const grid = [];
    for (let i = 0; i <= majorSeg; i++) {
      const u = (i / majorSeg) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      const row = [];
      for (let j = 0; j <= minorSeg; j++) {
        const v = (j / minorSeg) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const r = majorR + minorR * cv;
        row.push([
          cx + r * cu * scaleX,
          cy + r * su * scaleY,
          cz + minorR * sv * scaleZ,
        ]);
      }
      grid.push(row);
    }
    for (let i = 0; i < majorSeg; i++) {
      for (let j = 0; j < minorSeg; j++) {
        this.addQuad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]);
      }
    }
  }

  // Faceted diamond / octahedron
  addOctahedron(cx, cy, cz, rx, ry, rz, rotY = 0) {
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    const p = (x, y, z) => [cx + x * cos - z * sin, cy + y, cz + x * sin + z * cos];
    const top = p(0, ry, 0);
    const bot = p(0, -ry, 0);
    const eq = [
      p(rx, 0, 0),
      p(0, 0, -rz),
      p(-rx, 0, 0),
      p(0, 0, rz),
    ];
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      this.addTriangle(eq[i], eq[next], top);
      this.addTriangle(eq[next], eq[i], bot);
    }
  }
}

function buildGlb(parts, filename) {
  // parts: [{ builder: MeshBuilder, material: { name, baseColorFactor, metallicFactor, roughnessFactor, alphaMode? }, nodeName }]
  const bufferChunks = [];
  const bufferViews = [];
  const accessors = [];
  const materials = [];
  const meshes = [];
  const nodes = [];

  let byteOffset = 0;

  const pushTypedArray = (typedArr, target) => {
    const buf = Buffer.from(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
    const pad = (4 - (buf.length % 4)) % 4;
    bufferChunks.push(buf);
    if (pad > 0) bufferChunks.push(Buffer.alloc(pad));

    const bvIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: buf.length,
      ...(target ? { target } : {}),
    });
    byteOffset += buf.length + pad;
    return bvIndex;
  };

  parts.forEach((part, idx) => {
    const pos = new Float32Array(part.builder.positions);
    const norm = new Float32Array(part.builder.normals);
    const indices = new Uint32Array(part.builder.indices);

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      if (pos[i] < minX) minX = pos[i];
      if (pos[i + 1] < minY) minY = pos[i + 1];
      if (pos[i + 2] < minZ) minZ = pos[i + 2];
      if (pos[i] > maxX) maxX = pos[i];
      if (pos[i + 1] > maxY) maxY = pos[i + 1];
      if (pos[i + 2] > maxZ) maxZ = pos[i + 2];
    }

    const posBv = pushTypedArray(pos, 34962); // ARRAY_BUFFER
    const normBv = pushTypedArray(norm, 34962);
    const idxBv = pushTypedArray(indices, 34963); // ELEMENT_ARRAY_BUFFER

    const posAcc = accessors.length;
    accessors.push({
      bufferView: posBv,
      componentType: 5126, // FLOAT
      count: pos.length / 3,
      type: 'VEC3',
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ],
    });

    const normAcc = accessors.length;
    accessors.push({
      bufferView: normBv,
      componentType: 5126,
      count: norm.length / 3,
      type: 'VEC3',
    });

    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxBv,
      componentType: 5125, // UNSIGNED_INT
      count: indices.length,
      type: 'SCALAR',
    });

    const matIndex = materials.length;
    materials.push({
      name: part.material.name,
      pbrMetallicRoughness: {
        baseColorFactor: part.material.baseColorFactor,
        metallicFactor: part.material.metallicFactor,
        roughnessFactor: part.material.roughnessFactor,
      },
      ...(part.material.alphaMode ? { alphaMode: part.material.alphaMode } : {}),
      doubleSided: Boolean(part.material.doubleSided),
    });

    meshes.push({
      name: part.nodeName || `Mesh_${idx}`,
      primitives: [
        {
          attributes: { POSITION: posAcc, NORMAL: normAcc },
          indices: idxAcc,
          material: matIndex,
        },
      ],
    });

    nodes.push({
      name: part.nodeName || `Node_${idx}`,
      mesh: idx,
    });
  });

  const gltf = {
    asset: { version: '2.0', generator: 'PRODUCT SPACE Asset Generator' },
    scene: 0,
    scenes: [{ name: 'ProductScene', nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: byteOffset }],
  };

  const jsonStr = JSON.stringify(gltf);
  const jsonBufRaw = Buffer.from(jsonStr, 'utf8');
  const jsonPad = (4 - (jsonBufRaw.length % 4)) % 4;
  const jsonBuf = Buffer.concat([jsonBufRaw, Buffer.alloc(jsonPad, 0x20)]); // space padding for JSON chunk

  const binBuf = Buffer.concat(bufferChunks);

  const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4); // version 2
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuf.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  const glb = Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);
  const outPath = path.join(OUT_MODELS, filename);
  fs.writeFileSync(outPath, glb);

  // Verify overall bounding box
  let gMin = [Infinity, Infinity, Infinity];
  let gMax = [-Infinity, -Infinity, -Infinity];
  for (const acc of accessors) {
    if (acc.min && acc.max) {
      for (let i = 0; i < 3; i++) {
        gMin[i] = Math.min(gMin[i], acc.min[i]);
        gMax[i] = Math.max(gMax[i], acc.max[i]);
      }
    }
  }
  const dims = [
    +(gMax[0] - gMin[0]).toFixed(4),
    +(gMax[1] - gMin[1]).toFixed(4),
    +(gMax[2] - gMin[2]).toFixed(4),
  ];
  console.log(`Generated ${filename} (${(glb.length / 1024).toFixed(1)} KB) -> W=${dims[0]}m H=${dims[1]}m D=${dims[2]}m`);
}

// =========================================================================
// 1. TROPHY_001: Excellence Award 2026 (W=0.12m, H=0.28m, D=0.08m)
// =========================================================================
{
  const darkBase = new MeshBuilder();
  // Stepped obsidian/dark anodized base: 0.12 x 0.036 x 0.08
  darkBase.addTaperedBox(0, 0.0, 0, 0.12, 0.08, 0.024, 0.114, 0.074);
  darkBase.addTaperedBox(0, 0.024, 0, 0.104, 0.066, 0.042, 0.096, 0.058);

  const brushedGold = new MeshBuilder();
  // Gold collar & plaque
  brushedGold.addTaperedBox(0, 0.042, 0, 0.086, 0.050, 0.054, 0.076, 0.044);
  brushedGold.addTaperedBox(0, 0.008, 0.0385, 0.076, 0.004, 0.020, 0.076, 0.004);
  // Sculpted twin asymmetric gold pillars
  brushedGold.addTaperedBox(-0.024, 0.054, 0, 0.022, 0.032, 0.195, 0.014, 0.022, 0.06);
  brushedGold.addTaperedBox( 0.024, 0.054, 0, 0.022, 0.032, 0.215, 0.014, 0.022, -0.06);
  // Precision sculptural crown ring reaching y = 0.280
  brushedGold.addRing(0, 0.232, 0, 0.040, 0.008, 36, 14, 1.0, 1.0, 0.85);

  const clearAcrylic = new MeshBuilder();
  // Central optical acrylic prism blade + inner faceted emblem
  clearAcrylic.addTaperedBox(0, 0.054, 0, 0.046, 0.024, 0.228, 0.030, 0.014);
  clearAcrylic.addOctahedron(0, 0.232, 0, 0.018, 0.024, 0.014);

  buildGlb([
    {
      nodeName: 'Plinth_Base',
      builder: darkBase,
      material: { name: 'AnodizedSlate', baseColorFactor: [0.11, 0.12, 0.14, 1], metallicFactor: 0.35, roughnessFactor: 0.45 },
    },
    {
      nodeName: 'Brushed_Gold_Sculpture',
      builder: brushedGold,
      material: { name: 'BrushedGold', baseColorFactor: [0.85, 0.68, 0.32, 1], metallicFactor: 0.92, roughnessFactor: 0.24 },
    },
    {
      nodeName: 'Optical_Acrylic_Core',
      builder: clearAcrylic,
      material: { name: 'OpticalAcrylic', baseColorFactor: [0.88, 0.94, 0.99, 0.58], metallicFactor: 0.08, roughnessFactor: 0.08, alphaMode: 'BLEND', doubleSided: true },
    },
  ], 'excellence-award-2026.glb');
}

// =========================================================================
// 2. TROPHY_002: Innovation Trophy (W=0.11m, H=0.24m, D=0.09m)
// =========================================================================
{
  const obsidian = new MeshBuilder();
  obsidian.addTaperedBox(0, 0.0, 0, 0.11, 0.09, 0.026, 0.102, 0.082);
  obsidian.addPrism(0, 0.026, 0, 0.042, 0.036, 0.046, 0.036, 0.032, 8);

  const chromeTower = new MeshBuilder();
  // 4 stacked twisted architectural chrome tiers up to 0.24m
  chromeTower.addPrism(0, 0.046, 0, 0.034, 0.030, 0.105, 0.028, 0.026, 6, 0.38, 0);
  chromeTower.addPrism(0, 0.105, 0, 0.028, 0.026, 0.165, 0.023, 0.022, 6, 0.38, 0.38);
  chromeTower.addPrism(0, 0.165, 0, 0.023, 0.022, 0.225, 0.015, 0.015, 6, 0.42, 0.76);
  chromeTower.addOctahedron(0, 0.228, 0, 0.014, 0.012, 0.014, 0.4);

  const crystalAccent = new MeshBuilder();
  crystalAccent.addRing(0, 0.155, 0, 0.044, 0.0045, 32, 10, 1.0, 0.9, 1.0);

  buildGlb([
    {
      nodeName: 'Obsidian_Pedestal',
      builder: obsidian,
      material: { name: 'MatteObsidian', baseColorFactor: [0.09, 0.095, 0.11, 1], metallicFactor: 0.2, roughnessFactor: 0.65 },
    },
    {
      nodeName: 'Chrome_Helix_Column',
      builder: chromeTower,
      material: { name: 'BrushedChrome', baseColorFactor: [0.82, 0.85, 0.89, 1], metallicFactor: 0.95, roughnessFactor: 0.16 },
    },
    {
      nodeName: 'Crystal_Orbital',
      builder: crystalAccent,
      material: { name: 'SapphireCrystal', baseColorFactor: [0.22, 0.48, 0.96, 0.72], metallicFactor: 0.15, roughnessFactor: 0.1, alphaMode: 'BLEND', doubleSided: true },
    },
  ], 'innovation-trophy.glb');
}

// =========================================================================
// 3. GIFT_001: Corporate Gift (W=0.10m, H=0.10m, D=0.10m)
// =========================================================================
{
  const walnut = new MeshBuilder();
  // Precision architectural desk monolith base & interlocking blocks (0.10 x 0.10 x 0.10)
  walnut.addTaperedBox(0, 0.0, 0, 0.10, 0.10, 0.026, 0.096, 0.096);
  walnut.addTaperedBox(-0.018, 0.026, -0.014, 0.056, 0.056, 0.088, 0.052, 0.052);

  const satinBrass = new MeshBuilder();
  satinBrass.addTaperedBox(0.016, 0.026, 0.014, 0.054, 0.054, 0.072, 0.054, 0.054);
  satinBrass.addTaperedBox(0, 0.072, 0, 0.036, 0.036, 0.10, 0.028, 0.028, Math.PI / 4);

  buildGlb([
    {
      nodeName: 'Walnut_Monolith',
      builder: walnut,
      material: { name: 'OiledWalnut', baseColorFactor: [0.34, 0.21, 0.13, 1], metallicFactor: 0.05, roughnessFactor: 0.62 },
    },
    {
      nodeName: 'Satin_Brass_Inlay',
      builder: satinBrass,
      material: { name: 'SatinBrass', baseColorFactor: [0.80, 0.64, 0.34, 1], metallicFactor: 0.88, roughnessFactor: 0.28 },
    },
  ], 'corporate-gift.glb');
}

// =========================================================================
// 4. ACRYLIC_001: Custom Acrylic Award (W=0.14m, H=0.22m, D=0.05m)
// =========================================================================
{
  const slateBar = new MeshBuilder();
  slateBar.addTaperedBox(0, 0.0, 0, 0.14, 0.05, 0.028, 0.136, 0.046);

  const acrylicSlab = new MeshBuilder();
  // Sleek upright tapered optical acrylic monolith with beveled top (height 0.22m)
  acrylicSlab.addTaperedBox(0, 0.028, 0, 0.122, 0.024, 0.195, 0.108, 0.018);
  acrylicSlab.addTaperedBox(0, 0.195, 0, 0.108, 0.018, 0.220, 0.084, 0.010);

  const silverEmblem = new MeshBuilder();
  silverEmblem.addOctahedron(0, 0.135, 0, 0.026, 0.032, 0.011);
  silverEmblem.addTaperedBox(0, 0.052, 0.011, 0.076, 0.002, 0.068, 0.076, 0.002);

  buildGlb([
    {
      nodeName: 'Slate_Base_Bar',
      builder: slateBar,
      material: { name: 'BrushedSlate', baseColorFactor: [0.18, 0.19, 0.22, 1], metallicFactor: 0.72, roughnessFactor: 0.34 },
    },
    {
      nodeName: 'Cast_Optical_Acrylic',
      builder: acrylicSlab,
      material: { name: 'CastAcrylic', baseColorFactor: [0.86, 0.93, 0.98, 0.48], metallicFactor: 0.05, roughnessFactor: 0.06, alphaMode: 'BLEND', doubleSided: true },
    },
    {
      nodeName: 'Etched_Silver_Emblem',
      builder: silverEmblem,
      material: { name: 'BrushedSilver', baseColorFactor: [0.86, 0.88, 0.90, 1], metallicFactor: 0.92, roughnessFactor: 0.22 },
    },
  ], 'custom-acrylic-award.glb');
}

// =========================================================================
// Studio SVG Thumbnails
// =========================================================================
function writeThumb(filename, svg) {
  fs.writeFileSync(path.join(OUT_THUMBS, filename), svg.trim());
}

writeThumb('excellence-award-2026.svg', `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <defs>
    <radialGradient id="bg1" cx="50%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#EFEFE9"/>
    </radialGradient>
    <linearGradient id="gold1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#E7C97E"/>
      <stop offset="50%" stop-color="#C99B3B"/>
      <stop offset="100%" stop-color="#9A7222"/>
    </linearGradient>
    <linearGradient id="glass1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#B9D7F5" stop-opacity="0.45"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg1)"/>
  <ellipse cx="320" cy="406" rx="115" ry="18" fill="#202124" fill-opacity="0.10"/>
  <path d="M236 376L404 376L396 404L244 404Z" fill="#202124"/>
  <path d="M254 352L386 352L394 376L246 376Z" fill="#32353B"/>
  <rect x="278" y="383" width="84" height="12" rx="1.5" fill="url(#gold1)"/>
  <path d="M266 336L374 336L382 352L258 352Z" fill="url(#gold1)"/>
  <path d="M288 158L308 158L302 336L276 336Z" fill="url(#gold1)"/>
  <path d="M332 140L352 140L364 336L338 336Z" fill="url(#gold1)"/>
  <path d="M300 144L340 144L344 336L296 336Z" fill="url(#glass1)" stroke="#9CC2E8" stroke-width="1.5"/>
  <circle cx="320" cy="118" r="46" stroke="url(#gold1)" stroke-width="14"/>
  <polygon points="320,94 338,118 320,142 302,118" fill="url(#glass1)" stroke="#3478F6" stroke-opacity="0.45" stroke-width="1.5"/>
</svg>
`);

writeThumb('innovation-trophy.svg', `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <defs>
    <radialGradient id="bg2" cx="50%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#ECECE6"/>
    </radialGradient>
    <linearGradient id="chrome2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F7F8FA"/>
      <stop offset="45%" stop-color="#C5CBD4"/>
      <stop offset="100%" stop-color="#7B828D"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg2)"/>
  <ellipse cx="320" cy="404" rx="110" ry="16" fill="#202124" fill-opacity="0.11"/>
  <path d="M242 368L398 368L390 400L250 400Z" fill="#1E2024"/>
  <path d="M268 342L372 342L382 368L258 368Z" fill="#2F333A"/>
  <path d="M282 262L358 262L364 342L276 342Z" fill="url(#chrome2)"/>
  <path d="M292 184L348 184L356 262L284 262Z" fill="url(#chrome2)" opacity="0.92"/>
  <path d="M304 106L336 106L346 184L294 184Z" fill="url(#chrome2)"/>
  <polygon points="320,76 336,96 320,114 304,96" fill="url(#chrome2)"/>
  <ellipse cx="320" cy="196" rx="68" ry="22" transform="rotate(-18 320 196)" stroke="#3478F6" stroke-width="6" stroke-opacity="0.72"/>
</svg>
`);

writeThumb('corporate-gift.svg', `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <defs>
    <radialGradient id="bg3" cx="50%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#EFEFE8"/>
    </radialGradient>
    <linearGradient id="brass3" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#E6C67A"/>
      <stop offset="100%" stop-color="#A88232"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg3)"/>
  <ellipse cx="320" cy="368" rx="124" ry="20" fill="#202124" fill-opacity="0.11"/>
  <polygon points="210,320 320,362 430,320 320,278" fill="#5B3922"/>
  <polygon points="210,320 320,362 320,334 210,292" fill="#462B19"/>
  <polygon points="430,320 320,362 320,334 430,292" fill="#6F472B"/>
  <polygon points="236,274 308,304 308,200 236,170" fill="#5A3821"/>
  <polygon points="308,304 366,278 366,176 308,200" fill="#70482C"/>
  <polygon points="236,170 308,200 366,176 294,146" fill="#825636"/>
  <polygon points="312,316 392,286 392,206 312,236" fill="url(#brass3)"/>
  <polygon points="266,236 312,254 312,236 266,218" fill="#B58E3B"/>
  <polygon points="282,148 320,164 358,148 320,132" fill="url(#brass3)"/>
  <polygon points="282,148 320,164 320,196 282,180" fill="#C49A42"/>
</svg>
`);

writeThumb('custom-acrylic-award.svg', `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <defs>
    <radialGradient id="bg4" cx="50%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#ECECE6"/>
    </radialGradient>
    <linearGradient id="acrylic4" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
      <stop offset="50%" stop-color="#DCECF9" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#B5D4F0" stop-opacity="0.5"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg4)"/>
  <ellipse cx="320" cy="402" rx="134" ry="15" fill="#202124" fill-opacity="0.10"/>
  <rect x="206" y="362" width="228" height="34" rx="3" fill="#2B2E34"/>
  <rect x="206" y="362" width="228" height="6" fill="#464B55"/>
  <path d="M226 362L254 114L320 88L386 114L414 362Z" fill="url(#acrylic4)" stroke="#8EBBE4" stroke-width="2"/>
  <path d="M254 114L320 88L320 362L226 362Z" fill="#FFFFFF" fill-opacity="0.22"/>
  <polygon points="320,164 352,204 320,244 288,204" fill="#D8DCE2" stroke="#9EA5B0" stroke-width="1.5"/>
  <rect x="266" y="294" width="108" height="10" rx="2" fill="#C4C9D2"/>
</svg>
`);
