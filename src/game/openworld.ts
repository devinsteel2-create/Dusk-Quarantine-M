import * as THREE from 'three';
import type { ObstacleBox } from './collision';
import type { ProceduralTexturePack } from './textures';
import type { BiomeDef } from './types';

export interface OpenWorldBuildResult {
  worldStonePos: THREE.Vector3;
  portalPos: THREE.Vector3;
  portalMesh: THREE.Group;
  gateBarrierMesh: THREE.Group;
  radarLandmarks: Array<{ x: number; z: number; kind: 'shrine' | 'supply' }>;
  destructibleSpecs: Array<{
    kind: 'barrel' | 'crate' | 'duck';
    x: number;
    z: number;
    radius: number;
    hp: number;
    mesh: THREE.Object3D;
  }>;
  interactableSpecs: Array<{
    kind: 'steam_valve' | 'electric_panel' | 'med_cabinet' | 'ammo_crate' | 'secret_shrine';
    label: string;
    x: number;
    z: number;
    dirX: number;
    dirZ: number;
    secretId?: string;
  }>;
}

function buildWreckedCar(
  color: string,
  tex: ProceduralTexturePack,
  rotationY: number
): THREE.Group {
  const car = new THREE.Group();
  car.rotation.y = rotationY;

  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    map: tex.armorGrimeMap,
    roughnessMap: tex.armorRoughness,
    roughness: 0.78,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#182028',
    roughness: 0.25,
    metalness: 0.7,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: '#151618',
    roughness: 0.9,
    metalness: 0.1,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 4.1), bodyMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  chassis.receiveShadow = true;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.56, 2.05), bodyMat);
  cabin.position.set(0, 1.04, -0.15);
  cabin.castShadow = true;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 2.1), glassMat);
  windshield.position.set(0, 1.02, -0.15);

  car.add(chassis, cabin, windshield);

  for (const wx of [-0.95, 0.95]) {
    for (const wz of [-1.28, 1.28]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      wheel.castShadow = true;
      car.add(wheel);
    }
  }
  return car;
}

function buildMilitaryTruck(tex: ProceduralTexturePack): THREE.Group {
  const truck = new THREE.Group();
  const oliveMat = new THREE.MeshStandardMaterial({
    color: '#323A2E',
    map: tex.armorGrimeMap,
    roughnessMap: tex.armorRoughness,
    roughness: 0.84,
    metalness: 0.22,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: '#1B1E22',
    roughness: 0.75,
    metalness: 0.5,
  });

  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.55, 4.1), oliveMat);
  bed.position.set(0, 1.25, -0.9);
  bed.castShadow = true;
  bed.receiveShadow = true;

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.32, 1.85), oliveMat);
  cab.position.set(0, 1.12, 2.15);
  cab.castShadow = true;

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.32, 0.28), darkMetal);
  bumper.position.set(0, 0.48, 3.12);

  truck.add(bed, cab, bumper);
  for (const wx of [-1.2, 1.2]) {
    for (const wz of [-2.0, -0.35, 2.1]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.32, 14), darkMetal);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, 0.45, wz);
      truck.add(tire);
    }
  }
  return truck;
}

export function buildOpenWorldSector(
  arenaGroup: THREE.Group,
  obstacles: ObstacleBox[],
  biome: BiomeDef,
  floorNum: number,
  half: number,
  tex: ProceduralTexturePack
): OpenWorldBuildResult {
  const floorSize = half * 2;
  const worldStonePos = new THREE.Vector3(14, 0, 12);
  const portalPos = new THREE.Vector3(0, 0, -half + 12);

  // Extended outer horizon apron (420x420) so the sector blends seamlessly into mist
  const outerTerrain = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    new THREE.MeshStandardMaterial({
      color: biome.fogColor,
      roughness: 0.96,
      metalness: 0.02,
    })
  );
  outerTerrain.rotation.x = -Math.PI / 2;
  outerTerrain.position.y = -0.05;
  arenaGroup.add(outerTerrain);

  // Playable textured wasteland / concrete apron
  const concreteAl = tex.concreteAlbedo.clone();
  concreteAl.repeat.set(16, 16);
  concreteAl.needsUpdate = true;
  const concreteRg = tex.concreteRoughness.clone();
  concreteRg.repeat.set(16, 16);
  concreteRg.needsUpdate = true;

  const groundMat = new THREE.MeshStandardMaterial({
    color: biome.groundBase,
    map: concreteAl,
    roughnessMap: concreteRg,
    roughness: 0.93,
    metalness: 0.04,
  });
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(floorSize + 12, floorSize + 12), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  arenaGroup.add(groundMesh);

  // Main North-South Two-Lane Asphalt Highway & East-West Service Road
  const roadMat = new THREE.MeshStandardMaterial({
    color: '#191B1F',
    map: concreteAl,
    roughness: 0.88,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mainHighway = new THREE.Mesh(new THREE.PlaneGeometry(14.5, floorSize + 30), roadMat);
  mainHighway.rotation.x = -Math.PI / 2;
  mainHighway.position.y = 0.018;
  mainHighway.receiveShadow = true;
  arenaGroup.add(mainHighway);

  const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(floorSize + 12, 10.5), roadMat);
  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.position.y = 0.015;
  crossRoad.receiveShadow = true;
  arenaGroup.add(crossRoad);

  // Faded Yellow Dashed Highway Centerline
  const stripeMat = new THREE.MeshBasicMaterial({
    color: '#7A5D28',
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  for (let z = -half + 4; z <= half - 4; z += 7) {
    if (Math.abs(z) < 6) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.2), stripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.026, z);
    arenaGroup.add(dash);
  }

  // Roadside Streetlamp Posts
  const poleMat = new THREE.MeshStandardMaterial({ color: '#22262C', roughness: 0.72, metalness: 0.55 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#D99B4E',
    emissive: '#B45309',
    emissiveIntensity: 1.15,
    roughness: 0.4,
  });
  for (let z = -54; z <= 54; z += 22) {
    for (const side of [-8.6, 8.6]) {
      const lampGroup = new THREE.Group();
      lampGroup.position.set(side, 0, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 5.4, 8), poleMat);
      pole.position.y = 2.7;
      pole.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.12), poleMat);
      arm.position.set(side < 0 ? 0.7 : -0.7, 5.3, 0);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.25), lampGlowMat);
      bulb.position.set(side < 0 ? 1.25 : -1.25, 5.2, 0);
      lampGroup.add(pole, arm, bulb);
      arenaGroup.add(lampGroup);
    }
  }

  // Natural Perimeter: Dead Pine Forest & Jagged Rock Ridges outside playable edge (zero floating box walls)
  const treeCount = 132;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 7.5, 7);
  trunkGeo.translate(0, 3.75, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#25211E',
    roughness: 0.95,
    metalness: 0.02,
  });
  const treeInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  treeInst.castShadow = true;
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  let tIdx = 0;
  for (let i = 0; i < treeCount; i++) {
    const side = i % 4;
    let tx = 0;
    let tz = 0;
    const spread = ((i * 37) % 100) / 100;
    const depth = 3 + ((i * 53) % 16);
    if (side === 0) {
      tx = -half - depth;
      tz = (spread - 0.5) * floorSize * 1.1;
    } else if (side === 1) {
      tx = half + depth;
      tz = (spread - 0.5) * floorSize * 1.1;
    } else if (side === 2) {
      tx = (spread - 0.5) * floorSize * 1.1;
      tz = half + depth;
    } else {
      tx = (spread - 0.5) * floorSize * 1.1;
      tz = -half - depth - 8;
    }
    if (Math.abs(tx) < 10) tx += tx < 0 ? -12 : 12; // Keep highway corridor open into mist
    dummy.position.set(tx, -0.1, tz);
    dummy.rotation.set(((i % 5) - 2) * 0.05, i * 0.7, ((i % 7) - 3) * 0.04);
    const s = 0.8 + ((i * 19) % 45) / 100;
    dummy.scale.set(s, s * (0.85 + (i % 3) * 0.18), s);
    dummy.updateMatrix();
    treeInst.setMatrixAt(tIdx, dummy.matrix);
    tintColor.setHSL(0.08, 0.08, 0.14 + (i % 5) * 0.02);
    treeInst.setColorAt(tIdx, tintColor);
    tIdx++;
  }
  treeInst.instanceMatrix.needsUpdate = true;
  if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
  treeInst.computeBoundingSphere();
  arenaGroup.add(treeInst);

  // Outer Perimeter Rock Ridges & Highway Jersey Dividers
  const rockMat = new THREE.MeshStandardMaterial({
    color: biome.propColor,
    map: tex.concreteAlbedo,
    roughness: 0.94,
    metalness: 0.04,
  });
  const rockGeo = new THREE.DodecahedronGeometry(2.8, 1);
  for (let i = -half; i <= half; i += 14) {
    for (const edge of [-half - 3.2, half + 3.2]) {
      if (Math.abs(i) < 11) continue;
      const r1 = new THREE.Mesh(rockGeo, rockMat);
      r1.position.set(i, 1.1, edge);
      r1.scale.set(2.4, 0.95 + Math.abs(Math.sin(i)) * 0.6, 1.6);
      r1.rotation.y = i * 0.4;
      arenaGroup.add(r1);

      const r2 = new THREE.Mesh(rockGeo, rockMat);
      r2.position.set(edge, 1.1, i);
      r2.scale.set(1.6, 0.95 + Math.abs(Math.cos(i)) * 0.6, 2.4);
      r2.rotation.y = i * 0.3;
      arenaGroup.add(r2);
    }
  }

  // Southern Drop Zone: Military Evac Truck Wreck & Sandbag Cover
  const truck = buildMilitaryTruck(tex);
  truck.position.set(-10.5, 0, 56);
  truck.rotation.y = 0.35;
  arenaGroup.add(truck);
  obstacles.push({ x: -10.5, z: 56, halfW: 1.5, halfD: 3.4, height: 2.2, active: true });

  // Wrecked Sedans & Shipping Containers along Highway & Salvage Yard
  const carSpots: Array<[number, number, number, string]> = [
    [4.4, 34, 0.4, '#4B3A32'],
    [-4.8, 16, -0.5, '#2E3A42'],
    [3.8, -24, 2.7, '#3D4238'],
    [25, -14, 1.1, '#4A312E'],
    [-22, -26, -0.8, '#2C323B'],
  ];
  for (const [cx, cz, rot, col] of carSpots) {
    const car = buildWreckedCar(col, tex, rot);
    car.position.set(cx, 0, cz);
    arenaGroup.add(car);
    const aligned = Math.abs(Math.sin(rot)) > 0.7;
    obstacles.push({
      x: cx,
      z: cz,
      halfW: aligned ? 2.1 : 1.05,
      halfD: aligned ? 1.05 : 2.1,
      height: 1.4,
      active: true,
    });
  }

  const containerMat = new THREE.MeshStandardMaterial({
    color: biome.groundAccent,
    map: tex.armorGrimeMap,
    roughnessMap: tex.armorRoughness,
    roughness: 0.84,
    metalness: 0.28,
  });
  const bunkerMat = new THREE.MeshStandardMaterial({
    color: biome.propColor,
    map: tex.concreteAlbedo,
    roughnessMap: tex.concreteRoughness,
    roughness: 0.9,
    metalness: 0.1,
  });

  const tacticalCover: Array<[number, number, number, number, number, boolean]> = [
    // Shipping containers
    [29, -22, 1.55, 3.2, 2.5, true],
    [34, -14, 3.1, 1.5, 2.5, true],
    [-31, -18, 1.6, 3.0, 2.4, true],
    // Central checkpoint concrete barriers
    [-10, 8, 2.4, 0.8, 1.35, false],
    [10, 8, 2.4, 0.8, 1.35, false],
    [-11, -8, 2.2, 0.85, 1.35, false],
    [11, -8, 2.2, 0.85, 1.35, false],
    // Highway roadblocks
    [-5, 44, 2.1, 0.75, 1.2, false],
    [6, 24, 2.1, 0.75, 1.2, false],
    [-6, -34, 2.2, 0.8, 1.3, false],
    [6, -34, 2.2, 0.8, 1.3, false],
  ];
  for (const [ox, oz, hw, hd, oh, isContainer] of tacticalCover) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2, oh, hd * 2),
      isContainer ? containerMat : bunkerMat
    );
    m.position.set(ox, oh * 0.5, oz);
    m.castShadow = true;
    m.receiveShadow = true;
    arenaGroup.add(m);
    obstacles.push({ x: ox, z: oz, halfW: hw, halfD: hd, height: oh, active: true });
  }

  // West Roadside Gas Canopy Landmark (-28, +18)
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(-28, 0, 18);
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(11, 0.7, 9), containerMat);
  canopyRoof.position.y = 4.6;
  canopyRoof.castShadow = true;
  canopyGroup.add(canopyRoof);
  for (const px of [-4.2, 4.2]) {
    for (const pz of [-3.2, 3.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.4, 12), bunkerMat);
      col.position.set(px, 2.2, pz);
      col.castShadow = true;
      canopyGroup.add(col);
      obstacles.push({ x: -28 + px, z: 18 + pz, halfW: 0.45, halfD: 0.45, height: 4.4, active: true });
    }
  }
  arenaGroup.add(canopyGroup);

  // Northern Quarantine Boss Gate Plaza (z = -64)
  const gateTowerMat = new THREE.MeshStandardMaterial({
    color: '#23272E',
    map: tex.concreteAlbedo,
    roughness: 0.86,
    metalness: 0.25,
  });
  for (const gx of [-11, 11]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7.6, 4.2), gateTowerMat);
    tower.position.set(gx, 3.8, -64);
    tower.castShadow = true;
    tower.receiveShadow = true;
    arenaGroup.add(tower);
    obstacles.push({ x: gx, z: -64, halfW: 2.1, halfD: 2.1, height: 7.6, active: true });

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshStandardMaterial({
        color: '#D97706',
        emissive: '#B45309',
        emissiveIntensity: 1.4,
      })
    );
    beacon.position.set(gx, 7.9, -64);
    arenaGroup.add(beacon);
  }
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(26, 1.5, 2.8), poleMat);
  gantry.position.set(0, 6.4, -64);
  gantry.castShadow = true;
  arenaGroup.add(gantry);

  // Armored Boss Blast Barrier blocking the highway gate until the Sector Boss dies
  const gateBarrierMesh = new THREE.Group();
  gateBarrierMesh.position.set(0, 0, -64);
  const blastWall = new THREE.Mesh(
    new THREE.BoxGeometry(17.5, 3.2, 1.1),
    new THREE.MeshStandardMaterial({
      color: '#4E1F1F',
      map: tex.armorGrimeMap,
      roughness: 0.72,
      metalness: 0.45,
    })
  );
  blastWall.position.y = 1.6;
  blastWall.castShadow = true;
  gateBarrierMesh.add(blastWall);
  arenaGroup.add(gateBarrierMesh);

  // Extraction / Next-Section Highway Gate Ring (activates upon defeating the Boss)
  const portalMesh = new THREE.Group();
  portalMesh.position.copy(portalPos);
  const pRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.4, 0.18, 12, 32),
    new THREE.MeshStandardMaterial({
      color: '#D97706',
      emissive: '#B45309',
      emissiveIntensity: 1.4,
      roughness: 0.35,
    })
  );
  pRing.rotation.x = Math.PI / 2;
  pRing.position.y = 0.25;
  portalMesh.add(pRing);
  portalMesh.visible = false;
  arenaGroup.add(portalMesh);

  // World Stone Checkpoint Shrine
  const shrine = new THREE.Group();
  shrine.position.copy(worldStonePos);
  const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 0.35, 10), bunkerMat);
  stoneBase.position.y = 0.175;
  const obelisk = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.6, 0),
    new THREE.MeshStandardMaterial({
      color: '#63222B',
      emissive: '#7F1D1D',
      emissiveIntensity: 0.9,
      roughness: 0.5,
    })
  );
  obelisk.position.y = 1.3;
  shrine.add(stoneBase, obelisk);
  arenaGroup.add(shrine);

  // Destructible Hazard Barrels, Supply Crates, & Mech-Duck Easter Egg
  const destructibleSpecs: OpenWorldBuildResult['destructibleSpecs'] = [];
  const barrelMat = new THREE.MeshStandardMaterial({
    color: '#7A2020',
    map: tex.armorGrimeMap,
    roughness: 0.72,
    metalness: 0.35,
  });
  const barrelSpots: Array<[number, number]> = [
    [-5.5, 48],
    [5.5, 30],
    [-25, 15],
    [14, -4],
    [-12, -20],
    [22, -28],
    [-7, -46],
    [7, -46],
    [0, -54],
  ];
  for (const [bx, bz] of barrelSpots) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 1.18, 14), barrelMat);
    m.position.set(bx, 0.59, bz);
    m.castShadow = true;
    m.receiveShadow = true;
    arenaGroup.add(m);
    destructibleSpecs.push({ kind: 'barrel', x: bx, z: bz, radius: 0.62, hp: 26, mesh: m });
  }

  const crateMat = new THREE.MeshStandardMaterial({
    color: '#3D4D3B',
    map: tex.fabricAlbedo,
    roughness: 0.84,
    metalness: 0.12,
  });
  for (const [cx, cz] of [
    [-16, 42],
    [18, 22],
    [-33, 21],
    [26, -8],
    [-16, -42],
    [16, -42],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), crateMat);
    m.position.set(cx, 0.475, cz);
    m.castShadow = true;
    arenaGroup.add(m);
    destructibleSpecs.push({ kind: 'crate', x: cx, z: cz, radius: 0.7, hp: 34, mesh: m });
  }

  const duck = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#A38328', roughness: 0.45, metalness: 0.55 })
  );
  duck.position.set(42, 0.28, -42);
  arenaGroup.add(duck);
  destructibleSpecs.push({ kind: 'duck', x: 42, z: -42, radius: 0.55, hp: 10, mesh: duck });

  const interactableSpecs: OpenWorldBuildResult['interactableSpecs'] = [
    { kind: 'steam_valve', label: 'Pressurized Steam Valve', x: -5, z: -22, dirX: 0, dirZ: 1 },
    { kind: 'electric_panel', label: 'High-Voltage Panel', x: 5, z: -22, dirX: 0, dirZ: 1 },
    { kind: 'med_cabinet', label: 'Roadside Med Cabinet', x: -28, z: 14, dirX: 1, dirZ: 0 },
    { kind: 'ammo_crate', label: 'Salvage Yard Ammo Crate', x: 25, z: -18, dirX: -1, dirZ: 0 },
    floorNum === 1
      ? { kind: 'secret_shrine', label: 'Distress Radio Tower', x: -48, z: -32, dirX: 0, dirZ: 1, secretId: 'orion_orbital' }
      : { kind: 'secret_shrine', label: 'Void Obelisk', x: -48, z: -32, dirX: 0, dirZ: 1, secretId: 'zeke_grav' },
    floorNum === 1
      ? { kind: 'secret_shrine', label: 'Forged Katana Shrine', x: 48, z: 32, dirX: 0, dirZ: -1, secretId: 'kuro_ronin' }
      : { kind: 'secret_shrine', label: 'Crimson Blood Altar', x: 48, z: 32, dirX: 0, dirZ: -1, secretId: 'crimson_vamp' },
  ];

  const radarLandmarks: Array<{ x: number; z: number; kind: 'shrine' | 'supply' }> = [
    { x: worldStonePos.x, z: worldStonePos.z, kind: 'shrine' },
    { x: -28, z: 14, kind: 'supply' },
    { x: 25, z: -18, kind: 'supply' },
  ];

  return {
    worldStonePos,
    portalPos,
    portalMesh,
    gateBarrierMesh,
    radarLandmarks,
    destructibleSpecs,
    interactableSpecs,
  };
}
