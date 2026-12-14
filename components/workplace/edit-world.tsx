"use client";

import { Line } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { BufferGeometry, Float32BufferAttribute, Mesh, Plane, Raycaster, Vector2, Vector3 } from "three";
import { useWorkplace } from "@/components/workplace/context";
import { usePress } from "@/components/workplace/press";
import { catalogItem } from "@/lib/workplace/catalog";
import { CELL, placementProblem, snapCell } from "@/lib/workplace/edit";
import { linkRoute } from "@/lib/workplace/routes";
import type { Room } from "@/lib/workplace/types";

const MEDIUM = { cat6: "#3b82f6", fiber: "#2dd4bf", power: "#ef4444" };
const raycaster = new Raycaster();
const pointer = new Vector2();
const floor = new Plane(new Vector3(0, 1, 0), 0);
const hit = new Vector3();

function gridGeometry(rooms: Room[]) {
  const positions: number[] = [];
  for (const room of rooms) {
    const x0 = Math.ceil((room.bounds.min[0] + 0.05) / CELL) * CELL;
    const x1 = Math.floor((room.bounds.max[0] - 0.05) / CELL) * CELL;
    const z0 = Math.ceil((room.bounds.min[1] + 0.05) / CELL) * CELL;
    const z1 = Math.floor((room.bounds.max[1] - 0.05) / CELL) * CELL;
    for (let x = x0; x <= x1 + 0.001; x += CELL) positions.push(x, 0.005, room.bounds.min[1], x, 0.005, room.bounds.max[1]);
    for (let z = z0; z <= z1 + 0.001; z += CELL) positions.push(room.bounds.min[0], 0.005, z, room.bounds.max[0], 0.005, z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return geometry;
}

export function EditWorld() {
  const { camera, gl } = useThree();
  const state = useWorkplace();
  const ghost = useRef<Mesh>(null);
  const point = useRef<[number, number]>([0, 0]);
  const aimRef = useRef<(clientX: number, clientY: number) => void>(() => {});
  const shift = useRef(false);
  const valid = useRef(true);
  const [tint, setTint] = useState(true);
  const geometry = useMemo(() => (state.editing && state.gridOn ? gridGeometry(state.env.config.rooms) : null), [state.editing, state.env.config.rooms, state.gridOn]);
  useEffect(() => () => geometry?.dispose(), [geometry]);

  useEffect(() => {
    if (!state.editing) return;
    function onKey(event: KeyboardEvent) {
      if (state.using) return;
      const tag = event.target instanceof HTMLElement ? event.target.tagName : "";
      const typing = tag === "INPUT" || tag === "TEXTAREA";
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && key === "z" && !typing) {
        event.preventDefault();
        if (event.shiftKey) state.redoEdit();
        else state.undoEdit();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && key === "d" && !typing) {
        event.preventDefault();
        state.duplicateSelection();
        return;
      }
      if (typing) return;
      if (event.key === "Escape") {
        if (state.dialog) state.closeEditDialog();
        else state.cancelPlace();
        return;
      }
      if (key === "r") state.rotatePlacement();
      if (key === "v") state.setEditTool("select");
      if (key === "c") state.setEditTool("cable");
      if (key === "x") state.setEditTool("delete");
      if (key === "delete" || key === "backspace") state.deleteSelection();
      if (key === "arrowleft") state.nudgeSelection(-CELL, 0);
      if (key === "arrowright") state.nudgeSelection(CELL, 0);
      if (key === "arrowup") state.nudgeSelection(0, -CELL);
      if (key === "arrowdown") state.nudgeSelection(0, CELL);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state]);

  const item = state.placing ? catalogItem(state.placing.itemId) : null;
  const active = Boolean(state.editing && (state.placing || state.moving));
  function aim(clientX: number, clientY: number) {
    const rect = gl.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const landed = raycaster.ray.intersectPlane(floor, hit);
    if (!landed) return;
    const [x, z] = snapCell(hit.x, hit.z);
    point.current = [x, z];
    const turns = state.placing?.turns ?? 0;
    const problem = item ? placementProblem(state.env.config, item, x, z, turns) : null;
    const ok = !problem;
    if (ok !== valid.current) {
      valid.current = ok;
      setTint(ok);
    }
    const mesh = ghost.current;
    if (!mesh) return;
    const swap = ((turns % 4) + 4) % 2 === 1;
    const width = item ? (swap ? item.cells[1] : item.cells[0]) * CELL : CELL;
    const depth = item ? (swap ? item.cells[0] : item.cells[1]) * CELL : CELL;
    mesh.position.set(x, item?.mount === "ceiling" ? 2.6 : 0.2, z);
    mesh.scale.set(width, item?.mount === "rack" ? 0.4 : 0.12, depth);
    mesh.rotation.y = (turns % 4) * (Math.PI / 2);
    mesh.visible = Boolean(item || state.moving);
  }
  useEffect(() => {
    aimRef.current = aim;
  });
  useEffect(() => {
    if (!state.editing || !state.placing) return;
    function over(event: DragEvent) {
      event.preventDefault();
      aimRef.current(event.clientX, event.clientY);
    }
    function drop(event: DragEvent) {
      event.preventDefault();
      aimRef.current(event.clientX, event.clientY);
      const [x, z] = point.current;
      state.commitPlace(x, z, false);
    }
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [state]);
  const press = usePress(() => {
    const [x, z] = point.current;
    if (state.placing) state.commitPlace(x, z, shift.current);
    else if (state.moving) state.commitMove(x, z);
  });

  if (!state.editing) return null;
  const links = state.env.config.links;
  return (
    <group>
      {geometry ? (
        <lineSegments geometry={geometry} raycast={() => null}>
          <lineBasicMaterial color="#64748b" transparent opacity={0.4} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </lineSegments>
      ) : null}
      {state.editSelection?.kind === "rack"
        ? state.env.config.racks
            .filter((rack) => rack.id === state.editSelection?.id)
            .map((rack) => (
              <mesh key={rack.id} position={[rack.position[0], rack.kind === "wall" ? rack.position[1] + 0.35 : 1, rack.position[2]]} rotation={[0, rack.rotationY, 0]} raycast={() => null}>
                <boxGeometry args={[0.7, rack.kind === "wall" ? 0.8 : 2.08, rack.kind === "two-post" ? 0.55 : 1.14]} />
                <meshBasicMaterial color="#60a5fa" wireframe />
              </mesh>
            ))
        : null}
      {links.map((link) => {
        const points = linkRoute(state.env.config, link);
        const mid = points[Math.floor(points.length / 2)];
        if (!mid || points.length < 2) return null;
        const selected = state.editSelection?.kind === "link" && state.editSelection.id === link.id;
        return (
          <group key={link.id}>
            <Line points={points} color={selected ? "#f8fafc" : MEDIUM[link.medium]} lineWidth={selected ? 4 : 3} transparent opacity={0.9} raycast={() => null} />
            <CablePick id={link.id} position={mid} />
          </group>
        );
      })}
      {active ? (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[17, 0.02, 11]}
          onPointerMove={(event) => aim(event.nativeEvent.clientX, event.nativeEvent.clientY)}
          onPointerDown={(event) => {
            if (event.nativeEvent.button !== 0) return;
            press.onPointerDown(event);
          }}
          onPointerUp={(event) => {
            if (event.nativeEvent.button !== 0) return;
            shift.current = event.nativeEvent.shiftKey;
            aim(event.nativeEvent.clientX, event.nativeEvent.clientY);
            press.onPointerUp(event);
          }}
          onContextMenu={(event) => {
            event.nativeEvent.preventDefault();
            state.cancelPlace();
          }}
        >
          <planeGeometry args={[80, 60]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ) : null}
      <mesh ref={ghost} visible={active} raycast={() => null}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={tint ? "#22c55e" : "#ef4444"} transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </group>
  );
}

function CablePick({ id, position }: { id: string; position: [number, number, number] }) {
  const { selectEdit } = useWorkplace();
  const press = usePress(() => selectEdit({ kind: "link", id }));
  return (
    <mesh position={position} onPointerDown={press.onPointerDown} onPointerUp={press.onPointerUp}>
      <sphereGeometry args={[0.12, 8, 8]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}
