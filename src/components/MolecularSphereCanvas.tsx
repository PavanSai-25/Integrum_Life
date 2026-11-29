import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';

interface AtomNode {
  id: number;
  position: THREE.Vector3;
  radius: number;
  phase: number;
  layer: 'outer' | 'inner';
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

interface FloatingDroplet {
  basePos: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
}

interface MolecularNetworkData {
  atoms: AtomNode[];
  bonds: BondEdge[];
  droplets: FloatingDroplet[];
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
 * Builds a mathematically true, unmistakably circular geodesic-molecular sphere:
 * - Outer shell vertices extracted from a subdivided Icosahedron (exact radius R = 3.30)
 *   so the outer silhouette is a proper round sphere from every 3D rotation angle.
 * - Inner icosahedral hub layer (radius R = 1.92) linked into the outer shell for
 *   deep 3D volumetric glass intersections without disturbing the crisp circular perimeter.
 */
function buildProperMolecularSphere(compact: boolean): MolecularNetworkData {
  const rand = seededRandom(884213);
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];
  const edgeSet = new Set<string>();
  const up = new THREE.Vector3(0, 1, 0);

  const OUTER_R = 3.3;
  const INNER_R = 1.9;

  // 1. Extract deduplicated spherical vertices from IcosahedronGeometry (detail=1 => 42 exact spherical nodes)
  const ico = new THREE.IcosahedronGeometry(OUTER_R, 1);
  const posAttr = ico.getAttribute('position');
  const outerIndices: number[] = [];
  const vertexMap = new Map<string, number>();

  for (let i = 0; i < posAttr.count; i++) {
    const v = new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    const key = `${Math.round(v.x * 100)},${Math.round(v.y * 100)},${Math.round(v.z * 100)}`;
    if (!vertexMap.has(key)) {
      const id = atoms.length;
      vertexMap.set(key, id);
      outerIndices.push(id);
      atoms.push({
        id,
        position: v,
        radius: 0.34 + rand() * 0.11,
        phase: rand() * Math.PI * 2,
        layer: 'outer',
        neighborBondIds: [],
      });
    }
  }
  ico.dispose();

  // 2. Inner volumetric core hubs from base Icosahedron (12 nodes) for deep internal 3D truss structure
  const coreIco = new THREE.IcosahedronGeometry(INNER_R, 0);
  const coreAttr = coreIco.getAttribute('position');
  const innerIndices: number[] = [];
  const coreMap = new Map<string, number>();

  for (let i = 0; i < coreAttr.count; i++) {
    const v = new THREE.Vector3(coreAttr.getX(i), coreAttr.getY(i), coreAttr.getZ(i));
    const key = `${Math.round(v.x * 100)},${Math.round(v.y * 100)},${Math.round(v.z * 100)}`;
    if (!coreMap.has(key)) {
      const id = atoms.length;
      coreMap.set(key, id);
      innerIndices.push(id);
      atoms.push({
        id,
        position: v,
        radius: 0.25 + rand() * 0.08,
        phase: rand() * Math.PI * 2,
        layer: 'inner',
        neighborBondIds: [],
      });
    }
  }
  coreIco.dispose();

  const addBond = (aIdx: number, bIdx: number, radiusScale = 1.0) => {
    if (aIdx === bIdx) return;
    const key = aIdx < bIdx ? `${aIdx}-${bIdx}` : `${bIdx}-${aIdx}`;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);

    const a = atoms[aIdx];
    const b = atoms[bIdx];
    const delta = new THREE.Vector3().subVectors(b.position, a.position);
    const dist = delta.length();
    if (dist < 0.4) return;

    // Extend slightly inside each glass sphere wall so flared bells join cleanly
    const dir = delta.clone().normalize();
    const start = a.position.clone().addScaledVector(dir, a.radius * 0.65);
    const end = b.position.clone().addScaledVector(dir, -b.radius * 0.65);
    const span = Math.max(0.2, start.distanceTo(end));
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir);

    const bondId = bonds.length;
    bonds.push({
      id: bondId,
      a: aIdx,
      b: bIdx,
      mid,
      quat,
      length: span,
      radius: (0.048 + rand() * 0.014) * radiusScale,
    });

    a.neighborBondIds.push(bondId);
    b.neighborBondIds.push(bondId);
  };

  // 3. Connect outer geodesic shell (chord ~1.72..2.05) cleanly preserving a crisp sphere
  for (let i = 0; i < outerIndices.length; i++) {
    const aId = outerIndices[i];
    for (let j = i + 1; j < outerIndices.length; j++) {
      const bId = outerIndices[j];
      const d = atoms[aId].position.distanceTo(atoms[bId].position);
      if (d > 1.4 && d < 2.2) {
        addBond(aId, bId, 1.0);
      }
    }
  }

  // 4. Connect selective internal truss spokes from inner core nodes to nearest outer hubs
  // for clean 3D depth without overcrowding the foreground geometric sphere lattice
  for (let idx = 0; idx < innerIndices.length; idx++) {
    const inId = innerIndices[idx];
    const sorted = outerIndices
      .map((outId) => ({
        outId,
        dist: atoms[inId].position.distanceTo(atoms[outId].position),
      }))
      .sort((x, y) => x.dist - y.dist);

    const links = compact ? 1 : idx % 2 === 0 ? 2 : 1;
    for (let k = 0; k < links && k < sorted.length; k++) {
      addBond(inId, sorted[k].outId, 0.72);
    }
  }

  // Link adjacent inner core nodes cleanly
  for (let i = 0; i < innerIndices.length; i++) {
    const aId = innerIndices[i];
    for (let j = i + 1; j < innerIndices.length; j++) {
      const bId = innerIndices[j];
      if (atoms[aId].position.distanceTo(atoms[bId].position) < 2.25) {
        addBond(aId, bId, 0.72);
      }
    }
  }

  // 5. Peripheral translucent floating bokeh glass droplets kept strictly within frustum
  const dropletCount = compact ? 4 : 6;
  const droplets: FloatingDroplet[] = [];
  for (let i = 0; i < dropletCount; i++) {
    const theta = (i / dropletCount) * Math.PI * 2 + rand() * 0.4;
    const phi = 0.65 + rand() * 1.75;
    const rad = 3.68 + rand() * 0.34;
    droplets.push({
      basePos: new THREE.Vector3(
        rad * Math.sin(phi) * Math.cos(theta),
        rad * Math.cos(phi) * 0.85,
        rad * Math.sin(phi) * Math.sin(theta),
      ),
      radius: 0.095 + rand() * 0.09,
      speed: 0.35 + rand() * 0.4,
      phase: rand() * Math.PI * 2,
    });
  }

  return { atoms, bonds, droplets };
}

/**
 * Hourglass-flared crystal glass bond geometry matching blown-glass / chrome joints.
 */
function createGlassBondGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t - 0.5;
    const endNorm = Math.abs(y) * 2;
    const flare = Math.pow(endNorm, 2.8) * 1.15;
    points.push(new THREE.Vector2(1.0 + flare, y));
  }
  const geom = new THREE.LatheGeometry(points, 18);
  geom.computeVertexNormals();
  return geom;
}

/**
 * High-contrast violet-indigo-silver studio reflection cyclorama crafted specifically
 * for glossy crystal glassmorphism: deep indigo horizon band creates optical refraction
 * depth inside spheres, framed by blazing silver softboxes and violet-blue caustics.
 */
function createGlassmorphismStudioEnv(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#FFFFFF');
  grad.addColorStop(0.18, '#E6E1FF');
  grad.addColorStop(0.42, '#352A7D');
  grad.addColorStop(0.52, '#161144');
  grad.addColorStop(0.68, '#5E51B8');
  grad.addColorStop(0.86, '#D0C5FF');
  grad.addColorStop(1.0, '#F5F2FF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Luminous violet/lavender optical bounce lobe matching Integrum violet identity
  const violetGlow = ctx.createRadialGradient(355, 138, 10, 355, 138, 130);
  violetGlow.addColorStop(0, 'rgba(216, 198, 255, 0.95)');
  violetGlow.addColorStop(0.5, 'rgba(154, 134, 245, 0.58)');
  violetGlow.addColorStop(1, 'rgba(139, 132, 232, 0)');
  ctx.fillStyle = violetGlow;
  ctx.fillRect(0, 0, 512, 256);

  // Silver-lavender left-upper specular lobe (replaces sky cyan with crisp pearl-silver)
  const pearlGlow = ctx.createRadialGradient(132, 82, 8, 132, 82, 108);
  pearlGlow.addColorStop(0, 'rgba(242, 238, 255, 0.92)');
  pearlGlow.addColorStop(1, 'rgba(220, 212, 255, 0)');
  ctx.fillStyle = pearlGlow;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp studio softbox key windows (sharp lens reflections on glass)
  ctx.fillStyle = '#FFFFFF';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(58 + col * 34, 30 + row * 22, 27, 16);
    }
  }

  // Secondary rim softbox panel
  ctx.fillStyle = '#F6FAFF';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillRect(346 + col * 34, 44 + row * 20, 27, 15);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const GLASS_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vInstanceTint;

  void main() {
    #ifdef USE_INSTANCING
      mat4 m = modelMatrix * instanceMatrix;
      vec4 worldPos = m * vec4(position, 1.0);
      vWorldNormal = normalize(mat3(m) * normal);
    #else
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
    #endif

    #ifdef USE_INSTANCING_COLOR
      vInstanceTint = instanceColor;
    #else
      vInstanceTint = vec3(1.0);
    #endif

    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GLASS_SPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uEnvMap;
  uniform float uHover;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vInstanceTint;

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

    // Chromatic glass refraction through spherical lens (IOR 1.48 - 1.54)
    vec3 refrR = refract(-V, N, 1.0 / 1.48);
    vec3 refrG = refract(-V, N, 1.0 / 1.51);
    vec3 refrB = refract(-V, N, 1.0 / 1.54);

    vec3 refracted = vec3(
      texture2D(uEnvMap, dirToEquirectUV(refrR)).r,
      texture2D(uEnvMap, dirToEquirectUV(refrG)).g,
      texture2D(uEnvMap, dirToEquirectUV(refrB)).b
    );

    // Crisp outer mirror reflection of studio windows & silver-lavender bounce
    vec3 reflDir = reflect(-V, N);
    vec3 reflected = texture2D(uEnvMap, dirToEquirectUV(reflDir)).rgb;

    // Signature optical glass meniscus: deep indigo-violet contrast band just inside rim,
    // luminous pearl-silver center glow
    float innerContrast = smoothstep(0.14, 0.42, ndotv);
    vec3 glassBody = refracted * mix(vec3(0.46, 0.38, 0.92), vec3(1.1, 1.06, 1.24), innerContrast);

    // Razor-sharp Fresnel lavender-pearl-white crystal rim
    float fresnel = pow(1.0 - ndotv, 2.35);
    vec3 rimGlowColor = mix(vec3(0.84, 0.76, 1.0), vec3(0.99, 0.98, 1.0), fresnel);

    // Dual studio specular hotspots (crisp silver-white key + lavender-violet lower caustic)
    vec3 keyDir = normalize(vec3(-0.48, 0.62, 0.68));
    float keySpec = pow(max(dot(N, normalize(keyDir + V)), 0.0), 115.0) * 1.85;

    vec3 secDir = normalize(vec3(0.55, -0.45, 0.58));
    float secSpec = pow(max(dot(N, normalize(secDir + V)), 0.0), 50.0) * 0.88;

    vec3 finalColor = mix(glassBody, reflected * 1.14, clamp(fresnel * 1.25, 0.0, 0.95));
    finalColor += rimGlowColor * (fresnel * 0.55);
    finalColor += vec3(1.0, 0.99, 1.0) * keySpec + vec3(0.86, 0.76, 1.0) * secSpec;

    // Hover state boosts violet-silver crystal brilliance
    finalColor = mix(finalColor, finalColor * 1.3 + vec3(0.26, 0.22, 0.5), uHover);

    // Translucent crystal glass center letting hero lab background pass cleanly through
    float alpha = clamp(mix(0.28, 0.96, fresnel * 1.15 + keySpec * 0.55), 0.0, 0.98);
    alpha = max(alpha, uHover * 0.85);

    gl_FragColor = vec4(finalColor * vInstanceTint, alpha);
  }
`;

const GLASS_TUBE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uEnvMap;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vInstanceTint;

  const float PI = 3.14159265359;

  vec2 dirToEquirectUV(vec3 dir) {
    float u = atan(dir.z, dir.x) / (2.0 * PI) + 0.5;
    float v = asin(clamp(dir.y, -1.0, 1.0)) / PI + 0.5;
    return vec2(u, v);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

    vec3 refl = texture2D(uEnvMap, dirToEquirectUV(reflect(-V, N))).rgb;
    vec3 refr = texture2D(uEnvMap, dirToEquirectUV(refract(-V, N, 0.67))).rgb;

    float fresnel = pow(1.0 - ndotv, 1.9);
    vec3 edgeHighlight = mix(vec3(0.84, 0.78, 1.0), vec3(1.0, 1.0, 1.0), fresnel);

    vec3 keyDir = normalize(vec3(-0.5, 0.65, 0.65));
    float spec = pow(max(dot(N, normalize(keyDir + V)), 0.0), 64.0) * 1.3;

    vec3 col = mix(refr * vec3(0.72, 0.66, 1.06), refl * 1.16, fresnel);
    col += edgeHighlight * (fresnel * 0.5) + vec3(0.98, 0.97, 1.0) * spec;

    float alpha = clamp(mix(0.28, 0.94, fresnel * 1.2 + spec * 0.45), 0.0, 0.96);
    gl_FragColor = vec4(col * vInstanceTint, alpha);
  }
`;

interface MolecularSceneProps {
  compact: boolean;
  reducedMotion: boolean;
  scrollProgressRef: MutableRefObject<number>;
  pointerOffsetRef: MutableRefObject<{ x: number; y: number }>;
  dragVelocityRef: MutableRefObject<{ vx: number; vy: number; isDragging: boolean }>;
}

function MolecularSphereAssembly({
  compact,
  reducedMotion,
  scrollProgressRef,
  pointerOffsetRef,
  dragVelocityRef,
}: MolecularSceneProps) {
  const rootGroupRef = useRef<THREE.Group>(null);
  const arcGroupRef = useRef<THREE.Group>(null);
  const bondsMeshRef = useRef<THREE.InstancedMesh>(null);
  const dropletsMeshRef = useRef<THREE.InstancedMesh>(null);
  const atomMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const atomScaleCache = useRef<Float32Array | null>(null);
  const hoveredAtomRef = useRef<number | null>(null);
  const prevHoveredAtomRef = useRef<number | null>(null);

  const network = useMemo(() => buildProperMolecularSphere(compact), [compact]);
  const envTexture = useMemo(() => createGlassmorphismStudioEnv(), []);

  useEffect(() => {
    return () => {
      envTexture.dispose();
    };
  }, [envTexture]);

  const sharedAssets = useMemo(() => {
    const seg = compact ? 22 : 34;
    const sphereGeom = new THREE.SphereGeometry(1, seg, seg);
    const bondGeom = createGlassBondGeometry();
    const arcOuterGeom = new THREE.TorusGeometry(3.44, 0.042, 18, 144);
    const arcInnerGeom = new THREE.TorusGeometry(3.34, 0.022, 14, 128);

    const sphereGlassMat = new THREE.ShaderMaterial({
      uniforms: {
        uEnvMap: { value: envTexture },
        uHover: { value: 0.0 },
      },
      vertexShader: GLASS_VERTEX_SHADER,
      fragmentShader: GLASS_SPHERE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
    });

    const hoverGlassMat = new THREE.ShaderMaterial({
      uniforms: {
        uEnvMap: { value: envTexture },
        uHover: { value: 1.0 },
      },
      vertexShader: GLASS_VERTEX_SHADER,
      fragmentShader: GLASS_SPHERE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
    });

    const tubeGlassMat = new THREE.ShaderMaterial({
      uniforms: {
        uEnvMap: { value: envTexture },
      },
      vertexShader: GLASS_VERTEX_SHADER,
      fragmentShader: GLASS_TUBE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });

    const dropletMat = new THREE.ShaderMaterial({
      uniforms: {
        uEnvMap: { value: envTexture },
        uHover: { value: 0.0 },
      },
      vertexShader: GLASS_VERTEX_SHADER,
      fragmentShader: GLASS_SPHERE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });

    return {
      sphereGeom,
      bondGeom,
      arcOuterGeom,
      arcInnerGeom,
      sphereGlassMat,
      hoverGlassMat,
      tubeGlassMat,
      dropletMat,
    };
  }, [compact, envTexture]);

  useEffect(() => {
    return () => {
      sharedAssets.sphereGeom.dispose();
      sharedAssets.bondGeom.dispose();
      sharedAssets.arcOuterGeom.dispose();
      sharedAssets.arcInnerGeom.dispose();
      sharedAssets.sphereGlassMat.dispose();
      sharedAssets.hoverGlassMat.dispose();
      sharedAssets.tubeGlassMat.dispose();
      sharedAssets.dropletMat.dispose();
    };
  }, [sharedAssets]);

  const defaultBondTint = useMemo(() => new THREE.Color('#F0ECFF'), []);
  const highlightBondTint = useMemo(() => new THREE.Color('#FFFFFF'), []);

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
        bondsMeshRef.current!.setColorAt(idx, defaultBondTint);
      });
      bondsMeshRef.current.instanceMatrix.needsUpdate = true;
      if (bondsMeshRef.current.instanceColor) {
        bondsMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (dropletsMeshRef.current) {
      network.droplets.forEach((d, idx) => {
        dummy.position.copy(d.basePos);
        dummy.quaternion.identity();
        dummy.scale.set(d.radius, d.radius, d.radius);
        dummy.updateMatrix();
        dropletsMeshRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      dropletsMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [network, defaultBondTint]);

  const tempDummy = useMemo(() => new THREE.Object3D(), []);
  const smoothTilt = useRef({ x: 0, y: 0 });
  const autoSpin = useRef({ x: 0.14, y: 0.36, z: -0.06 });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const root = rootGroupRef.current;
    if (!root) return;

    const drag = dragVelocityRef.current;
    const scrollProg = scrollProgressRef.current;

    if (!reducedMotion) {
      if (!drag.isDragging) {
        autoSpin.current.y += (0.13 + drag.vy) * dt;
        autoSpin.current.x += (0.045 + drag.vx) * dt;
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

      root.position.y = Math.sin(elapsed * 0.5) * 0.06 - scrollProg * 0.4;
      root.position.z = scrollProg * 0.45;
      root.rotation.x = autoSpin.current.x + smoothTilt.current.x + scrollProg * 0.25;
      root.rotation.y = autoSpin.current.y + smoothTilt.current.y + scrollProg * 0.5;
      root.rotation.z = autoSpin.current.z;

      if (arcGroupRef.current) {
        arcGroupRef.current.rotation.z = elapsed * 0.04;
        arcGroupRef.current.rotation.y = 0.24 + Math.sin(elapsed * 0.18) * 0.08;
      }
    } else {
      root.rotation.set(0.14 + scrollProg * 0.15, 0.36 + scrollProg * 0.25, -0.06);
    }

    const hovered = hoveredAtomRef.current;
    const prevHovered = prevHoveredAtomRef.current;

    if (hovered !== prevHovered) {
      if (prevHovered !== null) {
        const prevMesh = atomMeshRefs.current[prevHovered];
        if (prevMesh) prevMesh.material = sharedAssets.sphereGlassMat;
        if (bondsMeshRef.current) {
          network.atoms[prevHovered]?.neighborBondIds.forEach((bId) => {
            bondsMeshRef.current!.setColorAt(bId, defaultBondTint);
          });
        }
      }
      if (hovered !== null) {
        const nextMesh = atomMeshRefs.current[hovered];
        if (nextMesh) nextMesh.material = sharedAssets.hoverGlassMat;
        if (bondsMeshRef.current) {
          network.atoms[hovered]?.neighborBondIds.forEach((bId) => {
            bondsMeshRef.current!.setColorAt(bId, highlightBondTint);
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
        const targetMult = hovered === i ? 1.2 : 1.0;
        const pulse = reducedMotion ? 1.0 : 1.0 + Math.sin(elapsed * 1.1 + atom.phase) * 0.016;
        scales[i] = THREE.MathUtils.lerp(scales[i], targetMult * pulse, 0.14);
        const r = atom.radius * scales[i];
        mesh.scale.set(r, r, r);
      }
    }

    if (dropletsMeshRef.current && !reducedMotion) {
      network.droplets.forEach((d, idx) => {
        tempDummy.position.set(
          d.basePos.x + Math.sin(elapsed * d.speed + d.phase) * 0.1,
          d.basePos.y + Math.cos(elapsed * d.speed * 0.8 + d.phase) * 0.12,
          d.basePos.z + Math.sin(elapsed * d.speed * 0.6) * 0.08,
        );
        tempDummy.quaternion.identity();
        tempDummy.scale.set(d.radius, d.radius, d.radius);
        tempDummy.updateMatrix();
        dropletsMeshRef.current!.setMatrixAt(idx, tempDummy.matrix);
      });
      dropletsMeshRef.current.instanceMatrix.needsUpdate = true;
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
    <group ref={rootGroupRef} rotation={[0.14, 0.36, -0.06]}>
      {/* Smooth crystal-glass perimeter arcs defining a proper circular spherical contour */}
      <group ref={arcGroupRef} rotation={[0.06, 0.24, 0]}>
        <mesh geometry={sharedAssets.arcOuterGeom} material={sharedAssets.tubeGlassMat} />
        <mesh
          geometry={sharedAssets.arcInnerGeom}
          material={sharedAssets.tubeGlassMat}
          rotation={[0.42, -0.58, 0.18]}
        />
      </group>

      {/* Flared translucent glass-silver chemical bonds */}
      <instancedMesh
        ref={bondsMeshRef}
        args={[sharedAssets.bondGeom, sharedAssets.tubeGlassMat, network.bonds.length]}
        frustumCulled={false}
      />

      {/* Geodesic + internal crystal glass atoms (rendered back-to-front via transparent sorting) */}
      {network.atoms.map((atom, idx) => (
        <mesh
          key={atom.id}
          ref={(el) => {
            atomMeshRefs.current[idx] = el;
          }}
          position={atom.position}
          scale={atom.radius}
          geometry={sharedAssets.sphereGeom}
          material={sharedAssets.sphereGlassMat}
          onPointerOver={(e) => handleAtomOver(idx, e)}
          onPointerOut={() => handleAtomOut(idx)}
        />
      ))}

      {/* Subtle ambient glass bokeh droplets around perimeter */}
      <instancedMesh
        ref={dropletsMeshRef}
        args={[sharedAssets.sphereGeom, sharedAssets.dropletMat, network.droplets.length]}
        frustumCulled={false}
      />
    </group>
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
      aria-label="Interactive 3D glassmorphism molecular sphere"
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 11.7], fov: 40 }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.2,
        }}
      >
        <MolecularSphereAssembly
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
