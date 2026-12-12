"use client";

import { useEffect, useMemo } from "react";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { COLD_AISLES } from "@/lib/workplace/placement";
import type { RoomKind } from "@/lib/workplace/types";

export function useFloorMap(kind: RoomKind, width: number, depth: number, minX: number, minZ: number) {
  const texture = useMemo(() => {
    if (kind !== "datacenter") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#8e979f";
    context.fillRect(0, 0, 512, 512);
    const columns = Math.max(1, Math.round(width / 0.6));
    const rows = Math.max(1, Math.round(depth / 0.6));
    const tileW = 512 / columns;
    const tileH = 512 / rows;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const worldX = minX + ((column + 0.5) / columns) * width;
        const worldZ = minZ + ((row + 0.5) / rows) * depth;
        const cold = COLD_AISLES.some((aisle) => worldX > aisle.minX && worldX < aisle.maxX && worldZ > aisle.minZ && worldZ < aisle.maxZ);
        context.fillStyle = cold ? "#c5ced6" : "#d5dbe2";
        context.fillRect(column * tileW + 1.5, row * tileH + 1.5, tileW - 3, tileH - 3);
        if (!cold) continue;
        context.fillStyle = "#7f8e99";
        for (let y = 5; y < tileH - 4; y += 7) {
          for (let x = 5; x < tileW - 4; x += 7) {
            context.beginPath();
            context.arc(column * tileW + x, row * tileH + y, 1.3, 0, Math.PI * 2);
            context.fill();
          }
        }
      }
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [depth, kind, minX, minZ, width]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

export function useRoomLabel(name: string) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.clearRect(0, 0, 512, 128);
    const lines = name.split("\n");
    context.fillStyle = "#3a3a40";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = lines.length > 1 ? "600 48px sans-serif" : "600 58px sans-serif";
    lines.forEach((line, index) => {
      const y = lines.length > 1 ? 40 + index * 52 : 64;
      if (index > 0) context.font = "500 36px sans-serif";
      context.fillText(line, 256, y);
    });
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [name]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

export function usePlanks() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#e7c89a";
    context.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 4; row += 1) {
      context.fillStyle = row % 2 === 0 ? "#f0d3ab" : "#d9b488";
      context.fillRect(0, row * 64, 256, 62);
      context.fillStyle = "rgba(120, 78, 36, 0.07)";
      for (let line = 6; line < 62; line += 8) {
        context.fillRect(0, row * 64 + line, 256, 1);
      }
    }
    const map = new CanvasTexture(canvas);
    map.wrapS = RepeatWrapping;
    map.wrapT = RepeatWrapping;
    map.repeat.set(3, 2);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

export function usePerforation() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 128;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 64, 128);
    context.fillStyle = "#000000";
    for (let y = 3; y < 128; y += 5) {
      for (let x = 3; x < 64; x += 5) {
        context.beginPath();
        context.arc(x, y, 1.15, 0, Math.PI * 2);
        context.fill();
      }
    }
    const map = new CanvasTexture(canvas);
    map.wrapS = RepeatWrapping;
    map.wrapT = RepeatWrapping;
    map.colorSpace = SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

export type DashboardKind = "map" | "cpu" | "bandwidth" | "alerts" | "security" | "summary";

export function drawDashboard(context: CanvasRenderingContext2D, kind: DashboardKind, time: number) {
  const width = context.canvas.width;
  const height = context.canvas.height;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#10233f";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "#1d4ed8";
  context.strokeRect(8, 8, width - 16, height - 16);
  context.fillStyle = "#dbeafe";
  context.font = "16px sans-serif";
  const titles: Record<DashboardKind, string> = {
    map: "Harborline Financial",
    cpu: "Compute load",
    bandwidth: "Uplink bandwidth",
    alerts: "Open alerts",
    security: "Security events",
    summary: "Room summary",
  };
  context.fillText(titles[kind], 18, 32);
  context.font = "13px sans-serif";
  context.fillStyle = "#93c5fd";
  if (kind === "map") {
    const nodes = [
      [70, 70, "DC"],
      [190, 70, "NET"],
      [70, 120, "OPS"],
      [190, 120, "OFF"],
    ] as const;
    context.strokeStyle = "#60a5fa";
    context.beginPath();
    context.moveTo(70, 70);
    context.lineTo(190, 70);
    context.lineTo(190, 120);
    context.moveTo(70, 70);
    context.lineTo(70, 120);
    context.stroke();
    for (const [x, y, label] of nodes) {
      context.fillStyle = "#2563eb";
      context.fillRect(x - 16, y - 12, 32, 24);
      context.fillStyle = "#ffffff";
      context.fillText(label, x - 12, y + 4);
    }
    return;
  }
  if (kind === "cpu" || kind === "bandwidth") {
    context.beginPath();
    context.strokeStyle = kind === "cpu" ? "#60a5fa" : "#2dd4bf";
    for (let index = 0; index < 24; index += 1) {
      const x = 20 + index * 9;
      const wave = 90 + Math.sin(time * 0.7 + index * 0.45) * 28 + (kind === "bandwidth" ? Math.cos(index) * 10 : 0);
      if (index === 0) context.moveTo(x, wave);
      else context.lineTo(x, wave);
    }
    context.stroke();
    return;
  }
  const lines =
    kind === "alerts"
      ? ["HL-NET-ACC02 link flap", "HL-DC-SH01 drive warning", "HL-OFF-AP03 client roam"]
      : kind === "security"
        ? ["Sign-in failed HL-OFF-WS03", "Scan blocked at HL-NET-FW01", "USB added HL-OPS-WS02"]
        : ["Data center reachable", "Network room reachable", "Office wireless up"];
  lines.forEach((line, index) => {
    context.fillStyle = index === 0 && kind !== "summary" ? "#fbbf24" : "#dbeafe";
    context.fillText(line, 18, 64 + index * 24);
  });
}
