// The deck the machine stands on, ruled in squares of a known size, and a person for scale.
import * as THREE from 'three';

export function createFloor() {
  const group = new THREE.Group(), plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shade = new THREE.Mesh(plane, new THREE.ShadowMaterial({ opacity: .34, depthWrite: false })); shade.receiveShadow = true;
  const uniforms = { cell: { value: 1 }, reach: { value: 5 }, strength: { value: 1 } };
  const grid = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec2 p; uniform float cell, reach, strength; void main(){ vec2 g = p / cell, d = abs(fract(g - .5) - .5) / fwidth(g); float l = 1. - min(min(d.x, d.y), 1.); gl_FragColor = vec4(vec3(.78, .88, .94), l * .42 * strength * smoothstep(reach, reach * .35, length(p))); }'
  })); grid.renderOrder = -1;
  group.add(shade, grid);
  return {
    group,
    /** Lay the floor under a machine. Returns the side of a square in metres. */
    lay(box: THREE.Box3) {
      const s = box.getSize(new THREE.Vector3()), size = Math.max(s.x, s.z, s.y * .7); uniforms.cell.value = size > 1.5 ? 1 : size > .6 ? .25 : .05; uniforms.reach.value = size * 1.9 + Math.min(.6, size);
      group.position.y = box.min.y - Math.min(.002, size * .004); for (const m of [shade, grid]) m.scale.setScalar(uniforms.reach.value * 2.1); return uniforms.cell.value;
    },
    fade(k: number) { group.visible = k > .01; uniforms.strength.value = k; shade.material.opacity = .34 * k; }
  };
}

/** A crew member in a boiler suit and hard hat, 1.78 m tall. */
export function createPerson() {
  const g = new THREE.Group(), suit = new THREE.MeshStandardMaterial({ color: 0xe9eff2, roughness: .9 }), hat = new THREE.MeshStandardMaterial({ color: 0xff7d33, roughness: .5 }), skin = new THREE.MeshStandardMaterial({ color: 0xc79a7c, roughness: .8 }), boot = new THREE.MeshStandardMaterial({ color: 0x22303a, roughness: .8 });
  const limb = (r: number, a: number[], b: number[], m = suit) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), o = new THREE.Mesh(new THREE.CapsuleGeometry(r, d.length(), 6, 14), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(o); return o; };
  for (const s of [-1, 1]) { limb(.075, [0, .14, s * .1], [0, .86, s * .09]); limb(.055, [.05, .055, s * .1], [-.06, .055, s * .1], boot); limb(.05, [0, 1.36, s * .22], [.02, 1.08, s * .27]); limb(.042, [.02, 1.08, s * .27], [.12, .84, s * .25]); limb(.036, [.13, .8, s * .25], [.14, .77, s * .25], skin); }
  limb(.145, [0, .98, 0], [0, 1.3, 0]).scale.set(.8, 1, 1.15); limb(.05, [0, 1.44, 0], [0, 1.52, 0], skin);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.105, 20, 14), skin); head.scale.set(1, 1.15, .9); head.position.y = 1.62; g.add(head);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.128, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat), brim = new THREE.Mesh(new THREE.CylinderGeometry(.155, .155, .014, 22), hat); dome.position.y = brim.position.y = 1.65; brim.position.x = .02; g.add(dome, brim);
  g.traverse((o) => { o.castShadow = true; }); return g;
}
