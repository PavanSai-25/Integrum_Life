import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';

interface AtomNode {
  id: number;
  position: THREE.Vector3;
  baseScale: number;
  phase: number;
  shell: 'outer' | 'inner' | 'branch';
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

interface FloatingParticle {
  basePos: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
}

interface MolecularNetworkData {
  atoms: AtomNode[];
  bonds: BondEdge[];
  particles: FloatingParticle[];
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildMolecularNetwork(compact: boolean): MolecularNetworkData {
  const rand = seededRandom(201709);
  const atoms: AtomNode[] = [];

  const outerCount = compact ? 26 : 46;
  const innerCount = compact ? 10 : 16;
  const branchCount = compact ? 6 : 12;

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  // Outer Fibonacci shell with organic molecular variation
  for (let i = 0; i < outerCount; i++) {
    const y = 1 - (i / (outerCount - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i + (rand() - 0.5) * 0.28;
    const rad = 2.86 + (rand() - 0.5) * 0.34;

    atoms.push({
      id: atoms.length,
      position: new THREE.Vector3(Math.cos(theta) * r * rad, y * rad, Math.sin(theta) * r * rad),
      baseScale: 0.27 + rand() * 0.17,
      phase: rand() * Math.PI * 2,
      shell: 'outer',
      neighborBondIds: [],
    });
  }

  // Inner structural nodes for overlapping multi-layer depth
  for (let i = 0; i < innerCount; i++) {
    const y = 1 - (i / (innerCount - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i * 1.3 + (rand() - 0.5) * 0.4;
    const rad = 1.68 + (rand() - 0.5) * 0.32;

    atoms.push({
      id: atoms.length,
      position: new THREE.Vector3(Math.cos(theta) * r * rad, y * rad, Math.sin(theta) * r * rad),
      baseScale: 0.21 + rand() * 0.13,
      phase: rand() * Math.PI * 2,
      shell: 'inner',
      neighborBondIds: [],
    });
  }

  // Irregular protruding molecular branches kept safely within frustum
  for (let i = 0; i < branchCount; i++) {
    const anchor = atoms[Math.floor((i / branchCount) * outerCount)];
    const dir = anchor.position.clone().normalize();
    const offset = new THREE.Vector3(
      (rand() - 0.5) * 0.38,
      (rand() - 0.5) * 0.38,
      (rand() - 0.5) * 0.38,
    );
    const pos = anchor.position
      .clone()
      .addScaledVector(dir, 0.48 + rand() * 0.26)
      .add(offset);

    atoms.push({
      id: atoms.length,
      position: pos,
      baseScale: 0.16 + rand() * 0.1,
      phase: rand() * Math.PI * 2,
      shell: 'branch',
      neighborBondIds: [],
    });
  }

  // Connect nearby nodes into a cohesive chemical bond network
  const bonds: BondEdge[] = [];
  const edgeSet = new Set<string>();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < atoms.length; i++) {
    const source = atoms[i];
    const candidates: Array<{ j: number; dist: number }> = [];

    for (let j = 0; j < atoms.length; j++) {
      if (i === j) continue;
      const dist = source.position.distanceTo(atoms[j].position);
      const maxDist = source.shell === 'branch' || atoms[j].shell === 'branch' ? 1.55 : 2.15;
      if (dist > 0.55 && dist < maxDist) {
        candidates.push({ j, dist });
      }
    }

    candidates.sort((a, b) => a.dist - b.dist);
    const targetDegree = source.shell === 'branch' ? 1 : source.shell === 'inner' ? 3 : 4;

    for (let k = 0; k < candidates.length && source.neighborBondIds.length < targetDegree; k++) {
      const targetIdx = candidates[k].j;
      const target = atoms[targetIdx];
      if (target.neighborBondIds.length >= 5) continue;

      const key = i < targetIdx ? `${i}-${targetIdx}` : `${targetIdx}-${i}`;
      if (edgeSet.has(key)) continue;
      edgeSet.add(key);

      const pA = source.position;
      const pB = target.position;
      const dir = new THREE.Vector3().subVectors(pB, pA);
      const len = dir.length();
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());

      const bondId = bonds.length;
      bonds.push({
        id: bondId,
        a: i,
        b: targetIdx,
        mid,
        quat,
        length: Math.max(0.25, len - (source.baseScale + target.baseScale) * 0.36),
        radius: 0.044 + rand() * 0.024,
      });

      source.neighborBondIds.push(bondId);
      target.neighborBondIds.push(bondId);
    }
  }

  // Peripheral floating glass satellite particles (bounded safely within canvas frustum)
  const particleCount = compact ? 8 : 14;
  const particles: FloatingParticle[] = [];
  for (let i = 0; i < particleCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const rad = 3.05 + rand() * 0.55;
    particles.push({
      basePos: new THREE.Vector3(
        rad * Math.sin(phi) * Math.cos(theta),
        rad * Math.cos(phi) * 0.85,
        rad * Math.sin(phi) * Math.sin(theta),
      ),
      radius: 0.055 + rand() * 0.085,
      speed: 0.4 + rand() * 0.45,
      phase: rand() * Math.PI * 2,
    });
  }

  return { atoms, bonds, particles };
}

function createFlaredBondGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t - 0.5;
    const endFlare = Math.pow(Math.abs(y) * 2, 3.0) * 0.72;
    points.push(new THREE.Vector2(1.0 + endFlare, y));
  }
  const geom = new THREE.LatheGeometry(points, 14);
  geom.computeVertexNormals();
  return geom;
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
  const arcGroupRef = useRef<THREE.Group>(null);
  const bondsMeshRef = useRef<THREE.InstancedMesh>(null);
  const coreMeshRef = useRef<THREE.InstancedMesh>(null);
  const particlesMeshRef = useRef<THREE.InstancedMesh>(null);
  const atomMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const atomScaleCache = useRef<Float32Array | null>(null);
  const hoveredAtomRef = useRef<number | null>(null);
  const prevHoveredAtomRef = useRef<number | null>(null);

  const network = useMemo(() => buildMolecularNetwork(compact), [compact]);

  const sharedAssets = useMemo(() => {
    const seg = compact ? 20 : 28;
    const sphereGeom = new THREE.SphereGeometry(1, seg, seg);
    const coreGeom = new THREE.SphereGeometry(1, 16, 16);
    const bondGeom = createFlaredBondGeometry();
    const arcGeom = new THREE.TorusGeometry(3.22, 0.022, 20, 144);
    const arcSubGeom = new THREE.TorusGeometry(3.04, 0.015, 16, 128);

    // Translucent jewel sapphire-violet optical-glass outer shell with high-contrast speculars
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#4B58BA'),
      emissive: new THREE.Color('#3B358F'),
      emissiveIntensity: 0.15,
      transparent: true,
      opacity: 0.62,
      roughness: 0.02,
      metalness: 0.14,
      ior: 1.54,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      iridescence: 1.0,
      iridescenceIOR: 1.4,
      envMapIntensity: 4.5,
      depthWrite: false,
    });

    const hoverGlassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#6F82FF'),
      emissive: new THREE.Color('#7C74E8'),
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.85,
      roughness: 0.015,
      metalness: 0.18,
      ior: 1.56,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      iridescence: 1.0,
      envMapIntensity: 5.2,
      depthWrite: false,
    });

    // Polished liquid-chrome silver metallic chemical bonds
    const bondMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#EEF4FF'),
      metalness: 0.98,
      roughness: 0.06,
      envMapIntensity: 3.2,
    });

    // Reflective chrome-violet nucleus orb visible inside each glass atom
    const coreMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D5E3FF'),
      emissive: new THREE.Color('#6E68CC'),
      emissiveIntensity: 0.72,
      metalness: 0.94,
      roughness: 0.08,
      envMapIntensity: 3.4,
    });

    const arcMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E3ECFF'),
      emissive: new THREE.Color('#47429E'),
      emissiveIntensity: 0.22,
      metalness: 0.96,
      roughness: 0.05,
      clearcoat: 1.0,
      envMapIntensity: 3.2,
    });

    const particleMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#B5CAFF'),
      emissive: new THREE.Color('#7570B0'),
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.68,
      roughness: 0.03,
      metalness: 0.2,
      clearcoat: 1.0,
      envMapIntensity: 3.6,
    });

    return {
      sphereGeom,
      coreGeom,
      bondGeom,
      arcGeom,
      arcSubGeom,
      glassMat,
      hoverGlassMat,
      bondMat,
      coreMat,
      arcMat,
      particleMat,
    };
  }, [compact]);

  useEffect(() => {
    return () => {
      sharedAssets.sphereGeom.dispose();
      sharedAssets.coreGeom.dispose();
      sharedAssets.bondGeom.dispose();
      sharedAssets.arcGeom.dispose();
      sharedAssets.arcSubGeom.dispose();
      sharedAssets.glassMat.dispose();
      sharedAssets.hoverGlassMat.dispose();
      sharedAssets.bondMat.dispose();
      sharedAssets.coreMat.dispose();
      sharedAssets.arcMat.dispose();
      sharedAssets.particleMat.dispose();
    };
  }, [sharedAssets]);

  const defaultBondColor = useMemo(() => new THREE.Color('#C9D8FF'), []);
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

    if (coreMeshRef.current) {
      network.atoms.forEach((atom, idx) => {
        dummy.position.copy(atom.position);
        dummy.quaternion.identity();
        const r = atom.baseScale * 0.42;
        dummy.scale.set(r, r, r);
        dummy.updateMatrix();
        coreMeshRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      coreMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (particlesMeshRef.current) {
      network.particles.forEach((p, idx) => {
        dummy.position.copy(p.basePos);
        dummy.quaternion.identity();
        dummy.scale.set(p.radius, p.radius, p.radius);
        dummy.updateMatrix();
        particlesMeshRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      particlesMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [network, defaultBondColor]);

  const tempDummy = useMemo(() => new THREE.Object3D(), []);
  const smoothTilt = useRef({ x: 0, y: 0 });
  const autoSpin = useRef({ x: 0.18, y: 0.35 });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const root = rootGroupRef.current;
    if (!root) return;

    const drag = dragVelocityRef.current;
    const scrollProg = scrollProgressRef.current;

    if (!reducedMotion) {
      if (!drag.isDragging) {
        autoSpin.current.y += (0.14 + drag.vy) * dt;
        autoSpin.current.x += (0.045 + drag.vx) * dt;
        drag.vx *= 0.94;
        drag.vy *= 0.94;
      } else {
        autoSpin.current.y += drag.vy;
        autoSpin.current.x += drag.vx;
      }

      smoothTilt.current.x = THREE.MathUtils.lerp(
        smoothTilt.current.x,
        pointerOffsetRef.current.y * 0.16,
        0.06,
      );
      smoothTilt.current.y = THREE.MathUtils.lerp(
        smoothTilt.current.y,
        pointerOffsetRef.current.x * 0.22,
        0.06,
      );

      root.position.y = Math.sin(elapsed * 0.55) * 0.12 - scrollProg * 0.55;
      root.position.z = scrollProg * 0.65;
      root.rotation.x = autoSpin.current.x + smoothTilt.current.x + scrollProg * 0.35;
      root.rotation.y = autoSpin.current.y + smoothTilt.current.y + scrollProg * 0.7;

      if (arcGroupRef.current) {
        arcGroupRef.current.rotation.z = elapsed * 0.08;
        arcGroupRef.current.rotation.x = Math.sin(elapsed * 0.25) * 0.15;
      }
    } else {
      root.rotation.set(0.2 + scrollProg * 0.2, 0.4 + scrollProg * 0.35, 0);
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
        const targetMult = hovered === i ? 1.32 : 1.0;
        const microFloat = reducedMotion ? 1.0 : 1.0 + Math.sin(elapsed * 1.4 + atom.phase) * 0.03;
        scales[i] = THREE.MathUtils.lerp(scales[i], targetMult * microFloat, 0.14);
        const finalScale = atom.baseScale * scales[i];
        mesh.scale.set(finalScale, finalScale, finalScale);
      }
    }

    if (!reducedMotion && particlesMeshRef.current) {
      for (let i = 0; i < network.particles.length; i++) {
        const p = network.particles[i];
        tempDummy.position.set(
          p.basePos.x + Math.sin(elapsed * p.speed + p.phase) * 0.16,
          p.basePos.y + Math.cos(elapsed * p.speed * 0.9 + p.phase) * 0.18,
          p.basePos.z + Math.sin(elapsed * p.speed * 0.7 + p.phase) * 0.14,
        );
        tempDummy.quaternion.identity();
        tempDummy.scale.set(p.radius, p.radius, p.radius);
        tempDummy.updateMatrix();
        particlesMeshRef.current.setMatrixAt(i, tempDummy.matrix);
      }
      particlesMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const handleAtomOver = (index: number, e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hoveredAtomRef.current = index;
    document.body.style.cursor = 'pointer';
  };

  const handleAtomOut = (index: number) => {
    if (hoveredAtomRef.current === index) {
      hoveredAtomRef.current = null;
      document.body.style.cursor = '';
    }
  };

  useEffect(() => {
    return () => {
      document.body.style.cursor = '';
    };
  }, []);

  return (
    <group ref={rootGroupRef}>
      {/* Instanced Metallic Chemical Bonds */}
      <instancedMesh
        ref={bondsMeshRef}
        args={[sharedAssets.bondGeom, sharedAssets.bondMat, network.bonds.length]}
        frustumCulled={false}
      />

      {/* Instanced Metallic Reflective Inner Atom Cores */}
      <instancedMesh
        ref={coreMeshRef}
        args={[sharedAssets.coreGeom, sharedAssets.coreMat, network.atoms.length]}
        frustumCulled={false}
      />

      {/* Interactive Glossy Optical-Glass Atoms */}
      {network.atoms.map((atom, idx) => (
        <mesh
          key={atom.id}
          ref={(el) => {
            atomMeshRefs.current[idx] = el;
          }}
          position={atom.position}
          scale={atom.baseScale}
          geometry={sharedAssets.sphereGeom}
          material={sharedAssets.glassMat}
          onPointerOver={(e) => handleAtomOver(idx, e)}
          onPointerOut={() => handleAtomOut(idx)}
        />
      ))}

      {/* Glossy Outer Orbital Arc Filaments */}
      <group ref={arcGroupRef}>
        <mesh
          geometry={sharedAssets.arcGeom}
          material={sharedAssets.arcMat}
          rotation={[0.42, 0.35, 0.2]}
        />
        <mesh
          geometry={sharedAssets.arcSubGeom}
          material={sharedAssets.arcMat}
          rotation={[-0.65, 0.85, -0.3]}
        />
      </group>

      {/* Ambient Floating Molecular Particles */}
      <instancedMesh
        ref={particlesMeshRef}
        args={[sharedAssets.sphereGeom, sharedAssets.particleMat, network.particles.length]}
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
      aria-label="Interactive 3D molecular sphere"
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 12.6], fov: 42 }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.25,
        }}
      >
        <ambientLight intensity={0.35} color="#A5B4FC" />
        <directionalLight position={[-6, 7, 8]} intensity={3.4} color="#FFFFFF" />
        <directionalLight position={[6, -5, 3]} intensity={2.2} color="#88B1CD" />
        <pointLight position={[-5, -2, 6]} intensity={26} distance={20} color="#7C75D6" />
        <pointLight position={[2, 5, 7]} intensity={24} distance={18} color="#93C5FD" />

        <Environment resolution={256} frames={1}>
          <color attach="background" args={['#0B0928']} />
          <Lightformer
            form="circle"
            intensity={7.2}
            color="#FFFFFF"
            scale={[9, 4.5, 1]}
            position={[-4.5, 5.5, 6]}
          />
          <Lightformer
            form="rect"
            intensity={5.4}
            color="#88B1CD"
            scale={[10, 4.5, 1]}
            position={[6, 2, 4]}
          />
          <Lightformer
            form="circle"
            intensity={4.2}
            color="#A59DFF"
            scale={[7, 5, 1]}
            position={[-5, -4, 3]}
          />
          <Lightformer
            form="rect"
            intensity={4.0}
            color="#60A5FA"
            scale={[10, 2.5, 1]}
            position={[0, -6, 3]}
          />
        </Environment>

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
