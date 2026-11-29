import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';

interface AtomNode {
  id: number;
  position: THREE.Vector3;
  radius: number;
  phase: number;
  layer: 'outer' | 'mid' | 'inner';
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
 * Generates a dense, genuinely 3D spherical molecular globe combining:
 * 1) Multi-shell Fibonacci sphere distribution (equal X/Y/Z bounds -> true globe)
 * 2) Controlled organic perturbation and spatially bounded molecular clustering
 *    (adjacent valence-capped bonds, no distant cross-sphere rods, no rigid cage).
 */
function buildMolecularNetwork(compact: boolean): MolecularNetworkData {
  const rand = seededRandom(731903);
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];
  const edgeSet = new Set<string>();
  const up = new THREE.Vector3(0, 1, 0);

  const OUTER_RADIUS = 3.28;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  const addShell = (
    count: number,
    baseRadius: number,
    radialJitter: number,
    tangentJitter: number,
    sizeRange: [number, number],
    layer: AtomNode['layer'],
    phaseOffset: number,
  ) => {
    for (let i = 0; i < count; i++) {
      const y = 1 - ((i + 0.5) / count) * 2;
      const rXZ = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i + phaseOffset;

      const unit = new THREE.Vector3(
        Math.cos(theta) * rXZ,
        y,
        Math.sin(theta) * rXZ,
      );

      // Add subtle tangent organic irregularity while keeping global 1:1:1 sphericity
      const jitter = new THREE.Vector3(
        (rand() - 0.5) * tangentJitter,
        (rand() - 0.5) * tangentJitter,
        (rand() - 0.5) * tangentJitter,
      );
      const dir = unit.clone().add(jitter).normalize();
      const rad = baseRadius + (rand() - 0.5) * radialJitter;
      const pos = dir.multiplyScalar(rad);

      // Prevent overlapping atoms
      const minGap = compact ? 0.58 : 0.48;
      let tooClose = false;
      for (let k = 0; k < atoms.length; k++) {
        if (atoms[k].position.distanceToSquared(pos) < minGap * minGap) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const radius = sizeRange[0] + rand() * (sizeRange[1] - sizeRange[0]);
      atoms.push({
        id: atoms.length,
        position: pos,
        radius,
        phase: rand() * Math.PI * 2,
        layer,
        neighborBondIds: [],
      });
    }
  };

  // Multi-shell Fibonacci distribution for consistent density across the entire globe
  addShell(
    compact ? 38 : 78,
    OUTER_RADIUS,
    0.42,
    0.22,
    compact ? [0.16, 0.27] : [0.15, 0.27],
    'outer',
    0,
  );
  addShell(
    compact ? 18 : 38,
    OUTER_RADIUS * 0.65,
    0.4,
    0.26,
    compact ? [0.17, 0.28] : [0.16, 0.28],
    'mid',
    1.1,
  );
  addShell(
    compact ? 8 : 16,
    OUTER_RADIUS * 0.32,
    0.3,
    0.24,
    compact ? [0.18, 0.3] : [0.18, 0.3],
    'inner',
    2.3,
  );

  // Add central focal atom if well separated
  let centerFree = true;
  for (let i = 0; i < atoms.length; i++) {
    if (atoms[i].position.length() < 0.65) {
      centerFree = false;
      break;
    }
  }
  if (centerFree) {
    atoms.push({
      id: atoms.length,
      position: new THREE.Vector3(0, 0, 0),
      radius: 0.28,
      phase: 0,
      layer: 'inner',
      neighborBondIds: [],
    });
  }

  // Controlled organic molecular graph: connect only spatially adjacent atoms,
  // mixing valence 2, 3, and 4 so it reads as interconnected chemical clusters
  // rather than a uniform triangulated geodesic wireframe.
  const maxBondLen = compact ? 1.48 : 1.24;
  const minBondLen = 0.52;

  const tryBond = (i: number, j: number) => {
    if (i === j) return false;
    const key = i < j ? `${i}-${j}` : `${j}-${i}`;
    if (edgeSet.has(key)) return false;

    const a = atoms[i];
    const b = atoms[j];
    const delta = new THREE.Vector3().subVectors(b.position, a.position);
    const dist = delta.length();
    if (dist < minBondLen || dist > maxBondLen) return false;

    edgeSet.add(key);

    // Dock bond endpoints cleanly inside adjacent glass spheres
    const embedA = a.radius * 0.55;
    const embedB = b.radius * 0.55;
    const dir = delta.clone().normalize();
    const start = a.position.clone().addScaledVector(dir, embedA);
    const end = b.position.clone().addScaledVector(dir, -embedB);
    const span = Math.max(0.18, start.distanceTo(end));
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir);

    const bondId = bonds.length;
    bonds.push({
      id: bondId,
      a: i,
      b: j,
      mid,
      quat,
      length: span,
      radius: compact ? 0.029 : 0.025, // consistent thin chrome cylinder
    });

    a.neighborBondIds.push(bondId);
    b.neighborBondIds.push(bondId);
    return true;
  };

  for (let i = 0; i < atoms.length; i++) {
    const source = atoms[i];
    const candidates: Array<{ j: number; dist: number }> = [];

    for (let j = 0; j < atoms.length; j++) {
      if (i === j) continue;
      const dist = source.position.distanceTo(atoms[j].position);
      if (dist >= minBondLen && dist <= maxBondLen) {
        candidates.push({ j, dist });
      }
    }

    candidates.sort((a, b) => a.dist - b.dist);

    // Organic chemical valence variation (2-4 neighbors) avoids rigid repeating lattice
    const targetDegree = source.layer === 'inner' ? 4 : rand() < 0.25 ? 2 : 3;

    for (let k = 0; k < candidates.length && source.neighborBondIds.length < targetDegree; k++) {
      const targetIdx = candidates[k].j;
      if (atoms[targetIdx].neighborBondIds.length >= 4) continue;
      // Small stochastic skip on 3rd neighbor creates organic molecular cluster openings
      if (k === 2 && rand() < 0.22) continue;
      tryBond(i, targetIdx);
    }

    // Ensure no orphan floating atoms remain disconnected
    if (source.neighborBondIds.length === 0 && candidates.length > 0) {
      tryBond(i, candidates[0].j);
    }
  }

  // Re-center exact geometric centroid to (0, 0, 0) for symmetrical rotation
  const centroid = new THREE.Vector3();
  for (const a of atoms) centroid.add(a.position);
  centroid.divideScalar(atoms.length);
  for (const a of atoms) a.position.sub(centroid);
  for (const b of bonds) b.mid.sub(centroid);

  return { atoms, bonds };
}

/**
 * Slim polished cylindrical bond geometry with subtle rounded socket fillets
 * at both endpoints (thin elegant chemical bonds, not heavy support pipes).
 */
function createThinChromeBondGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t - 0.5;
    const endDist = Math.abs(y) * 2; // 0 middle -> 1 at socket
    const endFillet = endDist > 0.78 ? Math.pow((endDist - 0.78) / 0.22, 2) * 0.42 : 0;
    points.push(new THREE.Vector2(1.0 + endFillet, y));
  }
  const geom = new THREE.LatheGeometry(points, 14);
  geom.computeVertexNormals();
  return geom;
}

/**
 * High-luminance studio cyclorama texture mapped into <Environment>
 * providing white softbox panes, ice-blue & silver sky gradients,
 * and soft violet/lavender environmental fill without dark black voids.
 */
function createLuminousHdrTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Rich twilight indigo-violet studio cyclorama keeps clear glass interiors
  // transparent (no white washout) while sharp softboxes gleam vividly on rims.
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#46549E');
  grad.addColorStop(0.24, '#242B68');
  grad.addColorStop(0.5, '#171C4B');
  grad.addColorStop(0.76, '#272E6E');
  grad.addColorStop(1.0, '#5064AB');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Soft violet-lavender lateral reflection arc
  const violetFill = ctx.createRadialGradient(365, 142, 10, 365, 142, 115);
  violetFill.addColorStop(0, 'rgba(170, 154, 255, 0.72)');
  violetFill.addColorStop(1, 'rgba(170, 154, 255, 0)');
  ctx.fillStyle = violetFill;
  ctx.fillRect(0, 0, 512, 256);

  // Cool ice-blue side studio key glow
  const iceFill = ctx.createRadialGradient(135, 96, 8, 135, 96, 95);
  iceFill.addColorStop(0, 'rgba(162, 212, 255, 0.72)');
  iceFill.addColorStop(1, 'rgba(162, 212, 255, 0)');
  ctx.fillStyle = iceFill;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp white overhead 2x3 studio softbox window reflections
  ctx.fillStyle = '#FFFFFF';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(58 + col * 34, 32 + row * 22, 27, 16);
    }
  }

  // Secondary bright silver rim softbox
  ctx.fillStyle = '#F2F7FF';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillRect(348 + col * 34, 46 + row * 20, 27, 14);
    }
  }

  // Crisp icy silver lower lens caustic ribbon
  const lowerRibbon = ctx.createLinearGradient(90, 0, 420, 0);
  lowerRibbon.addColorStop(0, 'rgba(200, 226, 255, 0)');
  lowerRibbon.addColorStop(0.5, 'rgba(240, 248, 255, 0.92)');
  lowerRibbon.addColorStop(1, 'rgba(200, 226, 255, 0)');
  ctx.fillStyle = lowerRibbon;
  ctx.fillRect(90, 206, 330, 11);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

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
  const hdrTexture = useMemo(() => createLuminousHdrTexture(), []);

  useEffect(() => {
    return () => {
      hdrTexture.dispose();
    };
  }, [hdrTexture]);

  const sharedAssets = useMemo(() => {
    const seg = compact ? 18 : 26;
    const sphereGeom = new THREE.SphereGeometry(1, seg, seg);
    const bondGeom = createThinChromeBondGeometry();

    // Crystal-clear high-transmission optical glass: crisp studio softboxes,
    // silver/ice-blue/lavender Fresnel rims, transparent interior over lab backdrop
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FFFFFF'),
      attenuationColor: new THREE.Color('#C4D6FF'),
      attenuationDistance: 4.5,
      transmission: 0.94,
      thickness: 0.95,
      ior: 1.54,
      roughness: 0.015,
      metalness: 0.02,
      reflectivity: 1.0,
      specularIntensity: 1.0,
      specularColor: new THREE.Color('#FFFFFF'),
      clearcoat: 1.0,
      clearcoatRoughness: 0.012,
      iridescence: 0.14,
      iridescenceIOR: 1.34,
      envMapIntensity: 1.5,
    });

    const hoverGlassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FFFFFF'),
      attenuationColor: new THREE.Color('#D5DCFF'),
      attenuationDistance: 3.5,
      transmission: 0.85,
      thickness: 1.1,
      ior: 1.56,
      roughness: 0.01,
      metalness: 0.08,
      reflectivity: 1.0,
      specularIntensity: 1.0,
      specularColor: new THREE.Color('#FFFFFF'),
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      iridescence: 0.75,
      iridescenceIOR: 1.38,
      envMapIntensity: 2.5,
    });

    // Thin mirror-polished chrome silver bonds
    const bondMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F2F6FC'),
      emissive: new THREE.Color('#8FA3CC'),
      emissiveIntensity: 0.24,
      metalness: 0.96,
      roughness: 0.09,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.4,
    });

    return {
      sphereGeom,
      bondGeom,
      glassMat,
      hoverGlassMat,
      bondMat,
    };
  }, [compact]);

  useEffect(() => {
    return () => {
      sharedAssets.sphereGeom.dispose();
      sharedAssets.bondGeom.dispose();
      sharedAssets.glassMat.dispose();
      sharedAssets.hoverGlassMat.dispose();
      sharedAssets.bondMat.dispose();
    };
  }, [sharedAssets]);

  const defaultBondColor = useMemo(() => new THREE.Color('#EFF4FC'), []);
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
  const autoSpin = useRef({ x: 0.18, y: 0.4, z: -0.05 });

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

      root.position.y = Math.sin(elapsed * 0.52) * 0.07 - scrollProg * 0.4;
      root.position.z = scrollProg * 0.45;
      root.rotation.x = autoSpin.current.x + smoothTilt.current.x + scrollProg * 0.25;
      root.rotation.y = autoSpin.current.y + smoothTilt.current.y + scrollProg * 0.5;
      root.rotation.z = autoSpin.current.z + Math.sin(elapsed * 0.28) * 0.04;
    } else {
      root.rotation.set(0.18 + scrollProg * 0.15, 0.4 + scrollProg * 0.25, -0.05);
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
        const targetMult = hovered === i ? 1.26 : 1.0;
        const pulse = reducedMotion ? 1.0 : 1.0 + Math.sin(elapsed * 1.15 + atom.phase) * 0.018;
        scales[i] = THREE.MathUtils.lerp(scales[i], targetMult * pulse, 0.14);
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
      {/* Crisp high-contrast HDR studio dome without diffuse washout */}
      <Environment resolution={512} frames={1}>
        <mesh scale={80}>
          <sphereGeometry args={[1, 48, 32]} />
          <meshBasicMaterial map={hdrTexture} side={THREE.BackSide} />
        </mesh>
      </Environment>

      <group ref={rootGroupRef} rotation={[0.18, 0.4, -0.05]}>
        {/* Thin Polished Silver/Chrome Molecular Bonds */}
        <instancedMesh
          ref={bondsMeshRef}
          args={[sharedAssets.bondGeom, sharedAssets.bondMat, network.bonds.length]}
          frustumCulled={false}
        />

        {/* Dense 3D Spherical Transparent Glass Atoms */}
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
      aria-label="Interactive 3D transparent glass and silver molecular globe"
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 11.4], fov: 40 }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
      >
        <ambientLight intensity={0.12} color="#E6EEFF" />
        <directionalLight position={[-6, 7, 9]} intensity={1.7} color="#FFFFFF" />
        <directionalLight position={[6, -5, 4]} intensity={1.15} color="#B8D6F8" />
        <directionalLight position={[-4, -6, 3]} intensity={0.95} color="#A89CFF" />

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
