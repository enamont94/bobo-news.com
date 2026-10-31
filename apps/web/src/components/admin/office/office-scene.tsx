"use client";

import { OrbitControls, OrthographicCamera } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { AGENTS, AGENT_ORDER, STATUS_STYLE, type AgentId, type AgentState } from "./agents";

/**
 * Bureau isométrique low-poly : une pièce, 4 bureaux, 4 agents.
 * Géométries simples sans ombres portées ni texture externe (logo et écran
 * dessinés sur un canvas) ; 2 lumières ; pixel ratio plafonné à 1,5.
 */

const WOOD = "#d9a873";
const WOOD_DARK = "#b9864f";
const WALL = "#f5f3ef";
const DESK_WHITE = "#f8fafc";

function useCanvasTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, width: number, height: number) {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) draw(ctx, width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
    // dessin statique : une seule création
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function Logo() {
  const texture = useCanvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "#0b2f8a";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(110, 120, 70, 0, Math.PI * 2);
    ctx.moveTo(40, 120);
    ctx.lineTo(180, 120);
    ctx.ellipse(110, 120, 32, 70, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#0b2f8a";
    ctx.font = "bold 112px system-ui, sans-serif";
    ctx.fillText("Bobo-News", 210, 150);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(210, 172, 560, 10);
    ctx.fillStyle = "#1e3a8a";
    ctx.font = "500 44px system-ui, sans-serif";
    ctx.fillText("Rédaction • Actualités • Analyses", 214, 236);
  }, 1024, 256);
  return (
    <mesh position={[0.6, 2.55, -3.94]}>
      <planeGeometry args={[4, 1]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

function NewsScreen() {
  const texture = useCanvasTexture((ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, "#0a1f4f");
    gradient.addColorStop(1, "#1d4ed8");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(147,197,253,.35)";
    for (let i = 0; i < 70; i++) ctx.fillRect(40 + ((i * 53) % 440), 30 + ((i * 37) % 150), 14, 10);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(24, 200, 330, 48);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 30px system-ui, sans-serif";
    ctx.fillText("Dernières actualités", 40, 234);
  }, 512, 288);
  return (
    <group position={[-3.94, 2.1, -1.4]} rotation={[0, Math.PI / 2, 0]}>
      <mesh>
        <boxGeometry args={[1.9, 1.1, 0.06]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0, 0, 0.032]}>
        <planeGeometry args={[1.8, 1.0]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Room() {
  return (
    <group>
      <mesh position={[0, -0.1, 0]}>
        <boxGeometry args={[8, 0.2, 8]} />
        <meshStandardMaterial color={WOOD} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[-3 + i, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.02, 8]} />
          <meshBasicMaterial color={WOOD_DARK} transparent opacity={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.006, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, 2.4]} />
        <meshStandardMaterial color="#cbd5e1" />
      </mesh>
      <mesh position={[0, 1.6, -4]}>
        <boxGeometry args={[8, 3.4, 0.12]} />
        <meshStandardMaterial color={WALL} />
      </mesh>
      <mesh position={[-4, 1.6, 0]}>
        <boxGeometry args={[0.12, 3.4, 8]} />
        <meshStandardMaterial color={WALL} />
      </mesh>
      {/* fenêtre */}
      <mesh position={[-3.93, 1.9, 2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.2, 1.4]} />
        <meshStandardMaterial color="#bfdbfe" emissive="#93c5fd" emissiveIntensity={0.35} />
      </mesh>
      {/* étagère */}
      <group position={[3.1, 0, -3.65]}>
        <mesh position={[0, 1, 0]}>
          <boxGeometry args={[1.2, 2, 0.45]} />
          <meshStandardMaterial color={WOOD} />
        </mesh>
        {[0.55, 1.15, 1.7].map((y) => (
          <mesh key={y} position={[0, y, 0.12]}>
            <boxGeometry args={[1, 0.32, 0.25]} />
            <meshStandardMaterial color={y > 1 ? "#1e3a8a" : "#475569"} />
          </mesh>
        ))}
      </group>
      {/* machine à café */}
      <group position={[-3.5, 0, -3.2]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[0.7, 0.9, 0.6]} />
          <meshStandardMaterial color={DESK_WHITE} />
        </mesh>
        <mesh position={[0, 1.08, 0]}>
          <boxGeometry args={[0.3, 0.36, 0.3]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
      </group>
      <Logo />
      <NewsScreen />
      <Plant position={[-3.4, 0, 3.4]} scale={1.3} />
      <Plant position={[3.4, 0, -2.6]} scale={1.1} />
      <Plant position={[3.4, 0, 3.4]} scale={1.4} />
      <Plant position={[-0.2, 0, -3.5]} scale={1} />
    </group>
  );
}

function Plant({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.18, 0.14, 0.4, 8]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <icosahedronGeometry args={[0.32, 0]} />
        <meshStandardMaterial color="#16a34a" flatShading />
      </mesh>
      <mesh position={[0.12, 0.88, 0.05]}>
        <icosahedronGeometry args={[0.2, 0]} />
        <meshStandardMaterial color="#22c55e" flatShading />
      </mesh>
    </group>
  );
}

function Desk({ x, z, screen }: { x: number; z: number; screen: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.75, 0]}>
        <boxGeometry args={[1.8, 0.08, 0.9]} />
        <meshStandardMaterial color={WOOD} />
      </mesh>
      <mesh position={[0.6, 0.37, 0]}>
        <boxGeometry args={[0.5, 0.74, 0.8]} />
        <meshStandardMaterial color={DESK_WHITE} />
      </mesh>
      <mesh position={[-0.82, 0.37, 0]}>
        <boxGeometry args={[0.06, 0.74, 0.8]} />
        <meshStandardMaterial color={DESK_WHITE} />
      </mesh>
      <mesh position={[0, 1.05, -0.48]}>
        <boxGeometry args={[1.9, 0.6, 0.05]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      {/* écran */}
      <mesh position={[0, 1.13, -0.2]}>
        <boxGeometry args={[0.8, 0.5, 0.05]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0, 1.13, -0.17]}>
        <planeGeometry args={[0.72, 0.42]} />
        <meshBasicMaterial color={screen} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.88, -0.2]}>
        <boxGeometry args={[0.06, 0.18, 0.06]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0, 0.8, 0.05]}>
        <boxGeometry args={[0.55, 0.03, 0.18]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      <mesh position={[0.55, 0.84, 0.1]}>
        <cylinderGeometry args={[0.05, 0.05, 0.1, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* chaise */}
      <group position={[0, 0, 0.75]}>
        <mesh position={[0, 0.48, 0]}>
          <boxGeometry args={[0.5, 0.08, 0.5]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
        <mesh position={[0, 0.8, 0.24]}>
          <boxGeometry args={[0.5, 0.6, 0.06]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.44, 6]} />
          <meshStandardMaterial color="#6b7280" />
        </mesh>
      </group>
    </group>
  );
}

const SCREEN_BY_STATUS = { actif: "#dbeafe", attente: "#e2e8f0", erreur: "#fecaca" } as const;

/** Agent low-poly : tape au clavier (actif), se promène (en attente), secoue la tête (erreur). */
function Agent({ state, selected, onSelect, reducedMotion, labelSize }: { state: AgentState; selected: boolean; onSelect: (id: AgentId) => void; reducedMotion: boolean; labelSize: number }) {
  const def = AGENTS[state.id];
  const [dx, dz] = def.desk;
  const seat = useMemo(() => new THREE.Vector3(dx, 0, dz + 0.75), [dx, dz]);
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Mesh>(null);
  const rightArm = useRef<THREE.Mesh>(null);
  const leftLeg = useRef<THREE.Mesh>(null);
  const rightLeg = useRef<THREE.Mesh>(null);
  const marker = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const phase = useMemo(() => AGENT_ORDER.indexOf(state.id) * 1.7, [state.id]);

  useEffect(() => {
    document.body.style.cursor = hovered ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hovered]);

  useFrame(({ clock }) => {
    const t = reducedMotion ? 0 : clock.elapsedTime + phase;
    const g = root.current;
    if (!g || !head.current || !leftArm.current || !rightArm.current || !leftLeg.current || !rightLeg.current) return;
    if (state.status === "attente") {
      // petite boucle de marche devant le bureau
      const angle = t * 0.45;
      const x = seat.x + Math.sin(angle) * 0.9;
      const z = seat.z + 0.55 + Math.cos(angle) * 0.35;
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(Math.cos(angle) * 0.9, -Math.sin(angle) * 0.35);
      const swing = Math.sin(t * 6) * 0.5;
      leftLeg.current.rotation.x = swing;
      rightLeg.current.rotation.x = -swing;
      leftArm.current.rotation.x = -swing * 0.8;
      rightArm.current.rotation.x = swing * 0.8;
      leftLeg.current.position.y = rightLeg.current.position.y = 0.32;
      g.position.y = Math.abs(Math.sin(t * 6)) * 0.03;
      head.current.rotation.y = Math.sin(t * 0.8) * 0.3;
      head.current.rotation.x = 0;
    } else {
      // assis au bureau, face à l'écran
      g.position.set(seat.x, 0.2, seat.z - 0.1);
      g.rotation.y = Math.PI;
      leftLeg.current.rotation.x = rightLeg.current.rotation.x = -Math.PI / 2;
      leftLeg.current.position.y = rightLeg.current.position.y = 0.26;
      const typing = state.status === "actif" ? Math.sin(t * 18) * 0.12 : 0;
      leftArm.current.rotation.x = -1.2 + typing;
      rightArm.current.rotation.x = -1.2 - typing;
      head.current.rotation.y = state.status === "erreur" ? Math.sin(t * 7) * 0.35 : Math.sin(t * 0.7) * 0.15;
      head.current.rotation.x = state.status === "actif" ? 0.12 + Math.sin(t * 1.3) * 0.04 : 0;
    }
    if (marker.current) {
      marker.current.position.y = 2.05 + Math.sin(t * 2) * 0.05;
      marker.current.rotation.y = t;
    }
  });

  const status = STATUS_STYLE[state.status];
  return (
    <group
      ref={root}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(state.id);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <mesh ref={leftLeg} position={[-0.1, 0.32, 0]} geometry={LEG}>
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      <mesh ref={rightLeg} position={[0.1, 0.32, 0]} geometry={LEG}>
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      <mesh position={[0, 0.88, 0]}>
        <boxGeometry args={[0.42, 0.55, 0.26]} />
        <meshStandardMaterial color={def.shirt} emissive={selected || hovered ? "#3b82f6" : "#000000"} emissiveIntensity={selected ? 0.35 : hovered ? 0.2 : 0} />
      </mesh>
      <mesh ref={leftArm} position={[-0.27, 1.08, 0]} geometry={ARM}>
        <meshStandardMaterial color={def.shirt} />
      </mesh>
      <mesh ref={rightArm} position={[0.27, 1.08, 0]} geometry={ARM}>
        <meshStandardMaterial color={def.shirt} />
      </mesh>
      <group ref={head} position={[0, 1.38, 0]}>
        <mesh>
          <icosahedronGeometry args={[0.2, 1]} />
          <meshStandardMaterial color={def.skin} flatShading />
        </mesh>
        <mesh position={[0, 0.1, 0.03]}>
          <icosahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color={def.hair} flatShading />
        </mesh>
      </group>
      {/* statut : losange coloré au-dessus de la tête */}
      <mesh ref={marker} position={[0, 2.05, 0]}>
        <octahedronGeometry args={[0.12, 0]} />
        <meshBasicMaterial color={status.color} toneMapped={false} />
      </mesh>
      <AgentLabel name={def.name} color={status.color} selected={selected} size={labelSize} />
    </group>
  );
}

/** Étiquette nom + statut, dessinée sur un canvas (sprite toujours face à la caméra). */
function AgentLabel({ name, color, selected, size }: { name: string; color: string; selected: boolean; size: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = "bold 52px system-ui, sans-serif";
      const width = Math.min(500, ctx.measureText(name).width + 110);
      const x = (512 - width) / 2;
      ctx.fillStyle = selected ? "#0b2f8a" : "rgba(255,255,255,0.95)";
      ctx.beginPath();
      ctx.roundRect(x, 20, width, 88, 44);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + 46, 64, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = selected ? "#ffffff" : "#0f172a";
      ctx.textBaseline = "middle";
      ctx.fillText(name, x + 76, 66);
    }
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, [name, color, selected]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position={[0, 2.3 + size * 0.1, 0]} scale={[1.6 * size, 0.4 * size, 1]} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthTest={false} toneMapped={false} />
    </sprite>
  );
}

// Géométries partagées entre les 4 agents (pivot à l'épaule / la hanche).
const ARM = new THREE.BoxGeometry(0.11, 0.48, 0.11).translate(0, -0.22, 0);
const LEG = new THREE.BoxGeometry(0.14, 0.52, 0.14).translate(0, -0.24, 0);

export default function OfficeScene({ agents, selected, onSelect }: { agents: AgentState[]; selected: AgentId | null; onSelect: (id: AgentId | null) => void }) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [zoom, setZoom] = useState(60);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    const resize = () => setZoom(window.innerWidth < 640 ? 34 : window.innerWidth < 1024 ? 48 : 60);
    resize();
    window.addEventListener("resize", resize);
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const byId = new Map(agents.map((agent) => [agent.id, agent]));

  return (
    <Canvas dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: "low-power" }} onPointerMissed={() => onSelect(null)}>
      <color attach="background" args={["#eef2f7"]} />
      <OrthographicCamera makeDefault position={[10, 9, 10]} zoom={zoom} near={0.1} far={100} />
      <OrbitControls target={[0, 0.8, 0]} enablePan={false} minZoom={25} maxZoom={140} minPolarAngle={0.5} maxPolarAngle={1.25} enableDamping />
      <hemisphereLight args={["#ffffff", "#cbd5e1", 1.6]} />
      <directionalLight position={[6, 10, 4]} intensity={1.4} />
      <Room />
      {AGENT_ORDER.map((id) => {
        const [x, z] = AGENTS[id].desk;
        const state = byId.get(id);
        return <Desk key={`desk-${id}`} x={x} z={z} screen={SCREEN_BY_STATUS[state?.status ?? "attente"]} />;
      })}
      {AGENT_ORDER.map((id) => {
        const state = byId.get(id);
        return state ? <Agent key={id} state={state} selected={selected === id} onSelect={onSelect} reducedMotion={reducedMotion} labelSize={zoom < 40 ? 1.6 : 1} /> : null;
      })}
    </Canvas>
  );
}
