import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { UniverseId } from '../types';

interface AmbientThreeLayerProps {
  universeId: UniverseId;
}

const _dummy = new THREE.Object3D();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function isLowMemoryDevice(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory < 4) {
    return true;
  }
  return false;
}

/**
 * Progressive, lazy-loaded Three.js ambient background strictly for themes where
 * subtle spatial 3D depth enhances the atmosphere (Space Odyssey, Enchanted Studio,
 * Grand Alpine Chalet, Retro Arcade). Heavily optimized for mid-range mobile &
 * software WebGL with full disposal on unmount and auto-pause on hidden tabs.
 */
const AmbientThreeLayer: React.FC<AmbientThreeLayerProps> = ({ universeId }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;
    if (isLowMemoryDevice()) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      120
    );
    camera.position.set(0, 0.4, 14);

    // Zero-dependency procedural studio environment map for PBR reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Warm/Cool balanced ambient lighting rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.3);
    keyLight.position.set(8, 10, 12);
    scene.add(keyLight);

    const disposables: Array<{ dispose: () => void }> = [envTarget];

    // Instance particle seeds
    const count = universeId === 'space-odyssey' ? 90 : 48;
    const seeds = Array.from({ length: count }, (_, i) => ({
      x: (((i * 37) % 100) / 100 - 0.5) * 26,
      y: (((i * 53) % 100) / 100 - 0.5) * 16,
      z: -2 - ((i * 29) % 18),
      speed: 0.14 + (i % 5) * 0.055,
      scale: 0.65 + (i % 4) * 0.18,
      phase: i * 0.7,
    }));

    let instanced: THREE.InstancedMesh;
    let focalGroup: THREE.Group | null = null;

    if (universeId === 'space-odyssey') {
      // Instanced luminous stars
      const starGeo = new THREE.OctahedronGeometry(0.08, 0);
      const starMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.8,
        roughness: 0.3,
        metalness: 0.2,
      });
      instanced = new THREE.InstancedMesh(starGeo, starMat, count);
      instanced.frustumCulled = false;
      scene.add(instanced);
      disposables.push(starGeo, starMat);

      // Composite 3-part ringed planet group in upper-right distance
      focalGroup = new THREE.Group();
      focalGroup.position.set(6.4, 3.1, -6.5);

      const coreGeo = new THREE.SphereGeometry(1.45, 24, 24);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.55,
        metalness: 0.2,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);

      const ringGeo = new THREE.TorusGeometry(2.35, 0.11, 12, 48);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        roughness: 0.25,
        metalness: 0.75,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.37;
      ring.rotation.y = 0.25;

      const moonGeo = new THREE.SphereGeometry(0.32, 16, 16);
      const moonMat = new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        roughness: 0.7,
        metalness: 0.1,
      });
      const moon = new THREE.Mesh(moonGeo, moonMat);
      moon.position.set(2.9, 0.7, 0.6);

      focalGroup.add(core, ring, moon);
      scene.add(focalGroup);
      disposables.push(coreGeo, coreMat, ringGeo, ringMat, moonGeo, moonMat);
    } else if (universeId === 'enchanted-studio') {
      // Soft rising paper dusk lanterns
      const lanternGeo = new THREE.CylinderGeometry(0.18, 0.15, 0.34, 10);
      const lanternMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
        roughness: 0.75,
        metalness: 0.05,
        transparent: true,
        opacity: 0.68,
      });
      instanced = new THREE.InstancedMesh(lanternGeo, lanternMat, count);
      instanced.frustumCulled = false;
      scene.add(instanced);
      disposables.push(lanternGeo, lanternMat);
    } else if (universeId === 'alpine-chalet') {
      // Gentle crystalline alpine snowflakes
      const flakeGeo = new THREE.IcosahedronGeometry(0.085, 0);
      const flakeMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0x93c5fd,
        emissiveIntensity: 0.25,
        roughness: 0.4,
        metalness: 0.1,
        transparent: true,
        opacity: 0.62,
      });
      instanced = new THREE.InstancedMesh(flakeGeo, flakeMat, count);
      instanced.frustumCulled = false;
      scene.add(instanced);
      disposables.push(flakeGeo, flakeMat);
    } else {
      // Retro Arcade: floating 3D pixel gems/coins
      const gemGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
      const gemMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xff4d94,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.7,
        transparent: true,
        opacity: 0.55,
      });
      instanced = new THREE.InstancedMesh(gemGeo, gemMat, count);
      instanced.frustumCulled = false;
      scene.add(instanced);
      disposables.push(gemGeo, gemMat);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function updateScene(elapsed: number) {
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        let x = s.x;
        let y = s.y;
        const z = s.z;

        if (universeId === 'alpine-chalet') {
          y = ((s.y - elapsed * s.speed * 1.4 + 9) % 18 + 18) % 18 - 9;
          x = s.x + Math.sin(elapsed * 0.55 + s.phase) * 0.45;
        } else if (universeId === 'enchanted-studio') {
          y = ((s.y + elapsed * s.speed * 0.8 + 8) % 16 + 16) % 16 - 8;
          x = s.x + Math.sin(elapsed * 0.4 + s.phase) * 0.5;
        } else {
          y = s.y + Math.sin(elapsed * s.speed + s.phase) * 0.35;
        }

        _dummy.position.set(x, y, z);
        _dummy.rotation.set(
          elapsed * s.speed * 0.7 + s.phase,
          elapsed * s.speed + s.phase,
          0
        );
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        instanced.setMatrixAt(i, _dummy.matrix);
      }
      instanced.instanceMatrix.needsUpdate = true;

      if (focalGroup) {
        focalGroup.rotation.y = elapsed * 0.14;
        focalGroup.position.y = 3.1 + Math.sin(elapsed * 0.45) * 0.22;
      }
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      if (document.hidden) {
        frameId = window.setTimeout(tick, 300);
        return;
      }
      const elapsed = clock.getElapsedTime();
      updateScene(elapsed);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    const onResize = () => {
      if (disposed) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    };

    window.addEventListener('resize', onResize, { passive: true });
    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [universeId]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 pointer-events-none opacity-65"
      aria-hidden="true"
    />
  );
};

export default AmbientThreeLayer;
