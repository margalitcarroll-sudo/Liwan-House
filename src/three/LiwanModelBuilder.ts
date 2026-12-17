import * as THREE from 'three';
import { ArchStyle, LiwanConfig, PartId, ToggleableElementId } from '../types/liwan';
import {
  createBaladiTileTexture,
  createContactShadowTexture,
  createCourtyardPavingTextureSet,
  createMashrabiyaTexture,
  createPlasterTexture,
  createRoofTileTextureSet,
  createRugTexture,
  createStoneTextureSet,
} from './proceduralTextures';

export interface LayerGroupEntry {
  partId: PartId;
  group: THREE.Group;
  explodeOffset: THREE.Vector3;
}

const _waterDummy = new THREE.Object3D();

export interface ClippableMaterialEntry {
  mat: THREE.Material;
  defaultSide: THREE.Side;
}

export interface BuiltLiwanModel {
  root: THREE.Group;
  layers: LayerGroupEntry[];
  visibilityGroups: Record<ToggleableElementId, THREE.Object3D[]>;
  airflowGroup: THREE.Group;
  interiorLights: THREE.PointLight[];
  selectableMeshes: THREE.Object3D[];
  clippableMaterials: ClippableMaterialEntry[];
  bounds: {
    halfW: number;
    halfD: number;
    maxY: number;
    hasCourtyard: boolean;
  };
  updateWater: (elapsedSec: number) => void;
  dispose: () => void;
}

function tagPart(obj: THREE.Object3D, partId: PartId, selectableMeshes: THREE.Object3D[]) {
  obj.traverse((child) => {
    child.userData.partId = partId;
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      selectableMeshes.push(child);
    }
  });
}

function createArchWallShape(
  width: number,
  height: number,
  archWidth: number,
  archBaseY: number,
  archTopY: number,
  archStyle: ArchStyle
): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const ahw = archWidth / 2;
  const safeTopY = Math.min(height - 0.35, archTopY);
  const safeBaseY = Math.min(safeTopY - 0.35, archBaseY);

  const hole = new THREE.Path();
  hole.moveTo(-ahw, 0);
  hole.lineTo(-ahw, safeBaseY);

  if (archStyle === 'pointed') {
    hole.quadraticCurveTo(-ahw * 0.85, safeTopY * 0.9, 0, safeTopY);
    hole.quadraticCurveTo(ahw * 0.85, safeTopY * 0.9, ahw, safeBaseY);
  } else {
    const cp = ahw * 0.552;
    hole.bezierCurveTo(-ahw, safeBaseY + (safeTopY - safeBaseY) * 0.55, -cp, safeTopY, 0, safeTopY);
    hole.bezierCurveTo(cp, safeTopY, ahw, safeBaseY + (safeTopY - safeBaseY) * 0.55, ahw, safeBaseY);
  }

  hole.lineTo(ahw, 0);
  hole.closePath();
  shape.holes.push(hole);
  return shape;
}

function createTripleArchFacadeGeometry(
  totalWidth: number,
  height: number,
  depth: number,
  archStyle: ArchStyle,
  isUpperBalcony: boolean
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = totalWidth / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const baySpan = (totalWidth - 0.65) / 3;
  const archW = baySpan * 0.82;
  const archTopY = Math.min(height - 0.45, height * 0.78);
  const archBaseY = Math.min(archTopY - 0.45, height * 0.46);

  for (let i = -1; i <= 1; i++) {
    const cx = i * baySpan;
    const ahw = archW / 2;
    const hole = new THREE.Path();
    const bottomY = i === 0 ? 0.0 : isUpperBalcony ? 0.58 : 0.72;
    hole.moveTo(cx - ahw, bottomY);
    hole.lineTo(cx - ahw, archBaseY);

    if (archStyle === 'pointed' || archStyle === 'triple') {
      hole.quadraticCurveTo(cx - ahw * 0.82, archTopY * 0.92, cx, archTopY);
      hole.quadraticCurveTo(cx + ahw * 0.82, archTopY * 0.92, cx + ahw, archBaseY);
    } else {
      const cp = ahw * 0.552;
      hole.bezierCurveTo(cx - ahw, archBaseY + (archTopY - archBaseY) * 0.58, cx - cp, archTopY, cx, archTopY);
      hole.bezierCurveTo(cx + cp, archTopY, cx + ahw, archBaseY + (archTopY - archBaseY) * 0.58, cx + ahw, archBaseY);
    }

    hole.lineTo(cx + ahw, bottomY);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 18,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function createCrossVaultGeometry(width: number, depth: number, rise: number, segs = 18): THREE.BufferGeometry {
  const rx = width / 2;
  const rz = depth / 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const gridCount = segs + 1;

  for (let iz = 0; iz <= segs; iz++) {
    const vz = (iz / segs) * 2 - 1;
    for (let ix = 0; ix <= segs; ix++) {
      const vx = (ix / segs) * 2 - 1;
      const y1 = Math.sqrt(Math.max(0, 1 - vx * vx));
      const y2 = Math.sqrt(Math.max(0, 1 - vz * vz));
      const y = Math.max(y1, y2) * rise;
      positions.push(vx * rx, y, vz * rz);
      uvs.push(ix / segs, iz / segs);
    }
  }

  const topOffset = gridCount * gridCount;
  const topY = rise + 0.16;
  for (let iz = 0; iz <= segs; iz++) {
    const vz = (iz / segs) * 2 - 1;
    for (let ix = 0; ix <= segs; ix++) {
      const vx = (ix / segs) * 2 - 1;
      positions.push(vx * rx, topY, vz * rz);
      uvs.push(ix / segs, iz / segs);
    }
  }

  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iz * gridCount + ix;
      const b = a + 1;
      const c = a + gridCount;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = topOffset + iz * gridCount + ix;
      const b = a + 1;
      const c = a + gridCount;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  for (let i = 0; i < segs; i++) {
    const b0 = i;
    const b1 = i + 1;
    const t0 = topOffset + i;
    const t1 = topOffset + i + 1;
    indices.push(b0, t0, b1, b1, t0, t1);

    const sb0 = segs * gridCount + i;
    const sb1 = sb0 + 1;
    const st0 = topOffset + sb0;
    const st1 = topOffset + sb1;
    indices.push(sb0, sb1, st0, sb1, st1, st0);

    const wb0 = i * gridCount;
    const wb1 = (i + 1) * gridCount;
    const wt0 = topOffset + wb0;
    const wt1 = topOffset + wb1;
    indices.push(wb0, wb1, wt0, wb1, wt1, wt0);

    const eb0 = i * gridCount + segs;
    const eb1 = (i + 1) * gridCount + segs;
    const et0 = topOffset + eb0;
    const et1 = topOffset + eb1;
    indices.push(eb0, et0, eb1, eb1, et0, et1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createRealisticOliveTreeGroup(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const tree = new THREE.Group();

  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x564433,
    roughness: 0.94,
    metalness: 0.02,
  });
  const leafPalette = [
    new THREE.MeshStandardMaterial({ color: 0x546944, roughness: 0.86, metalness: 0.01 }),
    new THREE.MeshStandardMaterial({ color: 0x6b7f58, roughness: 0.82, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: 0x7e926c, roughness: 0.8, metalness: 0.02 }),
  ];
  disposables.push(barkMat, ...leafPalette);

  const rootGeo = new THREE.CylinderGeometry(0.18, 0.36, 0.48, 8);
  disposables.push(rootGeo);
  const rootMesh = new THREE.Mesh(rootGeo, barkMat);
  rootMesh.position.y = 0.24;
  tree.add(rootMesh);

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.4, 0),
    new THREE.Vector3(0.08, 0.95, 0.04),
    new THREE.Vector3(-0.04, 1.55, -0.02),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 10, 0.14, 8, false);
  disposables.push(trunkGeo);
  tree.add(new THREE.Mesh(trunkGeo, barkMat));

  const branchConfigs = [
    { end: [0.68, 2.25, 0.38], mid: [0.3, 1.85, 0.16], r: 0.075 },
    { end: [-0.62, 2.2, -0.32], mid: [-0.28, 1.82, -0.14], r: 0.07 },
    { end: [0.22, 2.35, -0.58], mid: [0.12, 1.95, -0.26], r: 0.065 },
    { end: [-0.18, 2.4, 0.56], mid: [-0.1, 1.96, 0.25], r: 0.065 },
  ];

  const leafGeo = new THREE.IcosahedronGeometry(1, 1);
  disposables.push(leafGeo);

  branchConfigs.forEach((b, idx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, 1.48, 0),
      new THREE.Vector3(...b.mid),
      new THREE.Vector3(...b.end),
    ]);
    const bGeo = new THREE.TubeGeometry(curve, 8, b.r, 6, false);
    disposables.push(bGeo);
    tree.add(new THREE.Mesh(bGeo, barkMat));

    for (let k = 0; k < 3; k++) {
      const mat = leafPalette[(idx + k) % leafPalette.length];
      const cluster = new THREE.Mesh(leafGeo, mat);
      const sx = 0.42 + ((idx + k) % 3) * 0.11;
      cluster.scale.set(sx * 1.2, sx * 0.72, sx * 1.1);
      cluster.position.set(
        b.end[0] + (k - 1) * 0.28,
        b.end[1] + 0.18 + (k % 2) * 0.16,
        b.end[2] + (k === 1 ? 0.22 : -0.16)
      );
      cluster.rotation.set(k * 0.4, idx * 0.7, 0);
      tree.add(cluster);
    }
  });

  const crownTop = new THREE.Mesh(leafGeo, leafPalette[2]);
  crownTop.scale.set(0.75, 0.48, 0.7);
  crownTop.position.set(0, 2.8, 0);
  tree.add(crownTop);

  return tree;
}

function createCitrusPlanterGroup(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const grp = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0x9f5235, roughness: 0.86, metalness: 0.02 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x56412d, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f6435, roughness: 0.72, metalness: 0.02 });
  const fruitMat = new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.45, metalness: 0.04 });
  disposables.push(potMat, stemMat, leafMat, fruitMat);

  const potGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.44, 12);
  const rimGeo = new THREE.TorusGeometry(0.32, 0.035, 8, 16);
  const stemGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.75, 6);
  const leafGeo = new THREE.IcosahedronGeometry(0.42, 1);
  const fruitGeo = new THREE.SphereGeometry(0.055, 8, 8);
  disposables.push(potGeo, rimGeo, stemGeo, leafGeo, fruitGeo);

  const pot = new THREE.Mesh(potGeo, potMat);
  pot.position.y = 0.22;
  const rim = new THREE.Mesh(rimGeo, potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.43;
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.position.y = 0.72;
  grp.add(pot, rim, stem);

  const crown = new THREE.Mesh(leafGeo, leafMat);
  crown.scale.set(1.05, 0.95, 1.05);
  crown.position.y = 1.25;
  const crownB = new THREE.Mesh(leafGeo, leafMat);
  crownB.scale.set(0.75, 0.7, 0.75);
  crownB.position.set(0.18, 1.45, -0.12);
  grp.add(crown, crownB);

  [
    [0.24, 1.22, 0.28],
    [-0.25, 1.32, 0.2],
    [0.14, 1.48, -0.22],
    [-0.18, 1.12, -0.26],
  ].forEach(([fx, fy, fz]) => {
    const orange = new THREE.Mesh(fruitGeo, fruitMat);
    orange.position.set(fx, fy, fz);
    grp.add(orange);
  });

  return grp;
}

export function buildLiwanModel(
  config: LiwanConfig,
  maxAnisotropy: number,
  sectionPlane?: THREE.Plane
): BuiltLiwanModel {
  const root = new THREE.Group();
  const layers: LayerGroupEntry[] = [];
  const selectableMeshes: THREE.Object3D[] = [];
  const interiorLights: THREE.PointLight[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const visibilityGroups: Record<ToggleableElementId, THREE.Object3D[]> = {
    roof: [],
    vaults: [],
    side_walls: [],
    facade: [],
    courtyard_walls: [],
    vegetation: [],
    fountain: [],
  };

  const baysDeep = config.roomsCount / 2;
  const bayDepth = 3.5;
  const liwanWidth = 4.4;
  const sideRoomWidth = 3.8;
  const totalWidth = liwanWidth + sideRoomWidth * 2;
  const totalDepth = baysDeep * bayDepth;
  const halfW = totalWidth / 2;
  const halfD = totalDepth / 2;
  const plinthH = 0.52;

  // Vertical story geometry — flush alignment with zero gaps above walls!
  const wallH = config.vaultHeight - 0.85; // Springing height of cross-vaults
  const vaultRise = 0.95;
  const storyH = wallH + vaultRise + 0.22; // Walls rise cleanly to meet vault extrados & roof slab!
  const interStorySlabH = 0.26;
  const wt = config.wallThickness;

  // Textures & PBR Materials
  const stoneSet = createStoneTextureSet(config.stoneFinish, maxAnisotropy);
  const pavingSet = createCourtyardPavingTextureSet(maxAnisotropy);
  const roofTileSet = createRoofTileTextureSet(maxAnisotropy);
  const plasterTex = createPlasterTexture(maxAnisotropy);
  const tileTex = createBaladiTileTexture(maxAnisotropy);
  const rugTex = createRugTexture(maxAnisotropy);
  const mashrabiyaTex = createMashrabiyaTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  disposables.push(
    stoneSet.map,
    stoneSet.bumpMap,
    pavingSet.map,
    pavingSet.bumpMap,
    roofTileSet.map,
    roofTileSet.bumpMap,
    plasterTex,
    tileTex,
    rugTex,
    mashrabiyaTex,
    shadowTex
  );

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bumpMap,
    bumpScale: 0.045,
    roughness: 0.84,
    metalness: 0.03,
    transparent: config.cutaway,
    opacity: config.cutaway ? 0.45 : 1.0,
  });
  const solidStoneMat = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bumpMap,
    bumpScale: 0.048,
    roughness: 0.82,
    metalness: 0.04,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: config.stoneFinish === 'galilee' ? 0xebe3d3 : 0xe4d5ba,
    bumpMap: stoneSet.bumpMap,
    bumpScale: 0.02,
    roughness: 0.68,
    metalness: 0.05,
  });
  const marbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4efe6,
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: plasterTex,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const floorTileMat = new THREE.MeshStandardMaterial({
    map: tileTex,
    roughness: 0.34,
    metalness: 0.05,
  });
  const rugMat = new THREE.MeshStandardMaterial({
    map: rugTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  const pavingMat = new THREE.MeshStandardMaterial({
    map: pavingSet.map,
    bumpMap: pavingSet.bumpMap,
    bumpScale: 0.035,
    roughness: 0.86,
    metalness: 0.02,
  });
  const mashrabiyaMat = new THREE.MeshStandardMaterial({
    map: mashrabiyaTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const shutterWoodMat = new THREE.MeshStandardMaterial({
    color: 0x4b5c4d,
    roughness: 0.74,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x222528,
    roughness: 0.38,
    metalness: 0.84,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc59b48,
    roughness: 0.28,
    metalness: 0.88,
  });
  const clayMat = new THREE.MeshStandardMaterial({
    color: 0xb36446,
    roughness: 0.78,
    metalness: 0.02,
  });
  const diwanMat = new THREE.MeshStandardMaterial({
    color: 0x7e2424,
    roughness: 0.9,
    metalness: 0.02,
  });
  const roofTerracottaMat = new THREE.MeshStandardMaterial({
    map: roofTileSet.map,
    bumpMap: roofTileSet.bumpMap,
    bumpScale: 0.04,
    roughness: 0.7,
    metalness: 0.04,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2e8ca3,
    roughness: 0.05,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.84,
  });
  const waterJetMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbeff7,
    emissive: 0x67c3d9,
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const dropletMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f9fd,
    emissive: 0x8ad8ea,
    emissiveIntensity: 0.25,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd596,
    emissive: 0xffa947,
    emissiveIntensity: config.sunHour >= 17 || config.sunHour <= 7.5 ? 1.25 : 0.12,
    roughness: 0.5,
  });

  disposables.push(
    stoneMat,
    solidStoneMat,
    trimStoneMat,
    marbleMat,
    plasterMat,
    floorTileMat,
    rugMat,
    pavingMat,
    mashrabiyaMat,
    shutterWoodMat,
    ironMat,
    brassMat,
    clayMat,
    diwanMat,
    roofTerracottaMat,
    waterMat,
    waterJetMat,
    dropletMat,
    windowGlowMat
  );

  // Soft contact shadow plane
  const contactPlaneGeo = new THREE.PlaneGeometry(totalWidth + 14, totalDepth + 16);
  const contactPlaneMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  disposables.push(contactPlaneGeo, contactPlaneMat);
  const contactPlane = new THREE.Mesh(contactPlaneGeo, contactPlaneMat);
  contactPlane.rotation.x = -Math.PI / 2;
  contactPlane.position.set(0, 0.01, config.hasCourtyard ? 2.4 : 0);
  root.add(contactPlane);

  // ============================================================================
  // LAYER 1: FOUNDATION, PLINTH & EXTERIOR STAIRCASE (if 2 stories)
  // ============================================================================
  const foundationGroup = new THREE.Group();
  const plinthGeo = new THREE.BoxGeometry(totalWidth + 0.55, plinthH, totalDepth + 0.55);
  const plinthCapGeo = new THREE.BoxGeometry(totalWidth + 0.68, 0.1, totalDepth + 0.68);
  disposables.push(plinthGeo, plinthCapGeo);
  const plinthMesh = new THREE.Mesh(plinthGeo, solidStoneMat);
  plinthMesh.position.set(0, plinthH / 2 - 0.02, 0);
  const plinthCap = new THREE.Mesh(plinthCapGeo, trimStoneMat);
  plinthCap.position.set(0, plinthH - 0.03, 0);
  foundationGroup.add(plinthMesh, plinthCap);

  // Carved stone entrance steps ascending from Courtyard up to Ground Liwan threshold
  for (let s = 0; s < 3; s++) {
    const stepW = 3.4 - s * 0.28; // Widest at bottom (courtyard side), narrowing toward doorway
    const stepTopH = ((s + 1) / 3) * plinthH;
    const stepGeo = new THREE.BoxGeometry(stepW, stepTopH, 0.44);
    disposables.push(stepGeo);
    const step = new THREE.Mesh(stepGeo, trimStoneMat);
    step.position.set(0, stepTopH / 2 - 0.01, halfD + 0.3 + (2 - s) * 0.38);
    foundationGroup.add(step);
  }

  // Exterior Stone Staircase along right flank leading to Upper Story when storiesCount === 2
  if (config.storiesCount === 2) {
    const story2FloorY = plinthH + 0.075 + storyH + interStorySlabH;
    const stairSteps = 14;
    const stairRise = (story2FloorY - 0.16) / stairSteps;
    const stairStartZ = halfD + 0.2;
    const stairEndZ = -halfD + 1.4;
    const stepRun = (stairStartZ - stairEndZ) / stairSteps;
    const stairX = halfW + 0.65;

    const stairStepGeo = new THREE.BoxGeometry(1.15, stairRise, stepRun + 0.06);
    const stairRailPostGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.85, 6);
    disposables.push(stairStepGeo, stairRailPostGeo);

    for (let st = 0; st < stairSteps; st++) {
      const sz = stairStartZ - st * stepRun;
      const sy = 0.16 + st * stairRise + stairRise / 2;
      // Solid stone under-step support block
      const underGeo = new THREE.BoxGeometry(1.12, sy, stepRun + 0.02);
      disposables.push(underGeo);
      const underBlock = new THREE.Mesh(underGeo, solidStoneMat);
      underBlock.position.set(stairX, sy / 2 + 0.08, sz);
      foundationGroup.add(underBlock);

      const tread = new THREE.Mesh(stairStepGeo, trimStoneMat);
      tread.position.set(stairX, sy, sz);
      foundationGroup.add(tread);

      if (st % 2 === 0) {
        const post = new THREE.Mesh(stairRailPostGeo, ironMat);
        post.position.set(stairX + 0.52, sy + 0.44, sz);
        foundationGroup.add(post);
      }
    }

    // Upper landing platform connecting exterior stair to Story 2 right wing
    const landingGeo = new THREE.BoxGeometry(1.3, 0.24, 1.5);
    disposables.push(landingGeo);
    const landing = new THREE.Mesh(landingGeo, trimStoneMat);
    landing.position.set(stairX, story2FloorY - 0.12, stairEndZ - 0.75);
    foundationGroup.add(landing);
  }

  tagPart(foundationGroup, 'foundation', selectableMeshes);
  root.add(foundationGroup);
  layers.push({
    partId: 'foundation',
    group: foundationGroup,
    explodeOffset: new THREE.Vector3(0, -1.6, 0),
  });

  // ============================================================================
  // LAYER 2: FLOOR TILES & INTER-STORY BELT / BALCONY SLAB
  // ============================================================================
  const floorGroup = new THREE.Group();
  const floorGeo = new THREE.BoxGeometry(totalWidth - wt * 0.4, 0.06, totalDepth - wt * 0.4);
  const rugGeo = new THREE.BoxGeometry(2.7, 0.025, Math.min(3.4, totalDepth - 1.5));
  disposables.push(floorGeo, rugGeo);

  for (let sIdx = 0; sIdx < config.storiesCount; sIdx++) {
    const sFloorBaseY = plinthH + 0.045 + sIdx * (storyH + interStorySlabH);
    const floorMesh = new THREE.Mesh(floorGeo, floorTileMat);
    floorMesh.position.set(0, sFloorBaseY, 0);
    const rugMesh = new THREE.Mesh(rugGeo, rugMat);
    rugMesh.position.set(0, sFloorBaseY + 0.043, -0.35);
    floorGroup.add(floorMesh, rugMesh);

    if (sIdx === 1) {
      // Inter-story structural stone slab + perimeter molded belt course + cantilevered Mandaloun balcony
      const beltSlabGeo = new THREE.BoxGeometry(totalWidth + 0.36, interStorySlabH, totalDepth + 0.36);
      const balconySlabGeo = new THREE.BoxGeometry(liwanWidth + 0.8, 0.2, 1.25);
      const corbelGeo = new THREE.BoxGeometry(0.24, 0.34, 0.85);
      const balRailTopGeo = new THREE.BoxGeometry(liwanWidth + 0.72, 0.05, 0.06);
      const balRailSideGeo = new THREE.BoxGeometry(0.06, 0.05, 1.22);
      const balPostGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.88, 6);
      disposables.push(beltSlabGeo, balconySlabGeo, corbelGeo, balRailTopGeo, balRailSideGeo, balPostGeo);

      const beltSlab = new THREE.Mesh(beltSlabGeo, trimStoneMat);
      beltSlab.position.set(0, sFloorBaseY - interStorySlabH / 2 - 0.01, 0);
      floorGroup.add(beltSlab);

      const balconyZ = halfD + 0.6;
      const balconyY = sFloorBaseY - 0.08;
      const balcony = new THREE.Mesh(balconySlabGeo, trimStoneMat);
      balcony.position.set(0, balconyY, balconyZ);
      floorGroup.add(balcony);

      [-1.8, -0.6, 0.6, 1.8].forEach((cx) => {
        const corbel = new THREE.Mesh(corbelGeo, solidStoneMat);
        corbel.position.set(cx, balconyY - 0.24, halfD + 0.36);
        floorGroup.add(corbel);
      });

      const railFront = new THREE.Mesh(balRailTopGeo, ironMat);
      railFront.position.set(0, balconyY + 0.96, balconyZ + 0.56);
      const railLeft = new THREE.Mesh(balRailSideGeo, ironMat);
      railLeft.position.set(-(liwanWidth + 0.72) / 2, balconyY + 0.96, balconyZ);
      const railRight = new THREE.Mesh(balRailSideGeo, ironMat);
      railRight.position.set((liwanWidth + 0.72) / 2, balconyY + 0.96, balconyZ);
      floorGroup.add(railFront, railLeft, railRight);

      for (let bx = -2.2; bx <= 2.21; bx += 0.36) {
        const post = new THREE.Mesh(balPostGeo, ironMat);
        post.position.set(bx, balconyY + 0.52, balconyZ + 0.56);
        floorGroup.add(post);
      }
    }
  }

  tagPart(floorGroup, 'floor', selectableMeshes);
  root.add(floorGroup);
  layers.push({
    partId: 'floor',
    group: floorGroup,
    explodeOffset: new THREE.Vector3(0, -0.5, 0),
  });

  // ============================================================================
  // LAYER 3: CENTRAL LIWAN CORE & FRONT ARCADE FACADE (Per Story)
  // ============================================================================
  const liwanGroup = new THREE.Group();
  const facadeSubGroup = new THREE.Group();

  const jarPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.24, 0.25),
    new THREE.Vector2(0.18, 0.48),
    new THREE.Vector2(0.09, 0.58),
    new THREE.Vector2(0.12, 0.66),
  ];
  const jarGeo = new THREE.LatheGeometry(jarPts, 14);
  const backWallGeo = new THREE.BoxGeometry(liwanWidth + 0.4, storyH, wt * 0.85);
  const clerestoryGeo = new THREE.BoxGeometry(0.65, 0.72, wt * 0.92);
  const diwanBaseGeo = new THREE.BoxGeometry(liwanWidth - 0.5, 0.42, 0.88);
  const cushionGeo = new THREE.BoxGeometry(liwanWidth - 0.6, 0.14, 0.78);
  const bolsterGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.62, 10);
  const rodGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.15, 6);
  const lanternBodyGeo = new THREE.CylinderGeometry(0.16, 0.12, 0.36, 8);
  const lanternCapGeo = new THREE.ConeGeometry(0.2, 0.16, 8);
  disposables.push(
    jarGeo,
    backWallGeo,
    clerestoryGeo,
    diwanBaseGeo,
    cushionGeo,
    bolsterGeo,
    rodGeo,
    lanternBodyGeo,
    lanternCapGeo
  );

  for (let sIdx = 0; sIdx < config.storiesCount; sIdx++) {
    const floorTopY = plinthH + 0.075 + sIdx * (storyH + interStorySlabH);
    const isUpper = sIdx === 1;

    // Front Liwan Facade (+Z) — full storyH so zero gap above arches!
    if (config.archStyle === 'triple') {
      const facadeGeo = createTripleArchFacadeGeometry(liwanWidth + 0.4, storyH, wt * 0.72, 'triple', isUpper);
      const corniceGeo = new THREE.BoxGeometry(liwanWidth + 0.6, 0.14, wt * 0.88);
      disposables.push(facadeGeo, corniceGeo);

      const facadeMesh = new THREE.Mesh(facadeGeo, solidStoneMat);
      facadeMesh.position.set(0, floorTopY, halfD - wt * 0.36);
      facadeSubGroup.add(facadeMesh);

      const cornice = new THREE.Mesh(corniceGeo, trimStoneMat);
      cornice.position.set(0, floorTopY + storyH - 0.07, halfD - wt * 0.36);
      facadeSubGroup.add(cornice);

      const baySpan = (liwanWidth + 0.4 - 0.65) / 3;
      const colH = storyH * 0.46;
      const colGeo = new THREE.CylinderGeometry(0.11, 0.13, colH - 0.3, 18);
      const capGeo = new THREE.CylinderGeometry(0.22, 0.12, 0.24, 8);
      const abacusGeo = new THREE.BoxGeometry(0.42, 0.08, 0.42);
      const baseGeo = new THREE.BoxGeometry(0.34, 0.16, 0.34);
      disposables.push(colGeo, capGeo, abacusGeo, baseGeo);

      [-0.5, 0.5].forEach((mult) => {
        const colX = mult * baySpan;
        const colBase = new THREE.Mesh(baseGeo, trimStoneMat);
        colBase.position.set(colX, floorTopY + 0.08, halfD - wt * 0.36);

        const colShaft = new THREE.Mesh(colGeo, marbleMat);
        colShaft.position.set(colX, floorTopY + 0.16 + (colH - 0.3) / 2, halfD - wt * 0.36);

        const colCap = new THREE.Mesh(capGeo, trimStoneMat);
        colCap.position.set(colX, floorTopY + colH - 0.08, halfD - wt * 0.36);

        const abacus = new THREE.Mesh(abacusGeo, trimStoneMat);
        abacus.position.set(colX, floorTopY + colH + 0.06, halfD - wt * 0.36);

        facadeSubGroup.add(colBase, colShaft, colCap, abacus);
      });

      const railTopGeo = new THREE.BoxGeometry(baySpan * 0.82, 0.045, 0.05);
      const balusterGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.72, 6);
      disposables.push(railTopGeo, balusterGeo);
      [-1, 1].forEach((side) => {
        const rx = side * baySpan;
        const rail = new THREE.Mesh(railTopGeo, ironMat);
        rail.position.set(rx, floorTopY + (isUpper ? 0.98 : 1.12), halfD - wt * 0.36);
        facadeSubGroup.add(rail);
        for (let b = -2; b <= 2; b++) {
          const bal = new THREE.Mesh(balusterGeo, ironMat);
          bal.position.set(rx + b * 0.2, floorTopY + (isUpper ? 0.62 : 0.76), halfD - wt * 0.36);
          facadeSubGroup.add(bal);
        }
      });
    } else {
      const archW = liwanWidth * 0.78;
      const wallShape = createArchWallShape(
        liwanWidth + 0.4,
        storyH,
        archW,
        storyH * 0.4,
        storyH * 0.8,
        config.archStyle
      );
      const facadeGeo = new THREE.ExtrudeGeometry(wallShape, {
        depth: wt * 0.8,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.025,
        bevelSegments: 2,
        curveSegments: 20,
      });
      facadeGeo.translate(0, 0, -(wt * 0.4));
      const keyGeo = new THREE.BoxGeometry(0.26, 0.36, wt * 0.9);
      disposables.push(facadeGeo, keyGeo);

      const facadeMesh = new THREE.Mesh(facadeGeo, solidStoneMat);
      facadeMesh.position.set(0, floorTopY, halfD - wt * 0.4);
      const keystone = new THREE.Mesh(keyGeo, trimStoneMat);
      keystone.position.set(0, floorTopY + storyH * 0.82, halfD - wt * 0.4);
      facadeSubGroup.add(facadeMesh, keystone);
    }

    // Back wall of Liwan (-Z) — full storyH!
    const backWall = new THREE.Mesh(backWallGeo, stoneMat);
    backWall.position.set(0, floorTopY + storyH / 2, -halfD + wt * 0.425);
    liwanGroup.add(backWall);

    [-1.05, 1.05].forEach((wx) => {
      const win = new THREE.Mesh(clerestoryGeo, mashrabiyaMat);
      win.position.set(wx, floorTopY + wallH * 0.82, -halfD + wt * 0.425);
      liwanGroup.add(win);
    });

    // Diwan bench & cushions
    const diwanBase = new THREE.Mesh(diwanBaseGeo, trimStoneMat);
    diwanBase.position.set(0, floorTopY + 0.21, -halfD + wt + 0.45);
    const cushion = new THREE.Mesh(cushionGeo, diwanMat);
    cushion.position.set(0, floorTopY + 0.49, -halfD + wt + 0.45);
    liwanGroup.add(diwanBase, cushion);

    [-1.4, 1.4].forEach((bx) => {
      const bolster = new THREE.Mesh(bolsterGeo, diwanMat);
      bolster.rotation.x = Math.PI / 2;
      bolster.position.set(bx, floorTopY + 0.62, -halfD + wt + 0.45);
      liwanGroup.add(bolster);
    });

    const jar = new THREE.Mesh(jarGeo, clayMat);
    jar.position.set(1.65, floorTopY, -halfD + wt + 1.25);
    liwanGroup.add(jar);

    // Hanging Lantern
    const lanternTopY = floorTopY + wallH + vaultRise * 0.55;
    const rod = new THREE.Mesh(rodGeo, ironMat);
    rod.position.set(0, lanternTopY - 0.58, 0);
    const lBody = new THREE.Mesh(lanternBodyGeo, windowGlowMat);
    lBody.position.set(0, lanternTopY - 1.28, 0);
    const lCap = new THREE.Mesh(lanternCapGeo, brassMat);
    lCap.position.set(0, lanternTopY - 1.04, 0);
    liwanGroup.add(rod, lBody, lCap);

    const liwanLight = new THREE.PointLight(0xffb55a, config.sunHour >= 17 || config.sunHour <= 7.5 ? 6.5 : 1.2, 12, 1.8);
    liwanLight.position.set(0, lanternTopY - 1.32, 0);
    liwanGroup.add(liwanLight);
    interiorLights.push(liwanLight);
  }

  liwanGroup.add(facadeSubGroup);
  visibilityGroups.facade.push(facadeSubGroup);

  tagPart(liwanGroup, 'liwan_core', selectableMeshes);
  root.add(liwanGroup);
  layers.push({
    partId: 'liwan_core',
    group: liwanGroup,
    explodeOffset: new THREE.Vector3(0, 0.6, 2.2),
  });

  // ============================================================================
  // LAYER 4: FLANKING SIDE ROOMS (Full storyH so ZERO gaps above walls!)
  // ============================================================================
  const sideRoomsGroup = new THREE.Group();
  const sideWallsSubGroup = new THREE.Group();

  const endWallGeo = new THREE.BoxGeometry(sideRoomWidth, storyH, wt);
  const outerLongWallGeo = new THREE.BoxGeometry(wt, storyH, totalDepth);
  const corniceWingGeo = new THREE.BoxGeometry(sideRoomWidth + 0.16, 0.14, wt + 0.18);
  const frontWinGeo = new THREE.BoxGeometry(1.12, 1.48, wt + 0.08);
  const glowWinGeo = new THREE.BoxGeometry(0.92, 1.28, wt + 0.02);
  const sillGeo = new THREE.BoxGeometry(1.36, 0.1, wt + 0.24);
  const hoodGeo = new THREE.BoxGeometry(1.38, 0.14, wt + 0.2);
  const shutterGeo = new THREE.BoxGeometry(0.36, 1.42, 0.06);
  const sideWinGeo = new THREE.BoxGeometry(wt + 0.08, 1.32, 1.08);
  const sideSillGeo = new THREE.BoxGeometry(wt + 0.22, 0.1, 1.28);
  disposables.push(
    endWallGeo,
    outerLongWallGeo,
    corniceWingGeo,
    frontWinGeo,
    glowWinGeo,
    sillGeo,
    hoodGeo,
    shutterGeo,
    sideWinGeo,
    sideSillGeo
  );

  for (let sIdx = 0; sIdx < config.storiesCount; sIdx++) {
    const floorTopY = plinthH + 0.075 + sIdx * (storyH + interStorySlabH);

    [-1, 1].forEach((sideSign) => {
      const wingCenterX = sideSign * (liwanWidth / 2 + sideRoomWidth / 2);
      const outerX = sideSign * (halfW - wt / 2);
      const innerX = sideSign * (liwanWidth / 2);

      const frontEnd = new THREE.Mesh(endWallGeo, stoneMat);
      frontEnd.position.set(wingCenterX, floorTopY + storyH / 2, halfD - wt / 2);
      const backEnd = new THREE.Mesh(endWallGeo, stoneMat);
      backEnd.position.set(wingCenterX, floorTopY + storyH / 2, -halfD + wt / 2);
      const outerWall = new THREE.Mesh(outerLongWallGeo, stoneMat);
      outerWall.position.set(outerX, floorTopY + storyH / 2, 0);
      const fCornice = new THREE.Mesh(corniceWingGeo, trimStoneMat);
      fCornice.position.set(wingCenterX, floorTopY + storyH - 0.05, halfD - wt / 2);
      sideWallsSubGroup.add(frontEnd, backEnd, outerWall, fCornice);

      const fWin = new THREE.Mesh(frontWinGeo, mashrabiyaMat);
      fWin.position.set(wingCenterX, floorTopY + 1.55, halfD - wt / 2);
      const fGlow = new THREE.Mesh(glowWinGeo, windowGlowMat);
      fGlow.position.set(wingCenterX, floorTopY + 1.55, halfD - wt / 2 - 0.04);
      const fSill = new THREE.Mesh(sillGeo, trimStoneMat);
      fSill.position.set(wingCenterX, floorTopY + 0.78, halfD - wt / 2 + 0.06);
      const fHood = new THREE.Mesh(hoodGeo, trimStoneMat);
      fHood.position.set(wingCenterX, floorTopY + 2.34, halfD - wt / 2 + 0.04);

      const shutterL = new THREE.Mesh(shutterGeo, shutterWoodMat);
      shutterL.position.set(wingCenterX - 0.78, floorTopY + 1.55, halfD + 0.04);
      const shutterR = new THREE.Mesh(shutterGeo, shutterWoodMat);
      shutterR.position.set(wingCenterX + 0.78, floorTopY + 1.55, halfD + 0.04);
      sideWallsSubGroup.add(fWin, fGlow, fSill, fHood, shutterL, shutterR);

      for (let b = 0; b < baysDeep; b++) {
        const bayCenterZ = -halfD + bayDepth * (b + 0.5);

        const doorWallShape = createArchWallShape(bayDepth, storyH, 1.15, 1.55, 2.25, config.archStyle);
        const doorWallGeo = new THREE.ExtrudeGeometry(doorWallShape, {
          depth: wt * 0.72,
          bevelEnabled: false,
          curveSegments: 12,
        });
        doorWallGeo.translate(0, 0, -(wt * 0.36));
        doorWallGeo.rotateY(Math.PI / 2);
        disposables.push(doorWallGeo);

        const innerDoorWall = new THREE.Mesh(doorWallGeo, plasterMat);
        innerDoorWall.position.set(innerX, floorTopY, bayCenterZ);
        sideRoomsGroup.add(innerDoorWall);

        const sWin = new THREE.Mesh(sideWinGeo, mashrabiyaMat);
        sWin.position.set(outerX, floorTopY + 1.6, bayCenterZ);
        const sSill = new THREE.Mesh(sideSillGeo, trimStoneMat);
        sSill.position.set(outerX + sideSign * 0.06, floorTopY + 0.92, bayCenterZ);
        sideWallsSubGroup.add(sWin, sSill);

        if (b < baysDeep - 1) {
          const divZ = -halfD + bayDepth * (b + 1);
          const divWallGeo = new THREE.BoxGeometry(sideRoomWidth - wt * 0.5, storyH, wt * 0.55);
          disposables.push(divWallGeo);
          const divWall = new THREE.Mesh(divWallGeo, plasterMat);
          divWall.position.set(wingCenterX, floorTopY + storyH / 2, divZ);
          sideRoomsGroup.add(divWall);
        }
      }
    });
  }

  sideRoomsGroup.add(sideWallsSubGroup);
  visibilityGroups.side_walls.push(sideWallsSubGroup);

  tagPart(sideRoomsGroup, 'side_rooms', selectableMeshes);
  root.add(sideRoomsGroup);
  layers.push({
    partId: 'side_rooms',
    group: sideRoomsGroup,
    explodeOffset: new THREE.Vector3(0, 1.4, 0),
  });

  // ============================================================================
  // LAYER 5: CROSS-VAULTED CEILINGS (Per Story)
  // ============================================================================
  const vaultsGroup = new THREE.Group();
  const liwanVaultGeo = createCrossVaultGeometry(liwanWidth - 0.1, bayDepth - 0.1, vaultRise + 0.16, 18);
  const sideVaultGeo = createCrossVaultGeometry(sideRoomWidth - wt * 0.6, bayDepth - 0.15, vaultRise, 16);
  disposables.push(liwanVaultGeo, sideVaultGeo);

  for (let sIdx = 0; sIdx < config.storiesCount; sIdx++) {
    const floorTopY = plinthH + 0.075 + sIdx * (storyH + interStorySlabH);
    const vaultBaseY = floorTopY + wallH;

    for (let b = 0; b < baysDeep; b++) {
      const bayCenterZ = -halfD + bayDepth * (b + 0.5);

      const lv = new THREE.Mesh(liwanVaultGeo, plasterMat);
      lv.position.set(0, vaultBaseY, bayCenterZ);
      vaultsGroup.add(lv);

      if (b < baysDeep - 1) {
        const ribGeo = new THREE.BoxGeometry(liwanWidth - 0.2, 0.28, 0.32);
        disposables.push(ribGeo);
        const rib = new THREE.Mesh(ribGeo, trimStoneMat);
        rib.position.set(0, vaultBaseY + 0.2, -halfD + bayDepth * (b + 1));
        vaultsGroup.add(rib);
      }

      [-1, 1].forEach((sideSign) => {
        const wingCenterX = sideSign * (liwanWidth / 2 + sideRoomWidth / 2);
        const sv = new THREE.Mesh(sideVaultGeo, plasterMat);
        sv.position.set(wingCenterX, vaultBaseY, bayCenterZ);
        vaultsGroup.add(sv);
      });
    }
  }

  visibilityGroups.vaults.push(vaultsGroup);
  tagPart(vaultsGroup, 'vaults', selectableMeshes);
  root.add(vaultsGroup);
  layers.push({
    partId: 'vaults',
    group: vaultsGroup,
    explodeOffset: new THREE.Vector3(0, 3.3, 0),
  });

  // ============================================================================
  // LAYER 6: ROOF, DOME & PARAPET OR MARSEILLE TILES (Flush with top of story!)
  // ============================================================================
  const roofGroup = new THREE.Group();
  const roofBaseY = plinthH + 0.075 + config.storiesCount * storyH + (config.storiesCount === 2 ? interStorySlabH : 0);

  if (config.roofStyle === 'flat_dome') {
    const deckGeo = new THREE.BoxGeometry(totalWidth + 0.28, 0.24, totalDepth + 0.28);
    disposables.push(deckGeo);
    const deck = new THREE.Mesh(deckGeo, trimStoneMat);
    deck.position.set(0, roofBaseY + 0.12, 0);
    roofGroup.add(deck);

    const parapetH = 0.58;
    const pFrontGeo = new THREE.BoxGeometry(totalWidth + 0.28, parapetH, 0.26);
    const pSideGeo = new THREE.BoxGeometry(0.26, parapetH, totalDepth + 0.28);
    const copingFrontGeo = new THREE.BoxGeometry(totalWidth + 0.36, 0.08, 0.34);
    disposables.push(pFrontGeo, pSideGeo, copingFrontGeo);

    const pFront = new THREE.Mesh(pFrontGeo, solidStoneMat);
    pFront.position.set(0, roofBaseY + 0.24 + parapetH / 2, halfD + 0.01);
    const pBack = new THREE.Mesh(pFrontGeo, solidStoneMat);
    pBack.position.set(0, roofBaseY + 0.24 + parapetH / 2, -halfD - 0.01);
    const pLeft = new THREE.Mesh(pSideGeo, solidStoneMat);
    pLeft.position.set(-halfW - 0.01, roofBaseY + 0.24 + parapetH / 2, 0);
    const pRight = new THREE.Mesh(pSideGeo, solidStoneMat);
    pRight.position.set(halfW + 0.01, roofBaseY + 0.24 + parapetH / 2, 0);
    const fCoping = new THREE.Mesh(copingFrontGeo, trimStoneMat);
    fCoping.position.set(0, roofBaseY + 0.24 + parapetH + 0.04, halfD + 0.01);
    roofGroup.add(pFront, pBack, pLeft, pRight, fCoping);

    const spoutGeo = new THREE.BoxGeometry(0.18, 0.14, 0.62);
    disposables.push(spoutGeo);
    [-3.2, 3.2].forEach((sx) => {
      const spout = new THREE.Mesh(spoutGeo, trimStoneMat);
      spout.position.set(sx, roofBaseY + 0.26, halfD + 0.32);
      roofGroup.add(spout);
    });

    const drumGeo = new THREE.CylinderGeometry(1.75, 1.88, 0.35, 18);
    const domeGeo = new THREE.SphereGeometry(1.7, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const finialGeo = new THREE.ConeGeometry(0.1, 0.38, 8);
    disposables.push(drumGeo, domeGeo, finialGeo);

    const drum = new THREE.Mesh(drumGeo, trimStoneMat);
    drum.position.set(0, roofBaseY + 0.4, 0);
    const dome = new THREE.Mesh(domeGeo, plasterMat);
    dome.scale.set(1, 0.65, 1);
    dome.position.set(0, roofBaseY + 0.52, 0);
    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.set(0, roofBaseY + 1.65, 0);
    roofGroup.add(drum, dome, finial);
  } else {
    const roofEaveGeo = new THREE.BoxGeometry(totalWidth + 0.72, 0.18, totalDepth + 0.72);
    const hipW = totalWidth + 0.72;
    const hipD = totalDepth + 0.72;
    const roofPeakH = 2.15;

    const rx = hipW / 2;
    const rz = hipD / 2;
    const ridgeHalf = Math.max(0.6, (hipW - hipD * 0.55) / 2);

    const vertices = new Float32Array([
      -rx, 0, rz, rx, 0, rz, ridgeHalf, roofPeakH, 0,
      -rx, 0, rz, ridgeHalf, roofPeakH, 0, -ridgeHalf, roofPeakH, 0,
      rx, 0, -rz, -rx, 0, -rz, -ridgeHalf, roofPeakH, 0,
      rx, 0, -rz, -ridgeHalf, roofPeakH, 0, ridgeHalf, roofPeakH, 0,
      -rx, 0, -rz, -rx, 0, rz, -ridgeHalf, roofPeakH, 0,
      rx, 0, rz, rx, 0, -rz, ridgeHalf, roofPeakH, 0,
    ]);
    const hipUvs = new Float32Array([
      0, 0, 4, 0, 3, 2,
      0, 0, 3, 2, 1, 2,
      0, 0, 4, 0, 3, 2,
      0, 0, 3, 2, 1, 2,
      0, 0, 2, 0, 1, 2,
      0, 0, 2, 0, 1, 2,
    ]);
    const hipGeo = new THREE.BufferGeometry();
    hipGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    hipGeo.setAttribute('uv', new THREE.BufferAttribute(hipUvs, 2));
    hipGeo.computeVertexNormals();

    const ridgeCapGeo = new THREE.CylinderGeometry(0.11, 0.11, ridgeHalf * 2 + 0.15, 8);
    disposables.push(roofEaveGeo, hipGeo, ridgeCapGeo);

    const eave = new THREE.Mesh(roofEaveGeo, mashrabiyaMat);
    eave.position.set(0, roofBaseY + 0.09, 0);
    const hipMesh = new THREE.Mesh(hipGeo, roofTerracottaMat);
    hipMesh.position.set(0, roofBaseY + 0.18, 0);
    const ridgeCap = new THREE.Mesh(ridgeCapGeo, clayMat);
    ridgeCap.rotation.z = Math.PI / 2;
    ridgeCap.position.set(0, roofBaseY + roofPeakH + 0.18, 0);
    roofGroup.add(eave, hipMesh, ridgeCap);
  }

  visibilityGroups.roof.push(roofGroup);
  tagPart(roofGroup, 'roof', selectableMeshes);
  root.add(roofGroup);
  layers.push({
    partId: 'roof',
    group: roofGroup,
    explodeOffset: new THREE.Vector3(0, 5.4, 0),
  });

  // ============================================================================
  // LAYER 7: COURTYARD, FENCES, FOUNTAIN & VEGETATION
  // ============================================================================
  const courtyardGroup = new THREE.Group();
  if (config.hasCourtyard) {
    const yardW = totalWidth + 2.8;
    const yardD = 6.9;
    const yardCenterZ = halfD + yardD / 2 + 0.25;
    const fountainZ = halfD + 3.45;

    const fountainPavingSub = new THREE.Group();
    const yardGeo = new THREE.BoxGeometry(yardW, 0.16, yardD);
    const basinFloorGeo = new THREE.CylinderGeometry(1.06, 1.06, 0.1, 8);
    const basinOuterGeo = new THREE.CylinderGeometry(1.18, 1.28, 0.48, 8);
    const basinRimGeo = new THREE.CylinderGeometry(1.26, 1.22, 0.08, 8);
    const waterSurfaceGeo = new THREE.CylinderGeometry(1.08, 1.08, 0.06, 8);
    const spoutColGeo = new THREE.CylinderGeometry(0.12, 0.18, 0.72, 8);
    const spoutBowlGeo = new THREE.CylinderGeometry(0.38, 0.12, 0.18, 8);
    const bowlWaterGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.03, 16);
    const nozzleGeo = new THREE.CylinderGeometry(0.028, 0.052, 0.16, 10);
    disposables.push(
      yardGeo,
      basinFloorGeo,
      basinOuterGeo,
      basinRimGeo,
      waterSurfaceGeo,
      spoutColGeo,
      spoutBowlGeo,
      bowlWaterGeo,
      nozzleGeo
    );

    const yardMesh = new THREE.Mesh(yardGeo, pavingMat);
    yardMesh.position.set(0, 0.08, yardCenterZ);

    const basinFloor = new THREE.Mesh(basinFloorGeo, trimStoneMat);
    basinFloor.position.set(0, 0.25, fountainZ);
    const basinOuter = new THREE.Mesh(basinOuterGeo, trimStoneMat);
    basinOuter.position.set(0, 0.4, fountainZ);
    const basinRim = new THREE.Mesh(basinRimGeo, marbleMat);
    basinRim.position.set(0, 0.65, fountainZ);
    const waterSurface = new THREE.Mesh(waterSurfaceGeo, waterMat);
    waterSurface.position.set(0, 0.625, fountainZ);
    const spoutCol = new THREE.Mesh(spoutColGeo, marbleMat);
    spoutCol.position.set(0, 0.8, fountainZ);
    const spoutBowl = new THREE.Mesh(spoutBowlGeo, marbleMat);
    spoutBowl.position.set(0, 1.14, fountainZ);
    const bowlWater = new THREE.Mesh(bowlWaterGeo, waterMat);
    bowlWater.position.set(0, 1.225, fountainZ);
    const brassNozzle = new THREE.Mesh(nozzleGeo, brassMat);
    brassNozzle.position.set(0, 1.29, fountainZ);

    fountainPavingSub.add(
      yardMesh,
      basinFloor,
      basinOuter,
      basinRim,
      waterSurface,
      spoutCol,
      spoutBowl,
      bowlWater,
      brassNozzle
    );

    // Central rising fountain plume + 8 parabolic water arcs + basin ripples + droplets
    const waterFXMeshes: THREE.Object3D[] = [waterSurface, bowlWater];

    const plumeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.35, fountainZ),
      new THREE.Vector3(0, 1.62, fountainZ),
      new THREE.Vector3(0, 1.9, fountainZ),
    ]);
    const centralPlumeGeo = new THREE.TubeGeometry(plumeCurve, 14, 0.038, 10, false);
    const crownSprayGeo = new THREE.ConeGeometry(0.16, 0.28, 12, 1, true);
    disposables.push(centralPlumeGeo, crownSprayGeo);

    const centralPlume = new THREE.Mesh(centralPlumeGeo, waterJetMat);
    const crownSpray = new THREE.Mesh(crownSprayGeo, waterJetMat);
    crownSpray.rotation.x = Math.PI;
    crownSpray.position.set(0, 1.82, fountainZ);
    fountainPavingSub.add(centralPlume, crownSpray);
    waterFXMeshes.push(centralPlume, crownSpray);

    const jetCount = 8;
    const jetAngles: number[] = [];
    for (let j = 0; j < jetCount; j++) {
      const ang = (j / jetCount) * Math.PI * 2;
      jetAngles.push(ang);
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const arcCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(c * 0.28, 1.23, fountainZ + s * 0.28),
        new THREE.Vector3(c * 0.44, 1.36, fountainZ + s * 0.44),
        new THREE.Vector3(c * 0.62, 1.12, fountainZ + s * 0.62),
        new THREE.Vector3(c * 0.74, 0.64, fountainZ + s * 0.74),
      ]);
      const arcGeo = new THREE.TubeGeometry(arcCurve, 16, 0.019, 6, false);
      disposables.push(arcGeo);
      const arcMesh = new THREE.Mesh(arcGeo, waterJetMat);
      fountainPavingSub.add(arcMesh);
      waterFXMeshes.push(arcMesh);
    }

    // Concentric animated ripples in basin
    const rippleRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
    const rippleGeo = new THREE.RingGeometry(0.68, 0.76, 24);
    disposables.push(rippleGeo);
    for (let r = 0; r < 4; r++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xdff6fc,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      disposables.push(rMat);
      const rMesh = new THREE.Mesh(rippleGeo, rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(0, 0.662, fountainZ);
      fountainPavingSub.add(rMesh);
      waterFXMeshes.push(rMesh);
      rippleRings.push({ mesh: rMesh, mat: rMat });
    }

    // Animated water droplets InstancedMesh (32 central plume + 48 radial arc droplets = 80)
    const dropletCount = 80;
    const dropletGeo = new THREE.SphereGeometry(0.026, 6, 6);
    disposables.push(dropletGeo);
    const dropletsMesh = new THREE.InstancedMesh(dropletGeo, dropletMat, dropletCount);
    dropletsMesh.frustumCulled = false;
    fountainPavingSub.add(dropletsMesh);
    waterFXMeshes.push(dropletsMesh);

    const updateFountainWater = (elapsedSec: number) => {
      // Gentle oscillation on central plume and upper surface
      centralPlume.scale.set(1, 0.94 + Math.sin(elapsedSec * 7.2) * 0.06, 1);
      crownSpray.position.y = 1.8 + Math.sin(elapsedSec * 6.5) * 0.035;
      waterSurface.position.y = 0.625 + Math.sin(elapsedSec * 3.1) * 0.004;

      // Expanding splash ripples
      for (let r = 0; r < rippleRings.length; r++) {
        const phase = (elapsedSec * 0.58 + r * 0.25) % 1;
        const sc = 0.45 + phase * 0.9;
        rippleRings[r].mesh.scale.set(sc, sc, 1);
        rippleRings[r].mat.opacity = (1 - phase) * 0.55;
      }

      // Parabolic droplets (0..31 central plume droplets, 32..79 radial stream droplets)
      for (let i = 0; i < dropletCount; i++) {
        if (i < 32) {
          const p = (elapsedSec * 1.45 + i / 32) % 1;
          const ang = i * 2.39996 + elapsedSec * 0.4;
          const radialSpread = 0.03 + p * 0.24;
          // Rising then falling back toward upper bowl
          const py = 1.32 + 1.55 * p - 1.65 * p * p;
          _waterDummy.position.set(
            Math.cos(ang) * radialSpread,
            py,
            fountainZ + Math.sin(ang) * radialSpread
          );
          const sc = 0.65 + (1 - Math.abs(p - 0.5) * 2) * 0.55;
          _waterDummy.scale.set(sc * 0.85, sc * 1.35, sc * 0.85);
        } else {
          const jIdx = (i - 32) % jetCount;
          const subIdx = Math.floor((i - 32) / jetCount);
          const p = (elapsedSec * 1.15 + subIdx / 6 + jIdx * 0.13) % 1;
          const ang = jetAngles[jIdx];
          const rad = 0.28 + p * 0.47;
          const py = 1.23 + 0.62 * p - 1.21 * p * p;
          _waterDummy.position.set(
            Math.cos(ang) * rad,
            py,
            fountainZ + Math.sin(ang) * rad
          );
          const sc = 0.75 + Math.sin(p * Math.PI) * 0.45;
          _waterDummy.scale.set(sc, sc * 1.25, sc);
        }
        _waterDummy.updateMatrix();
        dropletsMesh.setMatrixAt(i, _waterDummy.matrix);
      }
      dropletsMesh.instanceMatrix.needsUpdate = true;
    };
    updateFountainWater(0);
    waterFXMeshes.forEach((m) => {
      m.userData.noWaterShadow = true;
    });
    fountainPavingSub.userData.updateWaterFn = updateFountainWater;

    courtyardGroup.add(fountainPavingSub);
    visibilityGroups.fountain.push(fountainPavingSub);

    const yardWallsSub = new THREE.Group();
    const wallYardH = 2.45;
    const sideYardWallGeo = new THREE.BoxGeometry(0.46, wallYardH, yardD);
    const copingYardSideGeo = new THREE.BoxGeometry(0.56, 0.1, yardD + 0.1);
    disposables.push(sideYardWallGeo, copingYardSideGeo);

    const leftYardWall = new THREE.Mesh(sideYardWallGeo, solidStoneMat);
    leftYardWall.position.set(-yardW / 2 + 0.23, wallYardH / 2 + 0.16, yardCenterZ);
    const leftCoping = new THREE.Mesh(copingYardSideGeo, trimStoneMat);
    leftCoping.position.set(-yardW / 2 + 0.23, wallYardH + 0.21, yardCenterZ);

    const rightYardWall = new THREE.Mesh(sideYardWallGeo, solidStoneMat);
    rightYardWall.position.set(yardW / 2 - 0.23, wallYardH / 2 + 0.16, yardCenterZ);
    const rightCoping = new THREE.Mesh(copingYardSideGeo, trimStoneMat);
    rightCoping.position.set(yardW / 2 - 0.23, wallYardH + 0.21, yardCenterZ);

    const frontYardShape = createArchWallShape(yardW, wallYardH + 0.38, 1.95, 1.45, 2.3, 'pointed');
    const frontYardGeo = new THREE.ExtrudeGeometry(frontYardShape, {
      depth: 0.46,
      bevelEnabled: false,
      curveSegments: 14,
    });
    frontYardGeo.translate(0, 0, -0.23);
    const frontCopingGeo = new THREE.BoxGeometry(yardW + 0.16, 0.12, 0.58);
    disposables.push(frontYardGeo, frontCopingGeo);

    const frontYardWall = new THREE.Mesh(frontYardGeo, solidStoneMat);
    frontYardWall.position.set(0, 0.16, yardCenterZ + yardD / 2 - 0.23);
    const frontCoping = new THREE.Mesh(frontCopingGeo, trimStoneMat);
    frontCoping.position.set(0, wallYardH + 0.56, yardCenterZ + yardD / 2 - 0.23);

    yardWallsSub.add(leftYardWall, leftCoping, rightYardWall, rightCoping, frontYardWall, frontCoping);
    courtyardGroup.add(yardWallsSub);
    visibilityGroups.courtyard_walls.push(yardWallsSub);

    const vegetationSub = new THREE.Group();
    const oliveTree = createRealisticOliveTreeGroup(disposables);
    oliveTree.position.set(-totalWidth * 0.36, 0.16, fountainZ - 0.4);
    vegetationSub.add(oliveTree);

    const citrusTree = createCitrusPlanterGroup(disposables);
    citrusTree.position.set(totalWidth * 0.36, 0.16, fountainZ - 0.75);
    vegetationSub.add(citrusTree);

    const potGeo = new THREE.CylinderGeometry(0.24, 0.17, 0.34, 10);
    const herbGeo = new THREE.IcosahedronGeometry(0.3, 1);
    const herbMat = new THREE.MeshStandardMaterial({ color: 0x4b6e3f, roughness: 0.82 });
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.75 });
    const flowerGeo = new THREE.SphereGeometry(0.05, 6, 6);
    disposables.push(potGeo, herbGeo, herbMat, flowerMat, flowerGeo);

    [2.4, 3.3, -2.5].forEach((px, idx) => {
      const pz = fountainZ + (idx === 1 ? 0.95 : 1.15);
      const pot = new THREE.Mesh(potGeo, clayMat);
      pot.position.set(px, 0.33, pz);
      const herb = new THREE.Mesh(herbGeo, herbMat);
      herb.scale.set(1.1, 0.8, 1.1);
      herb.position.set(px, 0.62, pz);
      const blossom = new THREE.Mesh(flowerGeo, flowerMat);
      blossom.position.set(px + 0.1, 0.78, pz + 0.08);
      vegetationSub.add(pot, herb, blossom);
    });

    courtyardGroup.add(vegetationSub);
    visibilityGroups.vegetation.push(vegetationSub);
  }

  let updateWater: (elapsedSec: number) => void = () => {};
  courtyardGroup.traverse((child) => {
    if (child.userData.updateWaterFn) {
      updateWater = child.userData.updateWaterFn;
    }
  });
  tagPart(courtyardGroup, 'courtyard', selectableMeshes);
  // Keep water spray & ripples from casting hard dark shadows onto the pool
  courtyardGroup.traverse((child) => {
    if (child.userData.noWaterShadow) {
      child.castShadow = false;
    }
  });
  root.add(courtyardGroup);
  layers.push({
    partId: 'courtyard',
    group: courtyardGroup,
    explodeOffset: new THREE.Vector3(0, -0.4, 3.4),
  });

  // ============================================================================
  // PASSIVE COOLING AIRFLOW STREAMLINES
  // ============================================================================
  const airflowGroup = new THREE.Group();
  airflowGroup.visible = config.showAirflow;

  const coolAirMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.78,
  });
  const warmAirMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.78,
  });
  disposables.push(coolAirMat, warmAirMat);

  for (let sIdx = 0; sIdx < config.storiesCount; sIdx++) {
    const floorTopY = plinthH + 0.075 + sIdx * (storyH + interStorySlabH);
    [-0.9, 0.9].forEach((ax) => {
      const coolCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ax * 1.4, floorTopY + 0.9, halfD + 3.6),
        new THREE.Vector3(ax * 1.0, floorTopY + 0.75, halfD + 1.5),
        new THREE.Vector3(ax * 0.7, floorTopY + 1.1, 0.2),
        new THREE.Vector3(ax * 0.6, floorTopY + wallH * 0.68, -halfD + 1.2),
      ]);
      const coolTubeGeo = new THREE.TubeGeometry(coolCurve, 28, 0.065, 8, false);
      const arrowConeGeo = new THREE.ConeGeometry(0.15, 0.34, 8);
      disposables.push(coolTubeGeo, arrowConeGeo);

      airflowGroup.add(new THREE.Mesh(coolTubeGeo, coolAirMat));

      const warmCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ax * 0.6, floorTopY + wallH * 0.68, -halfD + 1.2),
        new THREE.Vector3(ax * 0.9, floorTopY + wallH + 0.45, -halfD * 0.4),
        new THREE.Vector3(ax * 1.0, floorTopY + wallH * 0.85, -halfD - 1.4),
      ]);
      const warmTubeGeo = new THREE.TubeGeometry(warmCurve, 22, 0.06, 8, false);
      disposables.push(warmTubeGeo);
      airflowGroup.add(new THREE.Mesh(warmTubeGeo, warmAirMat));

      const arrowHead = new THREE.Mesh(arrowConeGeo, warmAirMat);
      arrowHead.position.set(ax * 1.0, floorTopY + wallH * 0.85, -halfD - 1.45);
      arrowHead.rotation.x = -Math.PI / 2;
      airflowGroup.add(arrowHead);
    });
  }

  root.add(airflowGroup);

  // Collect all structural/architectural materials for live architectural section clipping
  const matSeen = new Set<THREE.Material>();
  const clippableMaterials: ClippableMaterialEntry[] = [];
  const activeSection = config.sectionMode !== 'none';

  layers.forEach((layer) => {
    layer.group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => {
        if (matSeen.has(mat)) return;
        matSeen.add(mat);
        const defaultSide = mat.side;
        if (sectionPlane) {
          mat.clippingPlanes = [sectionPlane];
          mat.clipShadows = true;
        }
        if (activeSection && !config.cutaway) {
          mat.side = THREE.DoubleSide;
        }
        clippableMaterials.push({ mat, defaultSide });
      });
    });
  });

  // Apply initial hiddenElements visibility
  (Object.keys(visibilityGroups) as ToggleableElementId[]).forEach((key) => {
    const isHidden = config.hiddenElements.includes(key);
    visibilityGroups[key].forEach((obj) => {
      obj.visible = !isHidden;
    });
  });

  const maxY = roofBaseY + (config.roofStyle === 'flat_dome' ? 2.1 : 2.5);

  return {
    root,
    layers,
    visibilityGroups,
    airflowGroup,
    interiorLights,
    selectableMeshes,
    clippableMaterials,
    bounds: {
      halfW,
      halfD,
      maxY,
      hasCourtyard: config.hasCourtyard,
    },
    updateWater,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
