import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";

const RANGE = 6;
const height = (x, z) => 0.06 * (x * x + z * z) - 0.9 * Math.cos(1.3 * x) * Math.cos(1.3 * z) + 0.9;

function Landscape() {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(RANGE * 2, RANGE * 2, 64, 64);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial color="#143559" roughness={0.9} transparent opacity={0.85} />
      </mesh>
      <mesh geometry={geometry} position={[0, 0.01, 0]}>
        <meshBasicMaterial color="#22456a" wireframe />
      </mesh>
    </group>
  );
}

function Particles({ params, seed }) {
  const mesh = useRef();
  const best = useRef();
  const state = useMemo(() => {
    let s = seed * 9301 + 49297;
    const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const fresh = () => {
      const n = 32;
      const pos = Array.from({ length: n }, () => [(rand() * 2 - 1) * RANGE, (rand() * 2 - 1) * RANGE]);
      const vel = Array.from({ length: n }, () => [(rand() * 2 - 1) * 0.3, (rand() * 2 - 1) * 0.3]);
      const pbest = pos.map((p) => [...p]);
      const pfit = pos.map((p) => height(p[0], p[1]));
      const g = pfit.indexOf(Math.min(...pfit));
      return { n, pos, vel, pbest, pfit, gbest: [...pbest[g]], gfit: pfit[g], t: 0, iter: 0 };
    };
    return { ...fresh(), rand, fresh };
  }, [seed]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, dt) => {
    const s = state;
    s.t += dt;
    if (s.iter >= 200 && s.t > 2.5) Object.assign(s, s.fresh());
    if (s.t > 0.16 && s.iter < 200) {
      s.t = 0;
      s.iter += 1;
      const w = params.wMax - (params.wMax - params.wMin) * (s.iter / 200);
      for (let i = 0; i < s.n; i++) {
        for (let d = 0; d < 2; d++) {
          s.vel[i][d] = w * s.vel[i][d] + params.c1 * s.rand() * (s.pbest[i][d] - s.pos[i][d]) + params.c2 * s.rand() * (s.gbest[d] - s.pos[i][d]);
          s.vel[i][d] = Math.max(-1.2, Math.min(1.2, s.vel[i][d]));
          s.pos[i][d] = Math.max(-RANGE, Math.min(RANGE, s.pos[i][d] + s.vel[i][d] * 0.18));
        }
        const f = height(s.pos[i][0], s.pos[i][1]);
        if (f < s.pfit[i]) { s.pfit[i] = f; s.pbest[i] = [...s.pos[i]]; }
        if (s.pfit[i] < s.gfit) { s.gfit = s.pfit[i]; s.gbest = [...s.pbest[i]]; }
      }
    }
    for (let i = 0; i < s.n; i++) {
      dummy.position.set(s.pos[i][0], height(s.pos[i][0], s.pos[i][1]) + 0.18, s.pos[i][1]);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    best.current.position.set(s.gbest[0], height(s.gbest[0], s.gbest[1]) + 0.5, s.gbest[1]);
  });

  return (
    <>
      <instancedMesh ref={mesh} args={[null, null, state.n]}>
        <sphereGeometry args={[0.2, 16, 16]} />
        <meshStandardMaterial color="#a594ff" emissive="#4a3aa8" emissiveIntensity={0.6} />
      </instancedMesh>
      <mesh ref={best}>
        <octahedronGeometry args={[0.24]} />
        <meshStandardMaterial color="#f3ab3f" emissive="#f3ab3f" emissiveIntensity={0.7} />
      </mesh>
    </>
  );
}

export default function Swarm({ params, seed }) {
  return (
    <Canvas camera={{ position: [9, 8, 11], fov: 40 }} dpr={[1, 2]}>
      <color attach="background" args={["#0a1a2a"]} />
      <hemisphereLight args={["#cfe3ff", "#0c1e30", 0.7]} />
      <directionalLight position={[6, 10, 4]} intensity={1.4} />
      <Landscape />
      <Particles params={params} seed={seed} />
      <OrbitControls enablePan={false} minDistance={8} maxDistance={26} />
    </Canvas>
  );
}
