import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { getCharacterById } from '@/data/catalog';
import { buildCharacterModel } from '@/game/models/characterModel';

interface CharacterPreview3DProps {
  characterId: string;
}

/** Real full-body 3D character turntable preview with anatomically correct limbs & breathing idle */
export function CharacterPreview3D({ characterId }: CharacterPreview3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const yawRef = useRef(0.25);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const w = el.clientWidth || 260;
    const h = el.clientHeight || 280;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#091629');

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.2, 30);
    camera.position.set(0, 1.15, 3.65);
    camera.lookAt(0, 0.92, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight('#dbeafe', 0.9));
    const key = new THREE.DirectionalLight('#fff2dc', 1.9);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#48d8ff', 1.15);
    rim.position.set(-4, 3, -4);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.2, 0.1, 32),
      new THREE.MeshStandardMaterial({ color: '#0f2340', roughness: 0.35, metalness: 0.5 })
    );
    floor.position.y = -0.05;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.03, 36),
      new THREE.MeshBasicMaterial({ color: '#00c875', side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(floor, ring);

    const rig = buildCharacterModel(getCharacterById(characterId));
    rig.root.rotation.y = Math.PI + yawRef.current; // face front toward camera (-Z model front)
    scene.add(rig.root);

    let raf = 0;
    let last = performance.now();
    let t = 0;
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

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (!draggingRef.current) yawRef.current += dt * 0.38;
      rig.root.rotation.y = Math.PI + yawRef.current;
      rig.update(dt, t, 'idle');
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
    };
  }, [characterId]);

  return (
    <div
      ref={ref}
      className="h-64 w-full cursor-grab overflow-hidden rounded-2xl border border-[#48D8FF]/30 bg-[#091629] active:cursor-grabbing"
      title="Drag to rotate 360°"
    />
  );
}
