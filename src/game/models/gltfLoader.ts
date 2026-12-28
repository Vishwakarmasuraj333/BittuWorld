import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Group | null>>();

/**
 * Loads an optional licensed .glb/.gltf model from /public/models/ with caching
 * and safe fallback to null (never crashes or leaves black screens when absent).
 */
export function loadOptionalGltf(url: string): Promise<THREE.Group | null> {
  if (!cache.has(url)) {
    const p = new Promise<THREE.Group | null>((resolve) => {
      loader.load(
        url,
        (gltf) => {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          resolve(gltf.scene);
        },
        undefined,
        () => resolve(null)
      );
    });
    cache.set(url, p);
  }
  return cache.get(url)!;
}
