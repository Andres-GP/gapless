"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Cell } from "@/lib/grid";

/**
 * The record as a ribbon of month blocks: height is days reported, amber is a
 * short month, and missing months are empty slots that glow. Plain three.js,
 * one instanced mesh, paused when off screen and still for reduced motion.
 */

const COLORS = {
  full: new THREE.Color("#8a99c2"),
  partial: new THREE.Color("#f3b649"),
  over: new THREE.Color("#b9a8ff"),
  gap: new THREE.Color("#ff6f5b"),
};

export function Ribbon({ cells }: { cells: readonly Cell[] }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el || cells.length === 0) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);

    scene.add(new THREE.HemisphereLight("#ffe7d4", "#2a2019", 2.2));
    const sun = new THREE.DirectionalLight("#ffffff", 1.6);
    sun.position.set(-6, 12, 8);
    scene.add(sun);

    // A calendar in 3D: twelve months across, one row per year, front to back.
    const firstYear = cells[0]?.year ?? 0;
    const years = (cells.at(-1)?.year ?? firstYear) - firstYear + 1;
    const pitch = 0.62;
    const positions = cells.map(
      (c) =>
        new THREE.Vector3(
          (c.month - 6.5) * pitch,
          0,
          (c.year - firstYear - (years - 1) / 2) * pitch,
        ),
    );
    const width = 12 * pitch;
    const depth = years * pitch;
    const offset = 0;
    const solid = cells.filter((c) => c.state !== "gap" && c.state !== "none");
    const geometry = new THREE.BoxGeometry(0.5, 1, 0.5);
    geometry.translate(0, 0.5, 0);
    const material = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 });
    const blocks = new THREE.InstancedMesh(geometry, material, Math.max(1, solid.length));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    scene.rotation.y = -0.5;
    let n = 0;
    cells.forEach((c, i) => {
      if (c.state === "gap" || c.state === "none") return;
      const p = positions[i];
      if (!p) return;
      const h = 0.12 + (Math.min(c.days, 30) / 30) * 1.1;
      m.compose(new THREE.Vector3(p.x - offset, 0, p.z), q, new THREE.Vector3(1, h, 1));
      blocks.setMatrixAt(n, m);
      blocks.setColorAt(
        n,
        COLORS[c.state === "partial" ? "partial" : c.state === "over" ? "over" : "full"],
      );
      n++;
    });
    blocks.count = n;
    scene.add(blocks);

    // Gaps: hollow glowing slots at full height, so the eye goes straight to them.
    const gapCells = cells
      .map((c, i) => ({ c, p: positions[i] }))
      .filter((g) => g.c.state === "gap");
    const ghostGeo = new THREE.BoxGeometry(0.5, 1.22, 0.5);
    ghostGeo.translate(0, 0.61, 0);
    const edges = new THREE.EdgesGeometry(ghostGeo);
    const edgeMat = new THREE.LineBasicMaterial({ color: COLORS.gap, transparent: true });
    const fillMat = new THREE.MeshBasicMaterial({
      color: COLORS.gap,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const gaps = new THREE.Group();
    for (const { p } of gapCells) {
      if (!p) continue;
      const slot = new THREE.Group();
      slot.position.set(p.x - offset, 0, p.z);
      slot.add(new THREE.LineSegments(edges, edgeMat));
      slot.add(new THREE.Mesh(ghostGeo, fillMat));
      gaps.add(slot);
    }
    scene.add(gaps);

    const pointer = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointer.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Fit the whole ribbon in the horizontal field of view, with a margin.
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const size = Math.max(width / camera.aspect, depth * 0.7, 6);
      const distance = (size * 0.88) / halfH;
      camera.position.set(0, distance * 0.62, distance * 0.78);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
    });
    io.observe(el);

    const start = performance.now();
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (!visible) return;
      const t = (performance.now() - start) / 1000;
      if (!reduced) {
        scene.rotation.y +=
          (pointer.x * 0.12 + Math.sin(t * 0.15) * 0.06 - scene.rotation.y) * 0.04;
        scene.rotation.x += (pointer.y * 0.04 - scene.rotation.x) * 0.04;
        edgeMat.opacity = 0.55 + Math.sin(t * 2.4) * 0.35;
        fillMat.opacity = 0.1 + Math.sin(t * 2.4) * 0.06;
      }
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointer);
      ro.disconnect();
      io.disconnect();
      geometry.dispose();
      ghostGeo.dispose();
      edges.dispose();
      material.dispose();
      edgeMat.dispose();
      fillMat.dispose();
      blocks.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [cells]);

  return (
    <div ref={host} className="h-full w-full [&>canvas]:h-full [&>canvas]:w-full" aria-hidden />
  );
}
