import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, CameraControls, Edges, Grid, Html } from "@react-three/drei";
import * as THREE from "three";

const SPACING = 0.55;
const EMPTY = new THREE.Color("#244a70");
const TAKEN = new THREE.Color("#f3ab3f");
const NO_RAY = () => null;
const LONG = new THREE.Color("#a594ff");

export const shortRoom = (name) => {
  const inner = name.match(/\(([^)]+)\)/);
  return inner ? inner[1] : name;
};

export function layoutHalls(rooms) {
  const halls = rooms.map((room) => {
    const cols = Math.ceil(Math.sqrt(room.capMax * 1.5));
    const rows = Math.ceil(room.capMax / cols);
    return { ...room, cols, rows, w: cols * SPACING + 1.2, d: rows * SPACING + 1.2 };
  });
  const order = [...halls].sort((a, b) => b.d - a.d || a.index - b.index);
  const maxRow = 44;
  const gap = 1.8;
  const shelves = [];
  order.forEach((h) => {
    const shelf = shelves.find((s) => s.width + h.w + gap <= maxRow);
    if (shelf) { shelf.items.push(h); shelf.width += h.w + gap; shelf.depth = Math.max(shelf.depth, h.d); }
    else shelves.push({ items: [h], width: h.w, depth: h.d });
  });
  const total = shelves.reduce((a, s) => a + s.depth, 0) + gap * (shelves.length - 1);
  let z = -total / 2;
  shelves.forEach((s) => {
    let x = -s.width / 2;
    s.items.forEach((h) => {
      h.x = x + h.w / 2;
      h.z = z + s.depth / 2;
      x += h.w + gap;
    });
    z += s.depth + gap;
  });
  let offset = 0;
  halls.forEach((h) => { h.offset = offset; offset += h.capMax; });
  return { halls, desks: offset, extent: Math.max(maxRow, total) };
}

function Desks({ halls, total, occupancy, reduceMotion, shadows }) {
  const mesh = useRef();
  const shown = useRef(halls.map(() => 0));
  const targets = useMemo(
    () => halls.map((h) => {
      const exam = occupancy.get(h.name);
      return exam ? Math.min(h.capMax, Math.max(1, Math.round(exam.enrolment))) : 0;
    }),
    [halls, occupancy]
  );
  const tints = useMemo(() => halls.map((h) => (occupancy.get(h.name)?.duration === 3 ? LONG : TAKEN)), [halls, occupancy]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    halls.forEach((h) => {
      for (let k = 0; k < h.capMax; k++) {
        const c = k % h.cols;
        const r = Math.floor(k / h.cols);
        m.setPosition(h.x - h.w / 2 + 0.6 + SPACING / 2 + c * SPACING, 0.16, h.z + h.d / 2 - 0.6 - SPACING / 2 - r * SPACING);
        mesh.current.setMatrixAt(h.offset + k, m);
        mesh.current.setColorAt(h.offset + k, EMPTY);
      }
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor.needsUpdate = true;
    shown.current = halls.map(() => 0);
  }, [halls]);

  const paint = (h, i, from, to) => {
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    for (let k = lo; k < hi; k++) mesh.current.setColorAt(h.offset + k, to > from ? tints[i] : EMPTY);
  };

  useEffect(() => {
    halls.forEach((h, i) => {
      for (let k = 0; k < Math.floor(shown.current[i]); k++) mesh.current.setColorAt(h.offset + k, tints[i]);
    });
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [tints]);

  useFrame((_, dt) => {
    let changed = false;
    halls.forEach((h, i) => {
      const now = shown.current[i];
      const goal = targets[i];
      if (now === goal) return;
      const step = reduceMotion ? Infinity : Math.max(h.capMax, 60) * Math.min(dt, 0.05) * 1.8;
      const next = now < goal ? Math.min(goal, now + step) : Math.max(goal, now - step);
      paint(h, i, Math.floor(now), Math.floor(next));
      shown.current[i] = next;
      changed = true;
    });
    if (changed) mesh.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[null, null, total]} castShadow={shadows} raycast={NO_RAY}>
      <boxGeometry args={[0.38, 0.14, 0.3]} />
      <meshStandardMaterial roughness={0.6} metalness={0.05} />
    </instancedMesh>
  );
}

const Hall = memo(function Hall({ hall, exam, hovered, selected, onHover, onSelect, register }) {
  const ref = useRef();
  useEffect(() => register(hall.name, ref.current), [hall.name, register]);
  const lineColor = selected ? "#ffffff" : exam ? "#f3ab3f" : hovered ? "#9bb2c6" : "#3b6a96";
  return (
    <group position={[hall.x, 0, hall.z]}>
      <mesh position={[0, 0.03, 0]} receiveShadow raycast={NO_RAY}>
        <boxGeometry args={[hall.w, 0.06, hall.d]} />
        <meshStandardMaterial color={selected ? "#1d4a74" : hovered ? "#18405f" : "#12304b"} roughness={0.9} />
      </mesh>
      <mesh
        ref={ref}
        position={[0, 0.55, 0]}
        onPointerOver={(e) => { e.stopPropagation(); onHover(hall.name); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { onHover(null); document.body.style.cursor = ""; }}
        onClick={(e) => { e.stopPropagation(); onSelect(hall.name); }}
      >
        <boxGeometry args={[hall.w, 1.1, hall.d]} />
        <meshBasicMaterial transparent opacity={exam ? 0.05 : 0.015} color={exam ? "#f3ab3f" : "#9bb2c6"} depthWrite={false} />
        <Edges color={lineColor} threshold={15} raycast={NO_RAY} />
      </mesh>
      <mesh position={[0, 0.07, hall.d / 2 - 0.25]} raycast={NO_RAY}>
        <boxGeometry args={[Math.min(2.2, hall.w * 0.4), 0.02, 0.18]} />
        <meshBasicMaterial color={exam ? "#f3ab3f" : "#3b6a96"} />
      </mesh>
      <Html position={[0, 1.35, hall.d / 2]} center zIndexRange={[10, 0]}>
        <div className={`hall-tag ${exam ? "" : "empty"}`}>
          {shortRoom(hall.name)}
          {exam && <b>{exam.course}</b>}
        </div>
      </Html>
    </group>
  );
});

function StaticShadows({ halls }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    let frames = 0;
    const id = setInterval(() => { gl.shadowMap.needsUpdate = true; if (++frames > 3) clearInterval(id); }, 200);
    return () => clearInterval(id);
  }, [gl, halls]);
  return null;
}

function Rig({ controls, autoRotate, extent }) {
  const regress = useThree((s) => s.performance.regress);
  const idle = useRef(0);
  useFrame((_, dt) => {
    if (!controls.current) return;
    idle.current += dt;
    if (autoRotate && idle.current > 2) controls.current.azimuthAngle += dt * 0.05;
  });
  useEffect(() => {
    const c = controls.current;
    const wake = () => { idle.current = 0; };
    c.addEventListener("controlstart", wake);
    c.addEventListener("control", regress);
    c.setLookAt(0, extent * 0.98, extent * 1.12, 0, 0, extent * 0.2, false);
    return () => { c.removeEventListener("controlstart", wake); c.removeEventListener("control", regress); };
  }, [controls, extent, regress]);
  return null;
}

function HallPlan({ rooms, occupancy, selected, onSelect, onHover, hovered, quality = "high", autoRotate = true, reduceMotion = false }) {
  const { halls, desks, extent } = useMemo(() => layoutHalls(rooms), [rooms]);
  const controls = useRef();
  const meshes = useRef(new Map());
  const [ready, setReady] = useState(false);
  const register = useMemo(() => (name, mesh) => meshes.current.set(name, mesh), []);
  const shadows = quality === "high";

  useEffect(() => {
    if (!ready || !controls.current) return;
    const mesh = selected && meshes.current.get(selected);
    if (mesh) controls.current.fitToBox(mesh, !reduceMotion, { paddingTop: 5, paddingBottom: 9, paddingLeft: 5, paddingRight: 5 });
    else controls.current.setLookAt(0, extent * 0.98, extent * 1.12, 0, 0, extent * 0.2, !reduceMotion);
  }, [selected, ready, extent, reduceMotion]);

  return (
    <Canvas
      shadows={shadows}
      dpr={quality === "high" ? [1, 1.5] : 1}
      gl={{ powerPreference: "high-performance", antialias: quality === "high" }}
      performance={{ min: 0.5, debounce: 300 }}
      camera={{ fov: 38, position: [0, 38, 42], near: 0.5, far: 400 }}
      onPointerMissed={() => onSelect(null)}
      onCreated={() => setReady(true)}
    >
      <color attach="background" args={["#0c1e30"]} />
      <AdaptiveDpr pixelated={false} />
      {shadows && <StaticShadows halls={halls} />}
      <fog attach="fog" args={["#0c1e30", extent * 1.6, extent * 3.2]} />
      <hemisphereLight args={["#cfe3ff", "#0c1e30", 0.55]} />
      <directionalLight
        position={[18, 30, 12]}
        intensity={1.6}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
      />
      <Grid
        position={[0, -0.01, 0]}
        args={[200, 200]}
        cellSize={1}
        cellThickness={0.6}
        cellColor="#183552"
        sectionSize={6}
        sectionThickness={1}
        sectionColor="#22456a"
        fadeDistance={extent * 2.6}
        fadeStrength={1.4}
        infiniteGrid
        raycast={NO_RAY}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow raycast={NO_RAY}>
        <planeGeometry args={[400, 400]} />
        <shadowMaterial opacity={0.35} />
      </mesh>
      <Desks halls={halls} total={desks} occupancy={occupancy} reduceMotion={reduceMotion} shadows={shadows} />
      {halls.map((h) => (
        <Hall
          key={h.name}
          hall={h}
          exam={occupancy.get(h.name)}
          hovered={hovered === h.name}
          selected={selected === h.name}
          onHover={onHover}
          onSelect={onSelect}
          register={register}
        />
      ))}
      <CameraControls ref={controls} minDistance={6} maxDistance={extent * 2.4} maxPolarAngle={Math.PI / 2.15} />
      <Rig controls={controls} autoRotate={autoRotate && !reduceMotion && !selected} extent={extent} />
    </Canvas>
  );
}

export default memo(HallPlan);
