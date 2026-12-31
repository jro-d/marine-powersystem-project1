// The deck the machine stands on, ruled in squares of a known size, and a person for scale.
import * as THREE from 'three';
import { createModelLoader } from '../vessel/gltf-loader';
import { resolvePublicAsset } from '../vessel/assets';
import { addDetail } from './materials';

export function createFloor() {
  const group = new THREE.Group(), plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shade = new THREE.Mesh(plane, new THREE.ShadowMaterial({ opacity: .3, color: 0x2c4252, depthWrite: false })); shade.receiveShadow = true;
  const uniforms = { cell: { value: 1 }, reach: { value: 5 } };
  const grid = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec2 p; uniform float cell, reach; void main(){ vec2 g = p / cell, d = abs(fract(g - .5) - .5) / fwidth(g); float l = 1. - min(min(d.x, d.y), 1.); gl_FragColor = vec4(vec3(.36, .47, .55), l * .34 * smoothstep(reach, reach * .35, length(p))); }'
  })); grid.renderOrder = -1;
  group.add(shade, grid);
  return {
    group,
    /** Lay the floor under a machine. Returns the side of a square in metres. */
    lay(box: THREE.Box3) {
      const s = box.getSize(new THREE.Vector3()), size = Math.max(s.x, s.z, s.y * .7); uniforms.cell.value = size > 1.5 ? 1 : size > .6 ? .25 : .05; uniforms.reach.value = size * 1.9 + Math.min(.6, size);
      group.position.y = box.min.y - Math.min(.002, size * .004); for (const m of [shade, grid]) m.scale.setScalar(uniforms.reach.value * 2.1); return uniforms.cell.value;
    },
    /** Keep the floor under the lowest part while the machine comes apart. */
    raise(y: number) { group.position.y = y - .001; }
  };
}

/** A seafarer in boiler suit and helmet, 1.78 m tall, for scale. The model is fetched when the first large machine is shown. */
export function createPerson(ready: () => void) {
  const group = new THREE.Group(), size = new THREE.Box3(new THREE.Vector3(-.3, 0, -.2), new THREE.Vector3(.3, 1.78, .25)); let asked = false;
  return {
    group, box: () => size.clone().translate(group.position),
    load() {
      if (asked) return; asked = true;
      createModelLoader().loadAsync(resolvePublicAsset('models/people/seafarer.glb')).then(({ scene }) => {
        scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; addDetail(o.material as THREE.MeshStandardMaterial, o.name.startsWith('suit') || o.name.startsWith('glove') ? 'cloth' : 'plain'); } });
        group.add(scene); ready();
      }, (e) => { asked = false; console.error(e); });
    }
  };
}
