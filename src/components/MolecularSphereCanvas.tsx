import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';

interface AtomNode {
  id: number;
  position: THREE.Vector3;
  radius: number;
  phase: number;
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
 * Builds a clean, spacious, GENUINELY HOLLOW 3D molecular sphere:
 * - Zero interior/center clutter: every molecule sits cleanly on the spherical shell
 *   (detail=1 icosahedron projected onto R = 3.72 on desktop / 3.45 on compact) so
 *   you see cleanly through the front glass lattice to the softly recessed back shell.
 * - Balanced atom diameters (0.29 - 0.39) with wide open pentagonal/hexagonal spacing.
 */
function buildHollowMolecularSphere(compact: boolean): MolecularNetworkData {
  const rand = seededRandom(884213);
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];
  const edgeSet = new Set<string>();
  const up = new THREE.Vector3(0, 1, 0);

  const SPHERE_R = compact ? 3.42 : 3.72;

  const ico = new THREE.IcosahedronGeometry(SPHERE_R, 1);
  const posAttr = ico.getAttribute('position');
  const vertexMap = new Map<string, number>();

  for (let i = 0; i < posAttr.count; i++) {
    const v = new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    const key = `${Math.round(v.x * 100)},${Math.round(v.y * 100)},${Math.round(v.z * 100)}`;
    if (!vertexMap.has(key)) {
      const id = atoms.length;
      vertexMap.set(key, id);
      atoms.push({
        id,
        position: v,
        radius: (compact ? 0.27 : 0.3) + rand() * 0.09,
        phase: rand() * Math.PI * 2,
        neighborBondIds: [],
      });
    }
  }
  ico.dispose();

  const addBond = (aIdx: number, bIdx: number) => {
    if (aIdx === bIdx) return;
    const key = aIdx < bIdx ? `${aIdx}-${bIdx}` : `${bIdx}-${aIdx}`;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);

    const a = atoms[aIdx];
    const b = atoms[bIdx];
    const delta = new THREE.Vector3().subVectors(b.position, a.position);
    const dir = delta.clone().normalize();

    // Anchor bond endpoints smoothly right at the outer curved surface tangent
    // (Pythagorean collar intersection) while renderOrder=1 spheres + renderOrder=2 bonds
    // prevent any back-facing bond from bleeding inside front spheres.
    const bondRadius = compact ? 0.032 : 0.036;
    const collarRadius = bondRadius * 1.38;
    const seatA =
      Math.sqrt(Math.max(0.01, a.radius * a.radius - collarRadius * collarRadius)) - 0.012;
    const seatB =
      Math.sqrt(Math.max(0.01, b.radius * b.radius - collarRadius * collarRadius)) - 0.012;

    const start = a.position.clone().addScaledVector(dir, seatA);
    const end = b.position.clone().addScaledVector(dir, -seatB);
    const span = Math.max(0.25, start.distanceTo(end));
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
      radius: bondRadius,
    });

    a.neighborBondIds.push(bondId);
    b.neighborBondIds.push(bondId);
  };

  // Connect only spherical surface neighbors (hollow geodesic-molecular architecture)
  const minChord = SPHERE_R * 0.42;
  const maxChord = SPHERE_R * 0.67;

  for (let i = 0; i < atoms.length; i++) {
    for (let j = i + 1; j < atoms.length; j++) {
      const d = atoms[i].position.distanceTo(atoms[j].position);
      if (d > minChord && d < maxChord) {
        addBond(i, j);
      }
    }
  }

  // Keep only 3 subtle ambient bokeh orbs softly clear of the sphere rim (never overlapping joints)
  const dropletCount = compact ? 2 : 3;
  const droplets: FloatingDroplet[] = [];
  for (let i = 0; i < dropletCount; i++) {
    const theta = 2.45 + i * 0.42 + rand() * 0.15;
    const phi = 0.85 + i * 0.55;
    const rad = SPHERE_R + 0.52 + rand() * 0.18;
    droplets.push({
      basePos: new THREE.Vector3(
        rad * Math.sin(phi) * Math.cos(theta),
        rad * Math.cos(phi) * 0.85,
        rad * Math.sin(phi) * Math.sin(theta),
      ),
      radius: 0.1 + rand() * 0.06,
      speed: 0.28 + rand() * 0.25,
      phase: rand() * Math.PI * 2,
    });
  }

  return { atoms, bonds, droplets };
}

/**
 * Wide liquid-bell hourglass bond geometry whose curvature blends cleanly
 * into adjacent spherical sockets without sharp step edges.
 */
function createSeamlessBondGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t - 0.5;
    const endNorm = Math.abs(y) * 2;
    const flare = Math.pow(endNorm, 2.4) * 0.38;
    points.push(new THREE.Vector2(1.0 + flare, y));
  }
  const geom = new THREE.LatheGeometry(points, 22);
  geom.computeVertexNormals();
  return geom;
}

/**
 * High-contrast pearl-silver & royal amethyst-violet studio reflection dome
 * calibrated for bright glossy glassmorphism highlights.
 */
function createGlassmorphismStudioEnv(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#FFFFFF');
  grad.addColorStop(0.18, '#ECE7FF');
  grad.addColorStop(0.42, '#352A7D');
  grad.addColorStop(0.52, '#161144');
  grad.addColorStop(0.68, '#6557C2');
  grad.addColorStop(0.86, '#D9CEFF');
  grad.addColorStop(1.0, '#FAF8FF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Bright amethyst-lavender side glow
  const violetGlow = ctx.createRadialGradient(355, 138, 10, 355, 138, 132);
  violetGlow.addColorStop(0, 'rgba(224, 208, 255, 0.96)');
  violetGlow.addColorStop(0.5, 'rgba(158, 138, 248, 0.6)');
  violetGlow.addColorStop(1, 'rgba(139, 132, 232, 0)');
  ctx.fillStyle = violetGlow;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp white-pearl key bloom
  const pearlGlow = ctx.createRadialGradient(132, 78, 8, 132, 78, 112);
  pearlGlow.addColorStop(0, 'rgba(255, 252, 255, 0.95)');
  pearlGlow.addColorStop(1, 'rgba(228, 220, 255, 0)');
  ctx.fillStyle = pearlGlow;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp studio softbox key windows for glossy lens shine
  ctx.fillStyle = '#FFFFFF';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(56 + col * 34, 28 + row * 22, 28, 17);
    }
  }

  // Secondary rim softbox
  ctx.fillStyle = '#FFFFFF';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillRect(346 + col * 34, 42 + row * 20, 28, 16);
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
  varying float vLocalY;

  void main() {
    vLocalY = position.y;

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
  varying float vLocalY;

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

    vec3 reflected = texture2D(uEnvMap, dirToEquirectUV(reflect(-V, N))).rgb;

    // Optical glass depth gradient: rich amethyst-indigo inner ring -> luminous pearl center
    float innerContrast = smoothstep(0.14, 0.44, ndotv);
    vec3 glassBody = refracted * mix(vec3(0.46, 0.38, 0.92), vec3(1.12, 1.08, 1.24), innerContrast);

    // Razor-sharp Fresnel crystal rim shine
    float fresnel = pow(1.0 - ndotv, 2.25);
    vec3 rimGlowColor = mix(vec3(0.86, 0.78, 1.0), vec3(1.0, 0.99, 1.0), fresnel);

    // High-gloss dual specular studio highlights for extra crystal shine
    vec3 keyDir = normalize(vec3(-0.48, 0.62, 0.68));
    float keySpec = pow(max(dot(N, normalize(keyDir + V)), 0.0), 130.0) * 2.35;

    vec3 secDir = normalize(vec3(0.55, -0.45, 0.58));
    float secSpec = pow(max(dot(N, normalize(secDir + V)), 0.0), 46.0) * 1.05;

    vec3 finalColor = mix(glassBody, reflected * 1.18, clamp(fresnel * 1.25, 0.0, 0.96));
    finalColor += rimGlowColor * (fresnel * 0.62);
    finalColor += vec3(1.0, 0.99, 1.0) * keySpec + vec3(0.88, 0.78, 1.0) * secSpec;

    // Subtle 3D depth separation: front hemisphere shines crisply, back hemisphere recedes softly
    // reinforcing the hollow spherical volume without stealing focus behind front joints
    float depthCue = smoothstep(-3.8, 2.4, vWorldPos.z);
    finalColor *= mix(0.55, 1.06, depthCue);

    finalColor = mix(finalColor, finalColor * 1.32 + vec3(0.26, 0.22, 0.52), uHover);

    float alpha = clamp(mix(0.2, 0.96, fresnel * 1.18 + keySpec * 0.55), 0.0, 0.98);
    alpha *= mix(0.4, 1.0, depthCue);
    alpha = max(alpha, uHover * 0.85);

    gl_FragColor = vec4(finalColor * vInstanceTint, alpha);
  }
`;

const GLASS_BOND_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uEnvMap;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vInstanceTint;
  varying float vLocalY;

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

    float fresnel = pow(1.0 - ndotv, 1.85);
    vec3 edgeHighlight = mix(vec3(0.85, 0.78, 1.0), vec3(1.0, 1.0, 1.0), fresnel);

    vec3 keyDir = normalize(vec3(-0.5, 0.65, 0.65));
    float spec = pow(max(dot(N, normalize(keyDir + V)), 0.0), 80.0) * 0.72;

    vec3 col = mix(refr * vec3(0.74, 0.68, 1.06), refl * 1.08, fresnel);
    col += edgeHighlight * (fresnel * 0.45) + vec3(0.98, 0.97, 1.0) * spec;

    float depthCue = smoothstep(-3.8, 2.4, vWorldPos.z);
    col *= mix(0.52, 1.04, depthCue);

    float alpha = clamp(mix(0.24, 0.88, fresnel * 1.1 + spec * 0.35), 0.0, 0.92);
    alpha *= mix(0.38, 1.0, depthCue);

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
  const bondsMeshRef = useRef<THREE.InstancedMesh>(null);
  const dropletsMeshRef = useRef<THREE.InstancedMesh>(null);
  const atomMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const atomScaleCache = useRef<Float32Array | null>(null);
  const hoveredAtomRef = useRef<number | null>(null);
  const prevHoveredAtomRef = useRef<number | null>(null);

  const network = useMemo(() => buildHollowMolecularSphere(compact), [compact]);
  const envTexture = useMemo(() => createGlassmorphismStudioEnv(), []);

  useEffect(() => {
    return () => {
      envTexture.dispose();
    };
  }, [envTexture]);

  const sharedAssets = useMemo(() => {
    const seg = compact ? 22 : 34;
    const sphereGeom = new THREE.SphereGeometry(1, seg, seg);
    const bondGeom = createSeamlessBondGeometry();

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

    const bondGlassMat = new THREE.ShaderMaterial({
      uniforms: {
        uEnvMap: { value: envTexture },
      },
      vertexShader: GLASS_VERTEX_SHADER,
      fragmentShader: GLASS_BOND_FRAGMENT_SHADER,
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
      sphereGlassMat,
      hoverGlassMat,
      bondGlassMat,
      dropletMat,
    };
  }, [compact, envTexture]);

  useEffect(() => {
    return () => {
      sharedAssets.sphereGeom.dispose();
      sharedAssets.bondGeom.dispose();
      sharedAssets.sphereGlassMat.dispose();
      sharedAssets.hoverGlassMat.dispose();
      sharedAssets.bondGlassMat.dispose();
      sharedAssets.dropletMat.dispose();
    };
  }, [sharedAssets]);

  const defaultBondTint = useMemo(() => new THREE.Color('#F2EEFF'), []);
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
        autoSpin.current.y += (0.12 + drag.vy) * dt;
        autoSpin.current.x += (0.042 + drag.vx) * dt;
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
      {/* Hollow shell of crystal glass atoms rendered first (renderOrder=1, depthWrite=true)
          so hardware depth testing cleanly clips bonds at the exact 3D curved sphere wall */}
      {network.atoms.map((atom, idx) => (
        <mesh
          key={atom.id}
          ref={(el) => {
            atomMeshRefs.current[idx] = el;
          }}
          position={atom.position}
          scale={atom.radius}
          renderOrder={1}
          geometry={sharedAssets.sphereGeom}
          material={sharedAssets.sphereGlassMat}
          onPointerOver={(e) => handleAtomOver(idx, e)}
          onPointerOut={() => handleAtomOut(idx)}
        />
      ))}

      {/* Seamless flared glass bonds rendered at renderOrder=2 against sphere Z-buffer */}
      <instancedMesh
        ref={bondsMeshRef}
        renderOrder={2}
        args={[sharedAssets.bondGeom, sharedAssets.bondGlassMat, network.bonds.length]}
        frustumCulled={false}
      />

      {/* Subtle ambient glass droplets */}
      <instancedMesh
        ref={dropletsMeshRef}
        renderOrder={3}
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
      aria-label="Interactive 3D hollow glassmorphism molecular sphere"
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 12.0], fov: 42 }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.24,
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
