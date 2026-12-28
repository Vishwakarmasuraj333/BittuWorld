import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { getVehicleById, isBikeCategory } from '@/data/catalog';
import { buildVehicleModel, PaintFinish } from '@/game/models/vehicleModels';

interface VehiclePreview3DProps {
  vehicleId: string;
  paintColor: string | null;
  finish: PaintFinish;
}

/** Real interactive 3D studio turntable preview with live paint/finish switching & drag rotation */
export function VehiclePreview3D({ vehicleId, paintColor, finish }: VehiclePreview3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const yawRef = useRef(0.65);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const w = el.clientWidth || 360;
    const h = el.clientHeight || 200;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#091629');

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.2, 60);
    const spec = getVehicleById(vehicleId);
    const isBike = isBikeCategory(spec.category);
    camera.position.set(0, isBike ? 1.55 : 1.9, isBike ? 4.4 : 6.2);
    camera.lookAt(0, isBike ? 0.65 : 0.72, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // Studio three-point lighting + glowing floor ring
    scene.add(new THREE.AmbientLight('#cfe8ff', 0.85));
    const key = new THREE.DirectionalLight('#fff5e0', 2.0);
    key.position.set(5, 7, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#48d8ff', 1.25);
    rim.position.set(-5, 3, -5);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(isBike ? 2.2 : 3.2, isBike ? 2.4 : 3.5, 0.14, 36),
      new THREE.MeshStandardMaterial({ color: '#0f2340', roughness: 0.28, metalness: 0.55 })
    );
    floor.position.y = -0.07;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(isBike ? 1.85 : 2.85, isBike ? 1.95 : 2.98, 40),
      new THREE.MeshBasicMaterial({ color: '#48d8ff', side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(floor, ring);

    const rig = buildVehicleModel(spec, true, {
      paintColor: paintColor ?? spec.color,
      finish,
    });
    rig.group.rotation.y = yawRef.current;
    scene.add(rig.group);

    let raf = 0;
    const onDown = (e: PointerEvent) => {
      draggingRef.current = true;
      lastXRef.current = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      yawRef.current += (e.clientX - lastXRef.current) * 0.012;
      lastXRef.current = e.clientX;
    };
    const onUp = () => {
      draggingRef.current = false;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!draggingRef.current) yawRef.current += 0.008;
      rig.group.rotation.y = yawRef.current;
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
    };
  }, [vehicleId, paintColor, finish]);

  return (
    <div
      ref={ref}
      className="h-44 w-full cursor-grab overflow-hidden rounded-xl border border-[#48D8FF]/30 bg-[#091629] active:cursor-grabbing sm:h-52"
      title="Drag to rotate 360°"
    />
  );
}
