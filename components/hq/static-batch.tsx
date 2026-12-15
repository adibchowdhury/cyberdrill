"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, type Color, type Group, type Material, type Object3D } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Originals that were merged move here: hit by clicks and hovers, never drawn. */
const PICK_LAYER = 2;

/** Put on a group whose children move, blink or show and hide, so they are never merged. */
export const LIVE = { live: true };

function signature(material: Material) {
  const m = material as Material & {
    color?: { getHexString(): string };
    emissive?: { getHexString(): string };
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    map?: { uuid: string } | null;
    toneMapped?: boolean;
    flatShading?: boolean;
  };
  // Colour is left out: it is baked into the merged geometry, so things that differ only in colour share a draw.
  return [
    m.type,
    m.emissive?.getHexString(),
    m.emissiveIntensity,
    m.roughness,
    m.metalness,
    m.map?.uuid,
    m.side,
    m.toneMapped,
    m.flatShading,
    m.opacity,
    m.transparent,
    m.blending,
    m.depthWrite,
  ].join("|");
}

function collect(object: Object3D, found: Mesh[]) {
  if (!object.visible || object.userData.live) return;
  const mesh = object as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  if (mesh.isMesh && !mesh.isInstancedMesh && !mesh.isSkinnedMesh && !Array.isArray(mesh.material) && (mesh.layers.mask & 1) === 1) {
    found.push(mesh);
  }
  for (const child of object.children) collect(child, found);
}

/**
 * Draws its children as a few merged meshes, one per look, instead of hundreds of small ones:
 * each drawn mesh costs the browser a call every frame, which is what made the office slow.
 * The originals stay for clicks and hovers but are no longer drawn. Change `version` whenever
 * something inside changes how it looks; moving or blinking parts go in a group with `userData={LIVE}`.
 */
export function StaticBatch({ children, version }: { children: ReactNode; version: string }) {
  const source = useRef<Group>(null);
  const batch = useRef<Group>(null);
  const raycaster = useThree((state) => state.raycaster);

  useLayoutEffect(() => {
    raycaster.layers.enable(PICK_LAYER);
  }, [raycaster]);

  useLayoutEffect(() => {
    const root = source.current;
    const output = batch.current;
    if (!root || !output) return;
    root.updateWorldMatrix(true, true);
    const toLocal = new Matrix4().copy(root.matrixWorld).invert();
    const meshes: Mesh[] = [];
    for (const child of root.children) collect(child, meshes);

    const buckets = new Map<string, { material: Material; cast: boolean; receive: boolean; parts: BufferGeometry[]; meshes: Mesh[] }>();
    const matrix = new Matrix4();
    for (const mesh of meshes) {
      const geometry = mesh.geometry;
      if (!geometry.attributes.position || !geometry.attributes.normal || !geometry.attributes.uv) continue;
      const material = mesh.material as Material & { color?: Color; vertexColors: boolean };
      if (!material.color || material.vertexColors) continue;
      const key = `${signature(material)}|${mesh.castShadow}|${mesh.receiveShadow}`;
      const part = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      for (const name of Object.keys(part.attributes)) {
        if (name !== "position" && name !== "normal" && name !== "uv") part.deleteAttribute(name);
      }
      part.morphAttributes = {};
      const { r: red, g: green, b: blue } = material.color;
      const colours = new Float32Array(part.attributes.position.count * 3);
      for (let index = 0; index < colours.length; index += 3) {
        colours[index] = red;
        colours[index + 1] = green;
        colours[index + 2] = blue;
      }
      part.setAttribute("color", new Float32BufferAttribute(colours, 3));
      part.clearGroups();
      part.applyMatrix4(matrix.multiplyMatrices(toLocal, mesh.matrixWorld));
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { material, cast: mesh.castShadow, receive: mesh.receiveShadow, parts: [], meshes: [] };
        buckets.set(key, bucket);
      }
      bucket.parts.push(part);
      bucket.meshes.push(mesh);
    }

    const made: Mesh[] = [];
    const hidden: Mesh[] = [];
    for (const bucket of buckets.values()) {
      if (bucket.meshes.length < 2) {
        bucket.parts.forEach((part) => part.dispose());
        continue;
      }
      const merged = mergeGeometries(bucket.parts, false);
      bucket.parts.forEach((part) => part.dispose());
      if (!merged) continue;
      const look = bucket.material.clone() as Material & { color: Color; vertexColors: boolean };
      look.color.set("#ffffff");
      look.vertexColors = true;
      const mesh = new Mesh(merged, look);
      mesh.castShadow = bucket.cast;
      mesh.receiveShadow = bucket.receive;
      mesh.raycast = () => undefined;
      mesh.matrixAutoUpdate = false;
      output.add(mesh);
      made.push(mesh);
      for (const original of bucket.meshes) {
        original.layers.set(PICK_LAYER);
        hidden.push(original);
      }
    }
    return () => {
      for (const mesh of made) {
        output.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as Material).dispose();
      }
      for (const original of hidden) original.layers.set(0);
    };
  }, [version]);

  return (
    <>
      <group ref={source}>{children}</group>
      <group ref={batch} />
    </>
  );
}
