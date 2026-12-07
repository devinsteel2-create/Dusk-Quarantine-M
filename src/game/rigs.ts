import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import type { SurvivorDef, ZombieKind } from './types';

export interface SurvivorRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  ejectionPort: THREE.Object3D;
  capePivot: THREE.Group | null;
  ringMesh: THREE.Mesh;
  modGlowMat: THREE.MeshStandardMaterial;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseEmissives: THREE.Color[];
  contactShadow: THREE.Mesh;
}

export interface ZombieRig {
  root: THREE.Group;
  torso: THREE.Group;
  chestGroup: THREE.Group;
  graftGroup: THREE.Group;
  headGroup: THREE.Group;
  jawNode: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  heartMesh: THREE.Mesh | null;
  tendrils: THREE.Group[];
  extraHeads: THREE.Group[];
  extraLimbs: THREE.Group[];
  extraWeakspots: THREE.Mesh[];
  bodyMat: THREE.MeshStandardMaterial;
  sinewMat: THREE.MeshStandardMaterial;
  goreMat: THREE.MeshStandardMaterial;
  boneMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  weakspotMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.Mesh;
}

// ---------------------------------------------------------------------------
// Organic Procedural Geometry Helpers (Eliminates blocky BoxGeometry shapes)
// ---------------------------------------------------------------------------

function createRoundedExtrudeGeo(
  width: number,
  height: number,
  depth: number,
  cornerRadius: number,
  bevelSize = 0.014
): THREE.BufferGeometry {
  const hw = Math.max(0.01, width * 0.5 - bevelSize);
  const hh = Math.max(0.01, height * 0.5 - bevelSize);
  const r = Math.min(cornerRadius, hw * 0.85, hh * 0.85);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const innerDepth = Math.max(0.006, depth - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function createSculptedTorsoGeo(): THREE.BufferGeometry {
  // Anatomical heroic silhouette: pelvic taper -> athletic waist -> broad chest/lats -> neck shoulder slope
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.165, 0.02),
    new THREE.Vector2(0.172, 0.11),
    new THREE.Vector2(0.158, 0.21), // waist
    new THREE.Vector2(0.195, 0.36), // ribcage
    new THREE.Vector2(0.228, 0.49), // upper chest / lats
    new THREE.Vector2(0.205, 0.56), // shoulder slope
    new THREE.Vector2(0.092, 0.60), // collar base
    new THREE.Vector2(0.0, 0.60),
  ];
  const geo = new THREE.LatheGeometry(profile, 24);
  geo.scale(1.16, 1.0, 0.74);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedLimbGeo(topR: number, midR: number, botR: number, len: number): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -len),
    new THREE.Vector2(botR, -len * 0.94),
    new THREE.Vector2(midR, -len * 0.52),
    new THREE.Vector2(topR, -len * 0.08),
    new THREE.Vector2(0.0, 0.0),
  ];
  const geo = new THREE.LatheGeometry(profile, 18);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedBootGeo(): THREE.BufferGeometry {
  // Side-profile silhouette extruded smoothly so boots look tactical & non-blocky
  const shape = new THREE.Shape();
  shape.moveTo(-0.08, -0.055);
  shape.lineTo(0.125, -0.055);
  shape.quadraticCurveTo(0.155, -0.05, 0.155, -0.015);
  shape.quadraticCurveTo(0.14, 0.025, 0.045, 0.04);
  shape.lineTo(0.02, 0.085);
  shape.lineTo(-0.07, 0.085);
  shape.quadraticCurveTo(-0.095, 0.02, -0.08, -0.055);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.078,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geo.center();
  // Rotate so length aligns along +Z
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createTubeStrap(points: THREE.Vector3[], radius: number, material: THREE.Material): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 20, radius, 8, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Weapon Builder (Beveled & Cylindrical Tactical Profiles)
// ---------------------------------------------------------------------------

function buildWeaponMesh(
  gunVisual: string,
  accentColor: string,
  tex: ProceduralTexturePack
): {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  ejection: THREE.Object3D;
  modMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({
    color: '#2B2F36',
    map: tex.armorGrimeMap,
    roughnessMap: tex.armorRoughness,
    roughness: 0.42,
    metalness: 0.78,
  });
  const darkPolymer = new THREE.MeshStandardMaterial({
    color: '#17191D',
    roughness: 0.8,
    metalness: 0.14,
  });
  const woodStock = new THREE.MeshStandardMaterial({
    color: '#4E3424',
    map: tex.fabricAlbedo,
    roughness: 0.76,
    metalness: 0.08,
  });
  const modMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.32,
    roughness: 0.46,
    metalness: 0.55,
  });

  let barrelLen = 0.54;
  if (gunVisual === 'katana') {
    const hilt = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.24, 6, 12), darkPolymer);
    hilt.rotation.x = Math.PI / 2;
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.016, 16), modMat);
    guard.rotation.x = Math.PI / 2;
    guard.position.z = 0.14;
    const blade = new THREE.Mesh(createRoundedExtrudeGeo(0.018, 0.046, 0.96, 0.008, 0.005), gunMetal);
    blade.position.set(0, 0.01, 0.64);
    blade.castShadow = true;
    group.add(hilt, guard, blade);
    barrelLen = 0.96;
  } else if (gunVisual === 'compound_bow') {
    const riser = new THREE.Mesh(createRoundedExtrudeGeo(0.038, 0.48, 0.06, 0.015, 0.008), darkPolymer);
    const topLimb = createTubeStrap(
      [new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 0.42, -0.07), new THREE.Vector3(0, 0.58, -0.18)],
      0.016,
      gunMetal
    );
    const botLimb = createTubeStrap(
      [new THREE.Vector3(0, -0.22, 0), new THREE.Vector3(0, -0.42, -0.07), new THREE.Vector3(0, -0.58, -0.18)],
      0.016,
      gunMetal
    );
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.68, 8), modMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.z = 0.24;
    group.add(riser, topLimb, botLimb, arrow);
    barrelLen = 0.56;
  } else if (gunVisual === 'dual_glock' || gunVisual === 'colt_python') {
    const grip = new THREE.Mesh(createRoundedExtrudeGeo(0.04, 0.14, 0.058, 0.012, 0.007), darkPolymer);
    grip.position.set(0, -0.06, -0.03);
    grip.rotation.x = 0.24;
    const slide = new THREE.Mesh(createRoundedExtrudeGeo(0.044, 0.055, 0.26, 0.012, 0.007), gunMetal);
    slide.position.set(0, 0.02, 0.08);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 12), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.24);
    group.add(grip, slide, barrel);
    barrelLen = 0.33;
  } else {
    const isLong = gunVisual === 'barrett_m82' || gunVisual === 'm24_bolt' || gunVisual === 'svd_dragunov';
    const isHeavy = gunVisual === 'm60_lmg' || gunVisual === 'm32_grenade' || gunVisual === 'aa12_drum';
    const isWood = gunVisual === 'ak47' || gunVisual === 'winchester_lever' || gunVisual === 'coach_gun';
    const recLen = isLong ? 0.52 : isHeavy ? 0.46 : 0.36;
    barrelLen = isLong ? 0.96 : isHeavy ? 0.68 : 0.56;

    const receiver = new THREE.Mesh(
      createRoundedExtrudeGeo(isHeavy ? 0.09 : 0.066, isHeavy ? 0.11 : 0.086, recLen, 0.016, 0.008),
      gunMetal
    );
    receiver.position.set(0, 0.02, 0.08);
    receiver.castShadow = true;

    const stock = new THREE.Mesh(
      createRoundedExtrudeGeo(0.052, 0.098, 0.26, 0.014, 0.008),
      isWood ? woodStock : darkPolymer
    );
    stock.position.set(0, -0.01, -0.18);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(isHeavy ? 0.024 : 0.015, isHeavy ? 0.026 : 0.016, barrelLen * 0.65, 14),
      gunMetal
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, recLen * 0.5 + barrelLen * 0.22);

    const rail = new THREE.Mesh(
      createRoundedExtrudeGeo(0.032, 0.018, recLen * 0.65, 0.006, 0.004),
      modMat
    );
    rail.position.set(0, 0.072, 0.1);

    const mag = new THREE.Mesh(
      gunVisual === 'aa12_drum' || gunVisual === 'm32_grenade'
        ? new THREE.CylinderGeometry(0.074, 0.074, 0.088, 18)
        : createRoundedExtrudeGeo(0.04, 0.15, 0.068, 0.01, 0.006),
      darkPolymer
    );
    if (gunVisual === 'aa12_drum' || gunVisual === 'm32_grenade') {
      mag.rotation.x = Math.PI / 2;
      mag.position.set(0, -0.055, 0.12);
    } else {
      mag.position.set(0, -0.09, 0.12);
      mag.rotation.x = 0.15;
    }

    group.add(receiver, stock, barrel, rail, mag);

    if (isLong) {
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 14), darkPolymer);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.105, 0.09);
      group.add(scope);
    }
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.03, barrelLen);
  group.add(muzzle);

  const ejection = new THREE.Object3D();
  ejection.position.set(0.05, 0.04, 0.12);
  group.add(ejection);

  return { group, muzzle, ejection, modMat };
}

// ---------------------------------------------------------------------------
// Stylized Realistic Survivor Rig (No Blocky Boxes, Layered Cloth & Harnesses)
// ---------------------------------------------------------------------------

export function createSurvivorRig(char: SurvivorDef, tex: ProceduralTexturePack): SurvivorRig {
  const v = char.visuals;
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.scale.setScalar(v.scale);
  root.add(bodyGroup);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissives: THREE.Color[] = [];
  const registerMat = (mat: THREE.MeshStandardMaterial) => {
    flashMaterials.push(mat);
    baseEmissives.push(mat.emissive.clone());
    return mat;
  };

  const armorMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: v.armorColor,
      map: tex.fabricAlbedo,
      roughnessMap: tex.fabricRoughness,
      roughness: 0.86,
      metalness: 0.1,
      envMapIntensity: 0.35,
    })
  );

  const plateMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: v.secondaryColor,
      map: tex.armorGrimeMap,
      roughnessMap: tex.armorRoughness,
      roughness: 0.68,
      metalness: 0.34,
      envMapIntensity: 0.42,
    })
  );

  const accentMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: v.accentColor,
      map: tex.fabricAlbedo,
      roughness: 0.78,
      metalness: 0.16,
      envMapIntensity: 0.35,
    })
  );

  const leatherMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#1D1B19',
      map: tex.armorGrimeMap,
      roughness: 0.72,
      metalness: 0.18,
      envMapIntensity: 0.3,
    })
  );

  const harnessMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: '#2A2723',
      map: tex.fabricAlbedo,
      roughness: 0.84,
      metalness: 0.14,
      envMapIntensity: 0.28,
    })
  );

  const skinMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: v.skinTone,
      roughness: 0.76,
      metalness: 0.04,
      envMapIntensity: 0.25,
    })
  );

  const hairMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: v.hairColor,
      roughness: 0.88,
      metalness: 0.05,
    })
  );

  const visorMat = new THREE.MeshStandardMaterial({
    color: v.visorColor,
    emissive: v.visorColor,
    emissiveIntensity: 0.32,
    roughness: 0.28,
    metalness: 0.7,
  });

  // Ground contact shadow
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 1.42),
    new THREE.MeshBasicMaterial({
      map: tex.contactShadowTex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Subtle foot ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: v.accentColor,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.54, 32), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.03;
  root.add(ringMesh);

  // Sculpted Legs with Thigh Holsters, Knee Pads, & Tactical Boots
  const thighGeo = createSculptedLimbGeo(0.092, 0.08, 0.068, 0.38);
  const shinGeo = createSculptedLimbGeo(0.068, 0.064, 0.052, 0.34);
  const bootGeo = createSculptedBootGeo();
  const pouchGeo = createRoundedExtrudeGeo(0.055, 0.115, 0.088, 0.016, 0.008);

  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.125, 0.79, 0);

    const hipSocket = new THREE.Mesh(new THREE.SphereGeometry(0.086, 14, 12), plateMat);
    const thigh = new THREE.Mesh(thighGeo, plateMat);
    thigh.castShadow = true;

    const thighStrap = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 18), harnessMat);
    thighStrap.rotation.x = Math.PI / 2;
    thighStrap.position.y = -0.19;

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 12), leatherMat);
    kneePad.scale.set(0.95, 1.05, 0.72);
    kneePad.position.set(0, -0.37, 0.038);

    const shin = new THREE.Mesh(shinGeo, armorMat);
    shin.position.y = -0.37;
    shin.castShadow = true;

    const boot = new THREE.Mesh(bootGeo, leatherMat);
    boot.position.set(0, -0.715, 0.045);
    boot.castShadow = true;

    const legPouch = new THREE.Mesh(pouchGeo, side === 1 ? leatherMat : accentMat);
    legPouch.position.set(side * 0.085, -0.2, 0.01);

    leg.add(hipSocket, thigh, thighStrap, kneePad, shin, boot, legPouch);
    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // Sculpted Pelvis, Layered Waist Sash & Utility Belt
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 14), plateMat);
  pelvis.scale.set(1.12, 0.56, 0.78);
  pelvis.position.set(0, 0.81, 0);
  pelvis.castShadow = true;

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 10, 24), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.16, 0.78, 1);
  belt.position.set(0, 0.875, 0);

  const buckle = new THREE.Mesh(createRoundedExtrudeGeo(0.068, 0.05, 0.025, 0.01, 0.005), accentMat);
  buckle.position.set(0, 0.875, 0.15);

  // Side hip utility pouches
  for (const sx of [-0.18, 0.18]) {
    const hipBag = new THREE.Mesh(createRoundedExtrudeGeo(0.055, 0.095, 0.09, 0.015, 0.007), harnessMat);
    hipBag.position.set(sx, 0.84, 0.02);
    bodyGroup.add(hipBag);
  }
  bodyGroup.add(pelvis, belt, buckle);

  // Torso Group (Sculpted Lathe Jacket + Contoured Plate Carrier + Layered Harnesses)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.9, 0);
  bodyGroup.add(torsoGroup);

  const sculptedTorso = new THREE.Mesh(createSculptedTorsoGeo(), armorMat);
  sculptedTorso.castShadow = true;
  sculptedTorso.receiveShadow = true;
  torsoGroup.add(sculptedTorso);

  // Contoured Beveled Plate Carrier Vest (replaces blocky vest)
  const vestPlate = new THREE.Mesh(createRoundedExtrudeGeo(0.32, 0.33, 0.25, 0.05, 0.022), plateMat);
  vestPlate.position.set(0, 0.34, 0.005);
  vestPlate.scale.set(1.0, 1.0, 0.94);
  vestPlate.castShadow = true;
  torsoGroup.add(vestPlate);

  // Layered Chest Harness Straps + Cross-Body Tactical Sling (TubeGeometry)
  for (const side of [-1, 1]) {
    const shoulderStrap = createTubeStrap(
      [
        new THREE.Vector3(side * 0.11, 0.49, 0.13),
        new THREE.Vector3(side * 0.115, 0.59, 0.02),
        new THREE.Vector3(side * 0.105, 0.49, -0.13),
      ],
      0.018,
      harnessMat
    );
    torsoGroup.add(shoulderStrap);
  }

  const crossSling = createTubeStrap(
    [
      new THREE.Vector3(-0.14, 0.55, 0.12),
      new THREE.Vector3(0.0, 0.35, 0.155),
      new THREE.Vector3(0.16, 0.1, 0.11),
      new THREE.Vector3(0.15, 0.12, -0.12),
      new THREE.Vector3(-0.08, 0.46, -0.15),
    ],
    0.014,
    leatherMat
  );
  torsoGroup.add(crossSling);

  // Sculpted Chest Mag Pouches & Shoulder Radio
  for (const px of [-0.088, 0, 0.088]) {
    const magPouch = new THREE.Mesh(createRoundedExtrudeGeo(0.062, 0.105, 0.044, 0.012, 0.006), harnessMat);
    magPouch.position.set(px, 0.21, 0.145);
    torsoGroup.add(magPouch);
  }
  const radio = new THREE.Mesh(createRoundedExtrudeGeo(0.048, 0.09, 0.036, 0.01, 0.005), accentMat);
  radio.position.set(-0.13, 0.43, 0.135);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.14, 8), leatherMat);
  antenna.position.set(-0.145, 0.52, 0.135);
  torsoGroup.add(radio, antenna);

  // Layered Collar / Neck Gaiter Scarf
  const collarScarf = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.036, 12, 22), accentMat);
  collarScarf.rotation.x = Math.PI / 2;
  collarScarf.position.set(0, 0.585, 0.01);
  torsoGroup.add(collarScarf);

  // Backpack / Tank / Layered Coat variations
  const style = v.outfitStyle;
  if (style === 'turnout_coat' || style === 'hazmat_suit' || style === 'rescue_drysuit') {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 8, 16), accentMat);
    tank.position.set(0, 0.32, -0.175);
    tank.castShadow = true;
    const hose = createTubeStrap(
      [
        new THREE.Vector3(0, 0.46, -0.175),
        new THREE.Vector3(0.09, 0.55, -0.08),
        new THREE.Vector3(0.07, 0.62, 0.08),
      ],
      0.012,
      leatherMat
    );
    torsoGroup.add(tank, hose);
  } else {
    const pack = new THREE.Mesh(createRoundedExtrudeGeo(0.24, 0.32, 0.13, 0.045, 0.016), harnessMat);
    pack.position.set(0, 0.31, -0.17);
    pack.castShadow = true;
    const bedroll = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.16, 8, 14), accentMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.5, -0.17);
    torsoGroup.add(pack, bedroll);
  }

  if (style === 'leather_trench' || style === 'lab_coat' || style === 'velvet_tailcoat' || style === 'swamp_poncho') {
    const coatProfile = [
      new THREE.Vector2(0.255, -0.34),
      new THREE.Vector2(0.23, -0.14),
      new THREE.Vector2(0.19, 0.04),
    ];
    const coatGeo = new THREE.LatheGeometry(coatProfile, 22, Math.PI * 0.22, Math.PI * 1.56);
    const coatTail = new THREE.Mesh(coatGeo, armorMat);
    coatTail.material.side = THREE.DoubleSide;
    coatTail.scale.set(1.12, 1, 0.78);
    coatTail.rotation.y = Math.PI;
    coatTail.position.set(0, -0.02, 0);
    coatTail.castShadow = true;
    torsoGroup.add(coatTail);
  }

  let capePivot: THREE.Group | null = null;
  if (v.hasCape) {
    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.55, -0.15);
    const cape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.32, 0.84, 18, 1, true, Math.PI * 0.65, Math.PI * 0.7),
      style === 'ghillie_cloak' ? armorMat : accentMat
    );
    cape.material.side = THREE.DoubleSide;
    cape.position.set(0, -0.43, -0.02);
    capePivot.add(cape);
    torsoGroup.add(capePivot);
  }

  // Neck & Head Group (7.5-head realistic proportions)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.074, 0.11, 16), skinMat);
  neck.position.set(0, 0.62, 0);
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.745, 0.01);
  torsoGroup.add(headGroup);

  // Smooth sculpted cranium + tapered jawbone
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.128, 22, 18), skinMat);
  cranium.scale.set(0.92, 1.08, 1.0);
  cranium.castShadow = true;
  const jawCurve = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), skinMat);
  jawCurve.scale.set(0.86, 0.78, 0.92);
  jawCurve.position.set(0, -0.052, 0.032);
  headGroup.add(cranium, jawCurve);

  // Subtle nose bridge & ear detail for non-flat silhouette
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.028, 6, 8), skinMat);
  nose.rotation.x = -0.35;
  nose.position.set(0, -0.01, 0.124);
  headGroup.add(nose);

  if (v.facialHair === 'beard' || v.facialHair === 'stubble' || v.facialHair === 'mustache') {
    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(v.facialHair === 'beard' ? 0.098 : 0.088, 16, 12),
      hairMat
    );
    beard.scale.set(0.88, v.facialHair === 'beard' ? 0.85 : 0.45, 0.92);
    beard.position.set(0, v.facialHair === 'beard' ? -0.068 : -0.056, 0.042);
    headGroup.add(beard);
  }

  // Curved Non-Blocky Headgear
  const hs = v.hairStyle;
  if (hs === 'ballcap' || hs === 'trucker_cap') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.136, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      plateMat
    );
    cap.position.y = 0.018;
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.155, 0.014, 18, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
      leatherMat
    );
    brim.position.set(0, 0.026, 0.05);
    brim.rotation.x = 0.14;
    headGroup.add(cap, brim);
  } else if (hs === 'beanie' || hs === 'ghillie_hood' || hs === 'respirator_hood') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.144, 20, 16), armorMat);
    hood.scale.set(0.96, 1.05, 1.04);
    hood.position.set(0, 0.018, -0.01);
    const goggles = new THREE.Mesh(
      new THREE.CylinderGeometry(0.128, 0.128, 0.046, 18, 1, false, -Math.PI * 0.3, Math.PI * 0.6),
      visorMat
    );
    goggles.position.set(0, 0.014, 0.01);
    headGroup.add(hood, goggles);
  } else if (hs === 'fire_helmet' || hs === 'nvg_helmet' || hs === 'welding_mask') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.64),
      plateMat
    );
    helmet.position.y = 0.022;
    helmet.castShadow = true;
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.134, 0.134, 0.056, 20, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
      visorMat
    );
    visor.position.set(0, 0.012, 0.008);
    headGroup.add(helmet, visor);
    if (hs === 'nvg_helmet') {
      for (const nx of [-0.042, 0.042]) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.072, 12), visorMat);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(nx, 0.055, 0.145);
        headGroup.add(tube);
      }
    }
  } else if (hs === 'cowboy_hat' || hs === 'sheriff_hat' || hs === 'boonie_hat' || hs === 'witch_hat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.245, 0.018, 24), leatherMat);
    brim.position.y = 0.072;
    const crown = new THREE.Mesh(
      hs === 'witch_hat'
        ? new THREE.ConeGeometry(0.125, 0.27, 20)
        : new THREE.CylinderGeometry(0.105, 0.13, 0.12, 20),
      leatherMat
    );
    crown.position.y = hs === 'witch_hat' ? 0.2 : 0.135;
    headGroup.add(brim, crown);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.136, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hair.position.set(0, 0.018, -0.01);
    headGroup.add(hair);
    if (hs === 'headlamp_scrubs') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 22), leatherMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.052;
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.028, 14), visorMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(0, 0.055, 0.135);
      headGroup.add(band, lamp);
    } else if (hs === 'tactical_shades') {
      const shades = new THREE.Mesh(
        new THREE.CylinderGeometry(0.126, 0.126, 0.036, 18, 1, false, -Math.PI * 0.28, Math.PI * 0.56),
        visorMat
      );
      shades.position.set(0, 0.018, 0.012);
      headGroup.add(shades);
    }
  }

  // Sculpted Arms with Spherical Shoulder/Elbow Joints & Rounded Tactical Gloves
  const upperArmGeo = createSculptedLimbGeo(0.066, 0.06, 0.052, 0.28);
  const foreArmGeo = createSculptedLimbGeo(0.052, 0.048, 0.04, 0.26);

  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.255, 0.49, 0.01);

    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 14), plateMat);
    pauldron.scale.set(0.98, 1.08, 0.96);
    pauldron.castShadow = true;

    const upper = new THREE.Mesh(upperArmGeo, armorMat);
    upper.castShadow = true;

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), leatherMat);
    elbow.position.set(0, -0.27, 0.01);

    const forePivot = new THREE.Group();
    forePivot.position.set(0, -0.27, 0.01);
    forePivot.rotation.x = -0.78;
    const fore = new THREE.Mesh(foreArmGeo, plateMat);
    fore.castShadow = true;

    const glove = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.046, 6, 12), leatherMat);
    glove.rotation.x = Math.PI / 2;
    glove.position.set(0, -0.275, 0.02);
    forePivot.add(fore, glove);

    arm.add(pauldron, upper, elbow, forePivot);
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torsoGroup.add(leftArm, rightArm);

  // Weapon mounted cleanly to gloved right hand
  const builtWeapon = buildWeaponMesh(char.weapon.gunVisual, v.accentColor, tex);
  builtWeapon.group.position.set(-0.04, -0.43, 0.24);
  rightArm.add(builtWeapon.group);

  return {
    root,
    bodyGroup,
    torsoGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponGroup: builtWeapon.group,
    muzzlePoint: builtWeapon.muzzle,
    ejectionPort: builtWeapon.ejection,
    capePivot,
    ringMesh,
    modGlowMat: builtWeapon.modMat,
    flashMaterials,
    baseEmissives,
    contactShadow,
  };
}

// ---------------------------------------------------------------------------
// Organic Non-Blocky Zombie Rig
// ---------------------------------------------------------------------------

export function createZombieRig(kind: ZombieKind, tex: ProceduralTexturePack): ZombieRig {
  const root = new THREE.Group();
  const scale = kind === 'boss' ? 1.78 : kind === 'brute' ? 1.32 : kind === 'runner' ? 0.94 : 1.02;

  const skinColors: Record<ZombieKind, string> = {
    shambler: '#4B5046',
    runner: '#523B38',
    spitter: '#434F3A',
    brute: '#443C38',
    boss: '#3A2A2B',
  };
  const eyeColors: Record<ZombieKind, string> = {
    shambler: '#B45309',
    runner: '#DC2626',
    spitter: '#65A30D',
    brute: '#C2410C',
    boss: '#DC2626',
  };

  const bodyMat = new THREE.MeshStandardMaterial({
    color: skinColors[kind],
    map: tex.fleshAlbedo,
    roughnessMap: tex.fleshRoughness,
    roughness: 0.84,
    metalness: 0.06,
    envMapIntensity: 0.3,
  });
  const sinewMat = new THREE.MeshStandardMaterial({
    color: '#4F2422',
    map: tex.fleshAlbedo,
    roughness: 0.56,
    metalness: 0.08,
  });
  const goreMat = new THREE.MeshStandardMaterial({
    color: '#631D1D',
    roughness: 0.42,
    metalness: 0.1,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: '#9C9486',
    roughness: 0.72,
    metalness: 0.04,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeColors[kind],
    emissive: eyeColors[kind],
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });
  const weakspotMat = new THREE.MeshStandardMaterial({
    color: kind === 'spitter' ? '#65A30D' : '#991B1B',
    emissive: kind === 'spitter' ? '#4D7C0F' : '#7F1D1D',
    emissiveIntensity: 1.4,
    roughness: 0.38,
    metalness: 0.08,
  });

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4 * scale, 1.4 * scale),
    new THREE.MeshBasicMaterial({
      map: tex.contactShadowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  const torso = new THREE.Group();
  torso.scale.setScalar(scale);
  root.add(torso);

  const zThighGeo = createSculptedLimbGeo(0.082, 0.072, 0.056, 0.36);
  const zShinGeo = createSculptedLimbGeo(0.056, 0.05, 0.042, 0.36);
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.13, 0.72, 0);
    const hip = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), bodyMat);
    const upper = new THREE.Mesh(zThighGeo, bodyMat);
    upper.castShadow = true;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), sinewMat);
    knee.position.y = -0.35;
    const lower = new THREE.Mesh(zShinGeo, sinewMat);
    lower.position.y = -0.36;
    lower.castShadow = true;
    leg.add(hip, upper, knee, lower);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  torso.add(leftLeg, rightLeg);

  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 0.76, 0);
  torso.add(chestGroup);

  // Sculpted hunched organic ribcage
  const zChestProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.15, 0.04),
    new THREE.Vector2(0.135, 0.18), // sunken abdomen
    new THREE.Vector2(0.215, 0.38), // flared ribs
    new THREE.Vector2(0.225, 0.5),
    new THREE.Vector2(0.09, 0.58),
    new THREE.Vector2(0.0, 0.58),
  ];
  const zChestGeo = new THREE.LatheGeometry(zChestProfile, 18);
  zChestGeo.scale(1.18, 1, 0.78);
  zChestGeo.computeVertexNormals();
  const chest = new THREE.Mesh(zChestGeo, bodyMat);
  chest.castShadow = true;
  chestGroup.add(chest);

  // Exposed ribcage slats
  for (let r = 0; r < 3; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 14, Math.PI * 1.1), boneMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.set(0, 0.22 + r * 0.085, 0.06);
    chestGroup.add(rib);
  }

  // Spine vertebrae on back
  for (let vIdx = 0; vIdx < 4; vIdx++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.14, 8), boneMat);
    sp.rotation.x = -Math.PI * 0.42;
    sp.position.set(0, 0.42 - vIdx * 0.1, -0.16);
    chestGroup.add(sp);
  }

  // Heart / Weakspot node
  let heartMesh: THREE.Mesh | null = null;
  if (kind === 'brute' || kind === 'boss' || kind === 'spitter') {
    heartMesh = new THREE.Mesh(new THREE.SphereGeometry(kind === 'boss' ? 0.18 : 0.12, 14, 12), weakspotMat);
    heartMesh.scale.set(1.05, 1.18, 0.9);
    heartMesh.position.set(kind === 'spitter' ? 0 : 0.08, 0.34, kind === 'spitter' ? -0.14 : 0.16);
    chestGroup.add(heartMesh);
  }

  // Head + Curved Sculpted Jaw
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.42, 0.17);
  headGroup.rotation.z = kind === 'shambler' ? -0.22 : 0.08;
  torso.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 14), bodyMat);
  skull.scale.set(0.92, 1.06, 1.08);
  skull.castShadow = true;
  headGroup.add(skull);

  for (const ex of [-0.052, 0.052]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), eyeMat);
    eye.position.set(ex, 0.025, 0.125);
    headGroup.add(eye);
  }

  const jawNode = new THREE.Group();
  jawNode.position.set(0, -0.05, 0.04);
  const jawMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.075, 6, 10), goreMat);
  jawMesh.rotation.z = Math.PI / 2;
  jawMesh.position.set(0, -0.025, 0.055);
  jawNode.add(jawMesh);
  headGroup.add(jawNode);

  // Arms + Curved Tendon Claws
  const buildZArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.27, 1.24, 0.08);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), bodyMat);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.26, 6, 10), bodyMat);
    upper.position.set(0, -0.12, 0.14);
    upper.rotation.x = -0.9;
    upper.castShadow = true;
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.26, 6, 10), sinewMat);
    fore.position.set(0, -0.18, 0.42);
    fore.rotation.x = -1.25;
    fore.castShadow = true;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.24, 8), boneMat);
    claw.rotation.x = Math.PI / 2;
    claw.position.set(0, -0.18, 0.65);
    arm.add(shoulder, upper, fore, claw);
    return arm;
  };
  const leftArm = buildZArm(-1);
  const rightArm = buildZArm(1);
  torso.add(leftArm, rightArm);

  const graftGroup = new THREE.Group();
  chestGroup.add(graftGroup);

  const tendrils: THREE.Group[] = [];
  const extraWeakspots: THREE.Mesh[] = [];
  if (kind === 'boss') {
    for (const hx of [-0.14, -0.06, 0.06, 0.14]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.42, 10), boneMat);
      horn.position.set(hx, 0.2, -0.02);
      horn.rotation.z = -hx * 1.4;
      headGroup.add(horn);
    }
    for (const [tx, ty, tz, rz] of [
      [-0.2, 0.3, -0.14, -0.6],
      [0.2, 0.3, -0.14, 0.6],
    ]) {
      const tendril = new THREE.Group();
      tendril.position.set(tx, ty, tz);
      tendril.rotation.z = rz;
      const stalk = createTubeStrap(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.28, -0.06), new THREE.Vector3(0, 0.56, 0.06)],
        0.038,
        sinewMat
      );
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.34, 8), boneMat);
      tip.position.set(0, 0.66, 0.11);
      tip.rotation.x = 0.55;
      tendril.add(stalk, tip);
      chestGroup.add(tendril);
      tendrils.push(tendril);
    }
  }

  return {
    root,
    torso,
    chestGroup,
    graftGroup,
    headGroup,
    jawNode,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    heartMesh,
    tendrils,
    extraHeads: [],
    extraLimbs: [],
    extraWeakspots,
    bodyMat,
    sinewMat,
    goreMat,
    boneMat,
    eyeMat,
    weakspotMat,
    contactShadow,
  };
}

export function attachMutationGraft(rig: ZombieRig, fusionCount: number): void {
  const idx = Math.max(0, fusionCount - 2);
  const side = idx % 2 === 0 ? 1 : -1;
  const basePos = new THREE.Vector3(side * 0.24, 0.28 + (idx % 2) * 0.12, 0.04);

  const lump = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), rig.sinewMat);
  lump.position.copy(basePos);
  rig.graftGroup.add(lump);

  const extraHead = new THREE.Group();
  extraHead.position.set(basePos.x + side * 0.1, basePos.y + 0.14, basePos.z + 0.1);
  extraHead.rotation.set(-0.15, side * 0.4, -side * 0.3);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), rig.bodyMat);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), rig.eyeMat);
  eye.position.set(0, 0.02, 0.1);
  extraHead.add(skull, eye);
  rig.graftGroup.add(extraHead);
  rig.extraHeads.push(extraHead);

  const extraArm = new THREE.Group();
  extraArm.position.set(basePos.x + side * 0.1, basePos.y, basePos.z + 0.04);
  const stalk = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.38, 6, 8), rig.goreMat);
  stalk.rotation.x = Math.PI / 2;
  stalk.position.z = 0.24;
  const claw = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.22, 8), rig.boneMat);
  claw.rotation.x = Math.PI / 2;
  claw.position.z = 0.54;
  extraArm.add(stalk, claw);
  rig.graftGroup.add(extraArm);
  rig.extraLimbs.push(extraArm);

  const weakspot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), rig.weakspotMat);
  weakspot.position.copy(basePos).add(new THREE.Vector3(side * 0.12, 0.02, 0.12));
  rig.graftGroup.add(weakspot);
  rig.extraWeakspots.push(weakspot);
}
