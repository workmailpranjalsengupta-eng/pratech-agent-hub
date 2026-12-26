"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, Line, OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import type { Group, Mesh } from "three";
import { AGENT_KEYS, AGENT_META } from "@/lib/agents";
import type { AgentKey } from "@/lib/types";

type ControlRoomProps = {
  selected: AgentKey;
  onSelect: (key: AgentKey) => void;
  counts: Record<AgentKey, number>;
  enabled: Record<AgentKey, boolean>;
};

const NODE_POSITIONS: Record<AgentKey, [number, number, number]> = {
  leads: [-3.45, 1.55, 0.4],
  marketing: [3.45, 1.45, -0.25],
  clients: [-3.25, -1.6, 0.95],
  sites: [3.3, -1.5, 0.65],
};

const COUNT_UNIT: Record<AgentKey, string> = {
  leads: "leads",
  marketing: "drafts",
  clients: "clients",
  sites: "drafts",
};

function FitCamera() {
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);

  useEffect(() => {
    const z = aspect < 0.8 ? 16.2 : aspect < 1.1 ? 14 : 11.6;
    camera.position.set(0, 2.1, z);
    camera.lookAt(0, 0, 0);
  }, [aspect, camera]);

  return null;
}

function Core() {
  const shell = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const pulse = useRef<Mesh>(null);

  useFrame((state, delta) => {
    if (shell.current) {
      shell.current.rotation.y += delta * 0.22;
      shell.current.rotation.x += delta * 0.08;
    }
    if (ring.current) ring.current.rotation.z += delta * 0.35;
    if (pulse.current) {
      const scale = 1 + Math.sin(state.clock.elapsedTime * 1.8) * 0.08;
      pulse.current.scale.setScalar(scale);
    }
  });

  return (
    <group>
      <mesh ref={pulse}>
        <sphereGeometry args={[0.52, 32, 32]} />
        <meshStandardMaterial color="#C9C2FF" emissive="#6D5BFF" emissiveIntensity={1.9} roughness={0.15} metalness={0.5} />
      </mesh>
      <group ref={shell}>
        <mesh>
          <icosahedronGeometry args={[0.95, 1]} />
          <meshBasicMaterial color="#8B5CF6" wireframe transparent opacity={0.28} />
        </mesh>
      </group>
      <mesh ref={ring} rotation={[1.15, 0.25, 0]}>
        <torusGeometry args={[1.42, 0.012, 8, 120]} />
        <meshBasicMaterial color="#8B5CF6" transparent opacity={0.55} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0.3]}>
        <ringGeometry args={[1.85, 1.87, 96]} />
        <meshBasicMaterial color="#6D5BFF" transparent opacity={0.3} />
      </mesh>
      <pointLight color="#6D5BFF" intensity={18} distance={10} decay={2} />
      <Html position={[0, -1.35, 0]} center distanceFactor={9} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div className="whitespace-nowrap rounded-full border border-white/10 bg-[#0B0E17]/85 px-3 py-1.5 text-center backdrop-blur">
          <span className="block text-[9px] font-semibold uppercase tracking-[0.22em] text-violet">PRATECH Core</span>
        </div>
      </Html>
    </group>
  );
}

function DataPulse({
  target,
  color,
  offset,
  selected,
}: {
  target: [number, number, number];
  color: string;
  offset: number;
  selected: boolean;
}) {
  const ref = useRef<Mesh>(null);
  const start = useMemo(() => new THREE.Vector3(0, 0, 0), []);
  const end = useMemo(() => new THREE.Vector3(target[0], target[1], target[2]), [target]);
  const temp = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    if (!ref.current) return;
    const speed = selected ? 0.36 : 0.16;
    const t = (state.clock.elapsedTime * speed + offset) % 1;
    temp.lerpVectors(start, end, t);
    ref.current.position.copy(temp);
    const visible = selected || t < 0.72;
    ref.current.visible = visible;
  });

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[selected ? 0.085 : 0.06, 12, 12]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
}

function AgentLabel({
  agentKey,
  count,
  enabled,
  selected,
  onSelect,
}: {
  agentKey: AgentKey;
  count: number;
  enabled: boolean;
  selected: boolean;
  onSelect: (key: AgentKey) => void;
}) {
  const meta = AGENT_META[agentKey];
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(agentKey);
      }}
      className="w-[132px] select-none rounded-2xl border bg-[#0A0D16]/90 px-3 py-2 text-left backdrop-blur-md transition hover:bg-[#0E1220]"
      style={{
        borderColor: selected ? `${meta.hex}aa` : "rgba(255,255,255,0.10)",
        boxShadow: selected ? `0 0 34px -8px ${meta.hex}` : "0 12px 30px -18px rgba(0,0,0,0.9)",
        cursor: "pointer",
      }}
    >
      <span className="flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.hex, boxShadow: `0 0 8px ${meta.hex}` }} />
        <span className="text-[8px] font-semibold uppercase tracking-[0.16em]" style={{ color: meta.hex }}>
          {enabled ? "Scheduled" : "Manual"}
        </span>
      </span>
      <span className="mt-1 block font-display text-[12px] font-semibold leading-tight tracking-[-0.01em] text-white">
        {meta.name}
      </span>
      <span className="mt-0.5 block text-[9px] uppercase tracking-[0.12em] text-white/40">
        {COUNT_UNIT[agentKey]} · {count}
      </span>
    </button>
  );
}

function AgentNode({
  agentKey,
  selected,
  onSelect,
  count,
  enabled,
}: {
  agentKey: AgentKey;
  selected: boolean;
  onSelect: (key: AgentKey) => void;
  count: number;
  enabled: boolean;
}) {
  const meta = AGENT_META[agentKey];
  const position = NODE_POSITIONS[agentKey];
  const group = useRef<Group>(null);
  const shell = useRef<Mesh>(null);
  const ringA = useRef<Mesh>(null);
  const ringB = useRef<Mesh>(null);
  const phase = AGENT_KEYS.indexOf(agentKey) * 1.4;

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;
    if (group.current) {
      group.current.position.y = position[1] + Math.sin(time * 0.85 + phase) * 0.1;
      const targetScale = selected ? 1.08 : 1;
      group.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), Math.min(1, delta * 4));
    }
    if (shell.current) {
      shell.current.rotation.y += delta * (selected ? 0.5 : 0.22);
      shell.current.rotation.x += delta * 0.1;
    }
    if (ringA.current) ringA.current.rotation.z += delta * (selected ? 0.9 : 0.25);
    if (ringB.current) ringB.current.rotation.z -= delta * (selected ? 0.5 : 0.16);
  });

  function handleClick(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    onSelect(agentKey);
  }

  const color = meta.hex;

  return (
    <group ref={group} position={position}>
      <mesh
        onPointerDown={handleClick}
        onPointerOver={(event) => {
          event.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <sphereGeometry args={[0.55, 40, 40]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={selected ? 2.3 : 1.15}
          roughness={0.24}
          metalness={0.38}
        />
      </mesh>
      <mesh ref={shell} scale={1.42}>
        <icosahedronGeometry args={[0.6, 1]} />
        <meshBasicMaterial color={color} wireframe transparent opacity={selected ? 0.5 : 0.2} />
      </mesh>
      <mesh ref={ringA} rotation={[1.1, 0.3, 0.2]}>
        <torusGeometry args={[1.0, 0.012, 8, 96]} />
        <meshBasicMaterial color={color} transparent opacity={selected ? 0.9 : 0.34} />
      </mesh>
      <mesh ref={ringB} rotation={[1.55, -0.35, 0.9]}>
        <torusGeometry args={[1.18, 0.006, 8, 96]} />
        <meshBasicMaterial color={color} transparent opacity={selected ? 0.6 : 0.16} />
      </mesh>
      <pointLight color={color} intensity={selected ? 20 : 7} distance={6} decay={2} />
      <Html position={[0, 1.5, 0]} center distanceFactor={9} zIndexRange={[20, 0]} style={{ pointerEvents: "auto" }}>
        <AgentLabel agentKey={agentKey} count={count} enabled={enabled} selected={selected} onSelect={onSelect} />
      </Html>
    </group>
  );
}

export default function ControlRoom({ selected, onSelect, counts, enabled }: ControlRoomProps) {
  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={[1, 1.8]}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        camera={{ position: [0, 2.1, 11.6], fov: 42 }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.08;
        }}
      >
        <color attach="background" args={["#060810"]} />
        <fog attach="fog" args={["#060810", 14, 32]} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 9, 7]} intensity={1.15} color="#C9C2FF" />
        <FitCamera />
        <Stars radius={65} depth={45} count={1500} factor={3.2} saturation={0} fade speed={0.4} />
        <Core />
        {AGENT_KEYS.map((key, index) => (
          <group key={key}>
            <Line
              points={[
                [0, 0, 0],
                NODE_POSITIONS[key],
              ]}
              color={AGENT_META[key].hex}
              lineWidth={1}
              transparent
              opacity={selected === key ? 0.7 : 0.18}
            />
            <DataPulse
              target={NODE_POSITIONS[key]}
              color={AGENT_META[key].hex}
              offset={index * 0.27}
              selected={selected === key}
            />
            <AgentNode
              agentKey={key}
              selected={selected === key}
              onSelect={onSelect}
              count={counts[key]}
              enabled={enabled[key]}
            />
          </group>
        ))}
        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom={false}
          rotateSpeed={0.55}
          minPolarAngle={0.85}
          maxPolarAngle={1.85}
          minAzimuthAngle={-1.05}
          maxAzimuthAngle={1.05}
          target={[0, 0, 0]}
        />
      </Canvas>
    </div>
  );
}
