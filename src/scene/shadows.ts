/** The lamp's shadow is only worth redrawing when something that throws one has moved. Call before every frame. */
import * as THREE from 'three';

export function createShadowWatch(scene: THREE.Scene, light: THREE.Light & { shadow: THREE.LightShadow }) {
  let before = new Float64Array(4096), now = new Float64Array(4096), length = 0, n = 0;
  light.shadow.autoUpdate = false;
  light.shadow.needsUpdate = true;
  const put = (v: number) => {
    if (n === now.length) { const a = new Float64Array(n * 2); a.set(now); now = a; const b = new Float64Array(n * 2); b.set(before); before = b; }
    now[n++] = v;
  };
  const place = (o: THREE.Object3D) => { const e = o.matrixWorld.elements; for (let i = 0; i < 15; i++) if (i % 4 !== 3) put(e[i]); };
  /** a disc or ring turning about its own axis throws the same shadow all the time: only where it is and how it leans count */
  const axis = (o: THREE.Object3D, name: 'x' | 'y' | 'z') => { const e = o.matrixWorld.elements, k = name === 'x' ? 0 : name === 'y' ? 4 : 8; for (let i = 0; i < 3; i++) { put(e[12 + i]); put(e[k + i]); } };
  /** matrices must be up to date */
  return () => {
    n = 0;
    put((light as THREE.SpotLight).angle ?? 0); place(light); if ((light as THREE.SpotLight).target) place((light as THREE.SpotLight).target);
    scene.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.castShadow) return;
      put(m.id);
      if (m instanceof THREE.InstancedMesh) put(m.instanceMatrix.version);
      // baked furniture never moves
      if (m.matrixAutoUpdate) { if (m.userData.round) axis(m, m.userData.round); else place(m); }
      put(((m.geometry.attributes.position as THREE.BufferAttribute | undefined)?.version ?? 0)); // a sheet being folded
    });
    // Entries are metres, or shares of a turn. A shadow that waits falls behind its object, jumps to catch up and lands on
    // the object itself, so everything visible is followed in the same frame: a fiftieth of a millimetre is where it starts.
    let moved = n !== length;
    for (let i = 0; !moved && i < n; i++) moved = Math.abs(now[i] - before[i]) > 2e-5;
    if (!moved) return false;
    [before, now] = [now, before]; length = n;
    light.shadow.needsUpdate = true;
    return true;
  };
}
