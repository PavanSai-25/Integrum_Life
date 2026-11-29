import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';

interface AtomNode {
  id: number;
  position: THREE.Vector3;
  radius: number;
  phase: number;
  tier: 'core' | 'mid' | 'outer' | 'terminal';
  neighborBondIds: number[];
}

interface BondEdge {
  id: number;
  a: number;
  b: number;
  mid: THREE.Vector3;
  quat: THREE.Quaternion;
  length: number;
  radius: number;
}

interface MolecularNetworkData {
  atoms: AtomNode[];
  bonds: BondEdge[];
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates an isotropic, genuinely 3D organic ball-and-stick molecular globe
 * with tetrahedral/dendritic branching, varied atom radii, open negative space,
 * and a clear 1:1:1 spherical silhouette (no geodesic cage or vertical stretching).
 */
function buildMolecularNetwork(compact: boolean): MolecularNetworkData {
  const rand = seededRandom(421907);
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];
  const edgeSet = new Set<string>();
  const up = new THREE.Vector3(0, 1, 0);

  const SPHERE_RADIUS = 3.35;
  const MIN_SEPARATION = compact ? 1.15 : 0.94;

  const isFarEnough = (candidate: THREE.Vector3, minDist: number): boolean => {
    for (let i = 0; i < atoms.length; i++) {
      if (atoms[i].position.distanceToSquared(candidate) < minDist * minDist) {
        return false;
      }
    }
    return true;
  };

  const addAtom = (
    position: THREE.Vector3,
    radius: number,
    tier: AtomNode['tier'],
  ): number => {
    const id = atoms.length;
    atoms.push({
      id,
      position,
      radius,
      phase: rand() * Math.PI * 2,
      tier,
      neighborBondIds: [],
    });
    return id;
  };

  const addBond = (aIdx: number, bIdx: number) => {
    if (aIdx === bIdx) return;
    const key = aIdx < bIdx ? `${aIdx}-${bIdx}` : `${bIdx}-${aIdx}`;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);

    const a = atoms[aIdx];
    const b = atoms[bIdx];
    const delta = new THREE.Vector3().subVectors(b.position, a.position);
    const dist = delta.length();
    if (dist < 0.45) return;

    // Extend bond slightly inside each transparent glass atom surface so its
    // flared metallic bell seats cleanly like a glass-blown ball-and-socket joint.
    const embedA = a.radius * 0.42;
    const embedB = b.radius * 0.42;
    const dir = delta.clone().normalize();
    const start = a.position.clone().addScaledVector(dir, embedA);
    const end = b.position.clone().addScaledVector(dir, -embedB);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const span = Math.max(0.24, start.distanceTo(end));
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir);

    const bondId = bonds.length;
    bonds.push({
      id: bondId,
      a: aIdx,
      b: bIdx,
      mid,
      quat,
      length: span,
      radius: Math.min(a.radius, b.radius) * (0.145 + rand() * 0.03),
    });

    a.neighborBondIds.push(bondId);
    b.neighborBondIds.push(bondId);
  };

  // 1. Hero central atom + tetrahedral inner core hub
  const centerId = addAtom(new THREE.Vector3(0, 0, 0), 0.44, 'core');

  const tetraDirs = [
    new THREE.Vector3(1, 1, 1).normalize(),
    new THREE.Vector3(1, -1, -1).normalize(),
    new THREE.Vector3(-1, 1, -1).normalize(),
    new THREE.Vector3(-1, -1, 1).normalize(),
  ];

  const coreHubIds: number[] = [];
  for (let i = 0; i < tetraDirs.length; i++) {
    const dir = tetraDirs[i]
      .clone()
      .add(
        new THREE.Vector3(
          (rand() - 0.5) * 0.25,
          (rand() - 0.5) * 0.25,
          (rand() - 0.5) * 0.25,
        ),
      )
      .normalize();
    const pos = dir.multiplyScalar(1.38 + rand() * 0.24);
    const hubId = addAtom(pos, 0.34 + rand() * 0.1, 'core');
    addBond(centerId, hubId);
    coreHubIds.push(hubId);
  }

  // 2. Grow organic mid-layer branches radially outward from core hubs
  const midHubIds: number[] = [];
  const branchesPerCore = compact ? 3 : 4;

  for (const parentId of coreHubIds) {
    const parent = atoms[parentId];
    const radialOut = parent.position.clone().normalize();
    let created = 0;
    let attempts = 0;

    while (created < branchesPerCore && attempts < 28) {
      attempts++;
      const jitter = new THREE.Vector3(
        rand() - 0.5,
        rand() - 0.5,
        rand() - 0.5,
      ).normalize();
      const dir = radialOut.clone().multiplyScalar(0.58).addScaledVector(jitter, 0.72).normalize();
      const step = 1.12 + rand() * 0.34;
      const candidate = parent.position.clone().addScaledVector(dir, step);
      const distFromOrigin = candidate.length();

      if (distFromOrigin < 1.5 || distFromOrigin > SPHERE_RADIUS * 0.85) continue;
      if (!isFarEnough(candidate, MIN_SEPARATION * 0.94)) continue;

      const midId = addAtom(candidate, 0.25 + rand() * 0.13, 'mid');
      addBond(parentId, midId);
      midHubIds.push(midId);
      created++;
    }
  }

  // 3. Grow outer spherical envelope + delicate terminal glass atoms for an unmistakable globe
  const outerShellTarget = compact ? 18 : 34;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const outerIds: number[] = [];

  for (let i = 0; i < outerShellTarget; i++) {
    const y = 1 - ((i + 0.5) / outerShellTarget) * 2;
    const radialXZ = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i + (rand() - 0.5) * 0.36;
    const rad = SPHERE_RADIUS * (0.88 + (rand() - 0.5) * 0.14);
    const candidate = new THREE.Vector3(
      Math.cos(theta) * radialXZ * rad,
      y * rad,
      Math.sin(theta) * radialXZ * rad,
    );

    if (!isFarEnough(candidate, MIN_SEPARATION * 0.88)) continue;

    // Connect to the nearest 1 inner/mid atom (never creating dense outer geodesic triangles)
    let bestId = -1;
    let bestDist = Infinity;
    for (let j = 0; j < atoms.length; j++) {
      if (atoms[j].tier === 'terminal') continue;
      const d = candidate.distanceTo(atoms[j].position);
      if (d < bestDist && atoms[j].neighborBondIds.length < 4) {
        bestDist = d;
        bestId = j;
      }
    }

    if (bestId !== -1 && bestDist < 2.35) {
      const outerId = addAtom(candidate, 0.21 + rand() * 0.15, 'outer');
      addBond(bestId, outerId);
      outerIds.push(outerId);
    }
  }

  // 4. Add terminal pendant glass spheres + selective organic internal cross-links
  const terminalBudget = compact ? 9 : 16;
  for (let t = 0; t < terminalBudget; t++) {
    const sourcePool = [...midHubIds, ...outerIds];
    if (sourcePool.length === 0) break;
    const hostId = sourcePool[Math.floor(rand() * sourcePool.length)];
    const host = atoms[hostId];
    if (!host || host.neighborBondIds.length >= 4) continue;

    const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5)
      .addScaledVector(host.position.clone().normalize(), 0.4)
      .normalize();
    const candidate = host.position.clone().addScaledVector(dir, 0.92 + rand() * 0.34);

    if (candidate.length() > SPHERE_RADIUS + 0.12) continue;
    if (!isFarEnough(candidate, MIN_SEPARATION * 0.78)) continue;

    const termId = addAtom(candidate, 0.15 + rand() * 0.1, 'terminal');
    addBond(hostId, termId);
  }

  // 5. Selective ring-forming bridges inside core/mid layers (organic 5/6-rings, max degree <= 4)
  for (let i = 0; i < midHubIds.length; i++) {
    const aId = midHubIds[i];
    const a = atoms[aId];
    if (a.neighborBondIds.length >= 3) continue;

    for (let j = i + 1; j < midHubIds.length; j++) {
      const bId = midHubIds[j];
      const b = atoms[bId];
      if (b.neighborBondIds.length >= 3) continue;
      const d = a.position.distanceTo(b.position);
      if (d > 1.05 && d < 1.75 && rand() < 0.42) {
        addBond(aId, bId);
        break;
      }
    }
  }

  // Re-center exact geometric centroid to (0, 0, 0) so rotation is balanced
  const centroid = new THREE.Vector3();
  for (const a of atoms) centroid.add(a.position);
  centroid.divideScalar(atoms.length);
  for (const a of atoms) a.position.sub(centroid);
  for (const b of bonds) b.mid.sub(centroid);

  return { atoms, bonds };
}

/**
 * Smooth flared hourglass bond geometry matching blown glass / chrome socket joints:
 * slim cylindrical shaft in the middle flaring smoothly into bell sockets at both ends.
 */
function createFlaredBondGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t - 0.5; // -0.5 .. +0.5
    const endNorm = Math.abs(y) * 2; // 0 at middle -> 1 at atom socket
    const flare = Math.pow(endNorm, 3.4) * 1.15;
    points.push(new THREE.Vector2(1.0 + flare, y));
  }
  const geom = new THREE.LatheGeometry(points, 20);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Procedural equirectangular studio reflection dome texture:
 * uses predominantly deep negative-fill slate-indigo studio walls so transparent glass
 * spheres stay crystal clear with crisp dark meniscus edges, silver rim crescents, and
 * sharp 2x3 bright studio softbox window reflections rather than milky white wash.
 */
function createStudioEnvironmentTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Rich 3-stop studio cyclorama: cool silver-blue sky -> deep slate-indigo horizon -> icy lower bounce
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#DCE7FA');
  grad.addColorStop(0.22, '#6A7AA8');
  grad.addColorStop(0.45, '#121836');
  grad.addColorStop(0.54, '#070A1A');
  grad.addColorStop(0.68, '#283363');
  grad.addColorStop(0.86, '#9BB7E0');
  grad.addColorStop(1.0, '#EBF3FF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle cool-lavender side ambient reflection
  const lavenderGlow = ctx.createRadialGradient(365, 148, 8, 365, 148, 125);
  lavenderGlow.addColorStop(0, 'rgba(146, 142, 232, 0.55)');
  lavenderGlow.addColorStop(1, 'rgba(146, 142, 232, 0)');
  ctx.fillStyle = lavenderGlow;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp 2x3 studio softbox window reflection (upper-left key light)
  ctx.fillStyle = '#FFFFFF';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(56 + col * 34, 34 + row * 22, 27, 16);
    }
  }

  // Crisp secondary rim softbox window (right)
  ctx.fillStyle = '#ECF4FF';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillRect(348 + col * 34, 48 + row * 20, 26, 15);
    }
  }

  // Bright icy lower crescent rim reflection
  const lowerRibbon = ctx.createLinearGradient(80, 0, 430, 0);
  lowerRibbon.addColorStop(0, 'rgba(180, 212, 246, 0)');
  lowerRibbon.addColorStop(0.5, 'rgba(242, 248, 255, 0.92)');
  lowerRibbon.addColorStop(1, 'rgba(180, 212, 246, 0)');
  ctx.fillStyle = lowerRibbon;
  ctx.fillRect(80, 206, 350, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const CRYSTAL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CRYSTAL_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uEnvMap;
  uniform float uHover;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  const float PI = 3.14159265359;

  vec2 dirToEquirectUV(vec3 dir) {
    float u = atan(dir.z, dir.x) / (2.0 * PI) + 0.5;
    float v = asin(clamp(dir.y, -1.0, 1.0)) / PI + 0.5;
    return vec2(u, v);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    // Chromatic optical refraction (3-channel dispersion through blown crystal sphere)
    vec3 refrR = refract(-V, N, 1.0 / 1.50);
    vec3 refrG = refract(-V, N, 1.0 / 1.53);
    vec3 refrB = refract(-V, N, 1.0 / 1.56);

    float r = texture2D(uEnvMap, dirToEquirectUV(refrR)).r;
    float g = texture2D(uEnvMap, dirToEquirectUV(refrG)).g;
    float b = texture2D(uEnvMap, dirToEquirectUV(refrB)).b;
    vec3 refractedColor = vec3(r, g, b);

    // Glossy mirror surface reflection of studio softbox windows & silver horizon
    vec3 reflDir = reflect(-V, N);
    vec3 reflectedColor = texture2D(uEnvMap, dirToEquirectUV(reflDir)).rgb;

    // Dark total-internal-reflection meniscus ring near inner sphere rim + crisp optical core
    float meniscus = smoothstep(0.16, 0.44, ndotv);
    vec3 interiorColor = refractedColor * mix(vec3(0.42, 0.48, 0.7), vec3(1.08, 1.12, 1.2), meniscus);

    // Schlick Fresnel blend + pinpoint specular studio key & silver rim highlight
    float fresnel = 0.08 + 0.92 * pow(1.0 - ndotv, 2.4);
    vec3 keyDir = normalize(vec3(-0.55, 0.65, 0.65));
    vec3 halfVec = normalize(keyDir + V);
    float spec = pow(max(dot(N, halfVec), 0.0), 110.0) * 1.65;

    vec3 rimDir = normalize(vec3(0.55, -0.5, 0.55));
    vec3 rimHalf = normalize(rimDir + V);
    float rimSpec = pow(max(dot(N, rimHalf), 0.0), 55.0) * 0.75;

    vec3 crystal = mix(interiorColor, reflectedColor * 1.15, clamp(fresnel * 1.25, 0.0, 0.98));
    crystal += vec3(0.96, 0.98, 1.0) * spec + vec3(0.82, 0.9, 1.0) * rimSpec;

    // Subtle cool lavender-ice hover brilliance when pointer inspects an atom
    crystal = mix(crystal, crystal * 1.28 + vec3(0.2, 0.24, 0.48), uHover);

    // Clear crystal glass core (68% transparent so lab scene shines cleanly through) + crisp gleaming rim
    float alpha = mix(0.32, 0.96, clamp(fresnel + spec * 0.65, 0.0, 1.0));
    alpha = max(alpha, uHover * 0.8);

    gl_FragColor = vec4(crystal, alpha);
  }
`;

interface MolecularSceneProps {
  compact: boolean;
  reducedMotion: boolean;
  scrollProgressRef: MutableRefObject<number>;
  pointerOffsetRef: MutableRefObject<{ x: number; y: number }>;
  dragVelocityRef: MutableRefObject<{ vx: number; vy: number; isDragging: boolean }>;
}

function MolecularAssembly({
  compact,
  reducedMotion,
  scrollProgressRef,
  pointerOffsetRef,
  dragVelocityRef,
}: MolecularSceneProps) {
  const rootGroupRef = useRef<THREE.Group>(null);
  const bondsMeshRef = useRef<THREE.InstancedMesh>(null);
  const atomMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const atomScaleCache = useRef<Float32Array | null>(null);
  const hoveredAtomRef = useRef<number | null>(null);
  const prevHoveredAtomRef = useRef<number | null>(null);

  const network = useMemo(() => buildMolecularNetwork(compact), [compact]);
  const studioEnvTexture = useMemo(() => createStudioEnvironmentTexture(), []);

  useEffect(() => {
    return () => {
      studioEnvTexture.dispose();
    };
  }, [studioEnvTexture]);

  const sharedAssets = useMemo(() => {
    const seg = compact ? 24 : 36;
    const sphereGeom = new THREE.SphereGeometry(1, seg, seg);
    const bondGeom = createFlaredBondGeometry();

    // True optical crystal shader with 3-channel refraction, studio softbox reflection,
    // dark Fresnel meniscus depth, and crisp silver-white highlights
    const glassMat = new THREE.ShaderMaterial({
      uniforms: {
        uEnvMap: { value: studioEnvTexture },
        uHover: { value: 0.0 },
      },
      vertexShader: CRYSTAL_VERTEX_SHADER,
      fragmentShader: CRYSTAL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
    });

    const hoverGlassMat = new THREE.ShaderMaterial({
      uniforms: {
        uEnvMap: { value: studioEnvTexture },
        uHover: { value: 1.0 },
      },
      vertexShader: CRYSTAL_VERTEX_SHADER,
      fragmentShader: CRYSTAL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
    });

    // Polished liquid-silver metallic bonds (illuminated cleanly so rods look bright silver)
    const bondMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E8F0FC'),
      emissive: new THREE.Color('#4E5F94'),
      emissiveIntensity: 0.3,
      metalness: 0.9,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.5,
    });

    return {
      sphereGeom,
      bondGeom,
      glassMat,
      hoverGlassMat,
      bondMat,
    };
  }, [compact, studioEnvTexture]);

  useEffect(() => {
    return () => {
      sharedAssets.sphereGeom.dispose();
      sharedAssets.bondGeom.dispose();
      sharedAssets.glassMat.dispose();
      sharedAssets.hoverGlassMat.dispose();
      sharedAssets.bondMat.dispose();
    };
  }, [sharedAssets]);

  const defaultBondColor = useMemo(() => new THREE.Color('#DCE5F5'), []);
  const highlightBondColor = useMemo(() => new THREE.Color('#FFFFFF'), []);

  useEffect(() => {
    atomScaleCache.current = new Float32Array(network.atoms.length).fill(1);
    const dummy = new THREE.Object3D();

    if (bondsMeshRef.current) {
      network.bonds.forEach((bond, idx) => {
        dummy.position.copy(bond.mid);
        dummy.quaternion.copy(bond.quat);
        dummy.scale.set(bond.radius, bond.length, bond.radius);
        dummy.updateMatrix();
        bondsMeshRef.current!.setMatrixAt(idx, dummy.matrix);
        bondsMeshRef.current!.setColorAt(idx, defaultBondColor);
      });
      bondsMeshRef.current.instanceMatrix.needsUpdate = true;
      if (bondsMeshRef.current.instanceColor) {
        bondsMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [network, defaultBondColor]);

  const smoothTilt = useRef({ x: 0, y: 0 });
  const autoSpin = useRef({ x: 0.16, y: 0.38, z: -0.08 });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const root = rootGroupRef.current;
    if (!root) return;

    const drag = dragVelocityRef.current;
    const scrollProg = scrollProgressRef.current;

    if (!reducedMotion) {
      if (!drag.isDragging) {
        autoSpin.current.y += (0.11 + drag.vy) * dt;
        autoSpin.current.x += (0.04 + drag.vx) * dt;
        drag.vx *= 0.94;
        drag.vy *= 0.94;
      } else {
        autoSpin.current.y += drag.vy;
        autoSpin.current.x += drag.vx;
      }

      smoothTilt.current.x = THREE.MathUtils.lerp(
        smoothTilt.current.x,
        pointerOffsetRef.current.y * 0.14,
        0.06,
      );
      smoothTilt.current.y = THREE.MathUtils.lerp(
        smoothTilt.current.y,
        pointerOffsetRef.current.x * 0.18,
        0.06,
      );

      root.position.y = Math.sin(elapsed * 0.5) * 0.08 - scrollProg * 0.45;
      root.position.z = scrollProg * 0.5;
      root.rotation.x = autoSpin.current.x + smoothTilt.current.x + scrollProg * 0.28;
      root.rotation.y = autoSpin.current.y + smoothTilt.current.y + scrollProg * 0.55;
      root.rotation.z = autoSpin.current.z + Math.sin(elapsed * 0.28) * 0.05;
    } else {
      root.rotation.set(0.18 + scrollProg * 0.18, 0.38 + scrollProg * 0.3, -0.06);
    }

    const hovered = hoveredAtomRef.current;
    const prevHovered = prevHoveredAtomRef.current;

    if (hovered !== prevHovered) {
      if (prevHovered !== null) {
        const prevMesh = atomMeshRefs.current[prevHovered];
        if (prevMesh) prevMesh.material = sharedAssets.glassMat;
        if (bondsMeshRef.current) {
          network.atoms[prevHovered]?.neighborBondIds.forEach((bId) => {
            bondsMeshRef.current!.setColorAt(bId, defaultBondColor);
          });
        }
      }
      if (hovered !== null) {
        const nextMesh = atomMeshRefs.current[hovered];
        if (nextMesh) nextMesh.material = sharedAssets.hoverGlassMat;
        if (bondsMeshRef.current) {
          network.atoms[hovered]?.neighborBondIds.forEach((bId) => {
            bondsMeshRef.current!.setColorAt(bId, highlightBondColor);
          });
        }
      }
      if (bondsMeshRef.current?.instanceColor) {
        bondsMeshRef.current.instanceColor.needsUpdate = true;
      }
      prevHoveredAtomRef.current = hovered;
    }

    const scales = atomScaleCache.current;
    if (scales) {
      for (let i = 0; i < network.atoms.length; i++) {
        const mesh = atomMeshRefs.current[i];
        if (!mesh) continue;
        const atom = network.atoms[i];
        const targetMult = hovered === i ? 1.24 : 1.0;
        const subtlePulse = reducedMotion ? 1.0 : 1.0 + Math.sin(elapsed * 1.1 + atom.phase) * 0.018;
        scales[i] = THREE.MathUtils.lerp(scales[i], targetMult * subtlePulse, 0.14);
        const r = atom.radius * scales[i];
        mesh.scale.set(r, r, r);
      }
    }
  });

  const handleAtomOver = (idx: number, e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hoveredAtomRef.current = idx;
    document.body.style.cursor = 'pointer';
  };

  const handleAtomOut = (idx: number) => {
    if (hoveredAtomRef.current === idx) {
      hoveredAtomRef.current = null;
      document.body.style.cursor = 'auto';
    }
  };

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  return (
    <>
      <Environment resolution={512} frames={1}>
        <mesh scale={80}>
          <sphereGeometry args={[1, 48, 32]} />
          <meshBasicMaterial map={studioEnvTexture} side={THREE.BackSide} />
        </mesh>
      </Environment>

      <group ref={rootGroupRef} rotation={[0.16, 0.38, -0.08]}>
        {/* Polished Silver Flared Chemical Bonds (rendered in opaque pass so glass refracts them) */}
        <instancedMesh
          ref={bondsMeshRef}
          args={[sharedAssets.bondGeom, sharedAssets.bondMat, network.bonds.length]}
          frustumCulled={false}
        />

        {/* Transparent Crystal-Clear Glass Atoms with Individual Hover Raycasting */}
        {network.atoms.map((atom, idx) => (
          <mesh
            key={atom.id}
            ref={(el) => {
              atomMeshRefs.current[idx] = el;
            }}
            position={atom.position}
            scale={atom.radius}
            geometry={sharedAssets.sphereGeom}
            material={sharedAssets.glassMat}
            onPointerOver={(e) => handleAtomOver(idx, e)}
            onPointerOut={() => handleAtomOut(idx)}
          />
        ))}
      </group>
    </>
  );
}

interface MolecularSphereCanvasProps {
  compact: boolean;
  reducedMotion: boolean;
  scrollProgressRef: MutableRefObject<number>;
  pointerOffsetRef: MutableRefObject<{ x: number; y: number }>;
}

export function MolecularSphereCanvas({
  compact,
  reducedMotion,
  scrollProgressRef,
  pointerOffsetRef,
}: MolecularSphereCanvasProps) {
  const dragVelocityRef = useRef({ vx: 0, vy: 0, isDragging: false });
  const lastDragPos = useRef<{ x: number; y: number } | null>(null);

  return (
    <div
      className="h-full w-full touch-pan-y select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        dragVelocityRef.current.isDragging = true;
        lastDragPos.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!dragVelocityRef.current.isDragging || !lastDragPos.current) return;
        const dx = e.clientX - lastDragPos.current.x;
        const dy = e.clientY - lastDragPos.current.y;
        dragVelocityRef.current.vy = dx * 0.008;
        dragVelocityRef.current.vx = dy * 0.008;
        lastDragPos.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => {
        dragVelocityRef.current.isDragging = false;
        lastDragPos.current = null;
      }}
      onPointerLeave={() => {
        dragVelocityRef.current.isDragging = false;
        lastDragPos.current = null;
      }}
      aria-label="Interactive 3D glass and chrome molecular sphere"
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 11.9], fov: 40 }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
      >
        <ambientLight intensity={0.14} color="#DCE6FF" />
        <directionalLight position={[-6, 7, 9]} intensity={1.75} color="#FFFFFF" />
        <directionalLight position={[6, -5, 4]} intensity={1.15} color="#88B1CD" />
        <directionalLight position={[-4, -6, 3]} intensity={0.8} color="#9EA8F8" />

        <MolecularAssembly
          compact={compact}
          reducedMotion={reducedMotion}
          scrollProgressRef={scrollProgressRef}
          pointerOffsetRef={pointerOffsetRef}
          dragVelocityRef={dragVelocityRef}
        />
      </Canvas>
    </div>
  );
}
