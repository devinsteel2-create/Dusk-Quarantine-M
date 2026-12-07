import * as THREE from 'three';

export interface ProceduralTexturePack {
  fabricAlbedo: THREE.CanvasTexture;
  fabricRoughness: THREE.CanvasTexture;
  armorGrimeMap: THREE.CanvasTexture;
  armorRoughness: THREE.CanvasTexture;
  fleshAlbedo: THREE.CanvasTexture;
  fleshRoughness: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteRoughness: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  bloodDecalTex: THREE.CanvasTexture;
  acidDecalTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeat = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTexturePack(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Weathered tactical fabric weave & grime map (grayscale multiplier so material.color tints it cleanly)
  const [fabC, fabCtx] = makeCanvas(256);
  fabCtx.fillStyle = '#cfcac2';
  fabCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    fabCtx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.03)';
    fabCtx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    fabCtx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.02)';
    fabCtx.fillRect(x, 0, 2, 256);
  }
  // Dirt smudges & wear mottling
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 4 + Math.random() * 18;
    const alpha = 0.03 + Math.random() * 0.08;
    fabCtx.fillStyle = Math.random() < 0.72 ? `rgba(25, 22, 18, ${alpha})` : `rgba(220, 215, 205, ${alpha * 0.5})`;
    fabCtx.beginPath();
    fabCtx.arc(x, y, r, 0, Math.PI * 2);
    fabCtx.fill();
  }
  const fabricAlbedo = makeTex(fabC, true, aniso, 2);

  const [fabRC, fabRCtx] = makeCanvas(256);
  fabRCtx.fillStyle = '#dcdcdc'; // High roughness (~0.86) for matte weathered cloth
  fabRCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    const v = 195 + Math.floor(Math.random() * 55);
    fabRCtx.fillStyle = `rgb(${v},${v},${v})`;
    fabRCtx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 8, 2 + Math.random() * 6);
  }
  const fabricRoughness = makeTex(fabRC, false, aniso, 2);

  // 2. Scuffed armor / metal plate grime & roughness
  const [armC, armCtx] = makeCanvas(256);
  armCtx.fillStyle = '#d4d1cc';
  armCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 6 + Math.random() * 28;
    const ang = Math.random() * Math.PI;
    armCtx.strokeStyle = Math.random() < 0.45 ? 'rgba(235,230,220,0.16)' : 'rgba(20,18,16,0.18)';
    armCtx.lineWidth = 1 + Math.random() * 1.4;
    armCtx.beginPath();
    armCtx.moveTo(x, y);
    armCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    armCtx.stroke();
  }
  for (let i = 0; i < 200; i++) {
    armCtx.fillStyle = `rgba(38, 30, 22, ${0.04 + Math.random() * 0.09})`;
    armCtx.beginPath();
    armCtx.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 16, 0, Math.PI * 2);
    armCtx.fill();
  }
  const armorGrimeMap = makeTex(armC, true, aniso, 1);

  const [armRC, armRCtx] = makeCanvas(256);
  armRCtx.fillStyle = '#bdbdbd'; // Matte-satin scuffed armor (~0.74)
  armRCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    const v = 135 + Math.floor(Math.random() * 95);
    armRCtx.fillStyle = `rgb(${v},${v},${v})`;
    armRCtx.fillRect(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 18, 2 + Math.random() * 6);
  }
  const armorRoughness = makeTex(armRC, false, aniso, 1);

  // 3. Necrotic zombie flesh / grime map
  const [flC, flCtx] = makeCanvas(256);
  flCtx.fillStyle = '#a69d94';
  flCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 380; i++) {
    const dark = Math.random() < 0.65;
    flCtx.fillStyle = dark
      ? `rgba(42, 24, 22, ${0.08 + Math.random() * 0.16})`
      : `rgba(110, 118, 92, ${0.06 + Math.random() * 0.12})`;
    flCtx.beginPath();
    flCtx.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 14, 0, Math.PI * 2);
    flCtx.fill();
  }
  const fleshAlbedo = makeTex(flC, true, aniso, 1);

  const [flRC, flRCtx] = makeCanvas(256);
  flRCtx.fillStyle = '#b6b6b6';
  flRCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    const v = 110 + Math.floor(Math.random() * 120);
    flRCtx.fillStyle = `rgb(${v},${v},${v})`;
    flRCtx.beginPath();
    flRCtx.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 12, 0, Math.PI * 2);
    flRCtx.fill();
  }
  const fleshRoughness = makeTex(flRC, false, aniso, 1);

  // 4. Cracked asphalt / concrete quarantine sector floor
  const [conC, conCtx] = makeCanvas(512);
  conCtx.fillStyle = '#b8b4ad';
  conCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1800; i++) {
    const v = 145 + Math.floor(Math.random() * 65);
    conCtx.fillStyle = `rgba(${v},${v - 2},${v - 5},0.16)`;
    conCtx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 5, 2 + Math.random() * 5);
  }
  // Expansion joint grid lines
  conCtx.strokeStyle = 'rgba(20, 22, 26, 0.35)';
  conCtx.lineWidth = 3;
  for (let g = 0; g <= 512; g += 128) {
    conCtx.beginPath();
    conCtx.moveTo(g, 0);
    conCtx.lineTo(g, 512);
    conCtx.stroke();
    conCtx.beginPath();
    conCtx.moveTo(0, g);
    conCtx.lineTo(512, g);
    conCtx.stroke();
  }
  // Cracks
  conCtx.strokeStyle = 'rgba(15, 15, 18, 0.42)';
  conCtx.lineWidth = 1.4;
  for (let c = 0; c < 18; c++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    conCtx.beginPath();
    conCtx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (Math.random() - 0.5) * 46;
      cy += (Math.random() - 0.5) * 46;
      conCtx.lineTo(cx, cy);
    }
    conCtx.stroke();
  }
  const concreteAlbedo = makeTex(conC, true, aniso, 10);

  const [conRC, conRCtx] = makeCanvas(256);
  conRCtx.fillStyle = '#dadada';
  conRCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    const v = 160 + Math.floor(Math.random() * 85);
    conRCtx.fillStyle = `rgb(${v},${v},${v})`;
    conRCtx.beginPath();
    conRCtx.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 14, 0, Math.PI * 2);
    conRCtx.fill();
  }
  const concreteRoughness = makeTex(conRC, false, aniso, 10);

  // 5. Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128);
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowTex = new THREE.CanvasTexture(shC);
  contactShadowTex.colorSpace = THREE.SRGBColorSpace;

  // 6. Dried blood splatter decal
  const [blC, blCtx] = makeCanvas(128);
  blCtx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 24; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * 34;
    const r = 6 + Math.random() * 16 * (1 - dist / 46);
    blCtx.fillStyle = i % 3 === 0 ? 'rgba(55, 8, 10, 0.85)' : 'rgba(95, 16, 18, 0.72)';
    blCtx.beginPath();
    blCtx.arc(64 + Math.cos(ang) * dist, 64 + Math.sin(ang) * dist, Math.max(2, r), 0, Math.PI * 2);
    blCtx.fill();
  }
  const bloodDecalTex = new THREE.CanvasTexture(blC);
  bloodDecalTex.colorSpace = THREE.SRGBColorSpace;

  // 7. Corrosive bile pool decal
  const [acC, acCtx] = makeCanvas(128);
  acCtx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 18; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * 30;
    const r = 8 + Math.random() * 18;
    acCtx.fillStyle = i % 2 === 0 ? 'rgba(72, 104, 34, 0.65)' : 'rgba(101, 138, 42, 0.5)';
    acCtx.beginPath();
    acCtx.arc(64 + Math.cos(ang) * dist, 64 + Math.sin(ang) * dist, r, 0, Math.PI * 2);
    acCtx.fill();
  }
  const acidDecalTex = new THREE.CanvasTexture(acC);
  acidDecalTex.colorSpace = THREE.SRGBColorSpace;

  return {
    fabricAlbedo,
    fabricRoughness,
    armorGrimeMap,
    armorRoughness,
    fleshAlbedo,
    fleshRoughness,
    concreteAlbedo,
    concreteRoughness,
    contactShadowTex,
    bloodDecalTex,
    acidDecalTex,
    dispose: () => {
      fabricAlbedo.dispose();
      fabricRoughness.dispose();
      armorGrimeMap.dispose();
      armorRoughness.dispose();
      fleshAlbedo.dispose();
      fleshRoughness.dispose();
      concreteAlbedo.dispose();
      concreteRoughness.dispose();
      contactShadowTex.dispose();
      bloodDecalTex.dispose();
      acidDecalTex.dispose();
    },
  };
}
