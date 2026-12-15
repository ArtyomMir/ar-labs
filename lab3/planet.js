import * as THREE from './vendor/three.module.min.js';

export function addLights(scene) {
  const sun = new THREE.DirectionalLight(0xffeed9, 2.8);
  sun.position.set(-4, 5, 2);
  scene.add(sun, new THREE.HemisphereLight(0xfffaff, 0x918ebd, 1.35));
}

// Единица длины в модели равна диаметру планеты без колец.
export function makeSaturn() {
  const model = new THREE.Group();
  model.rotation.z = 0.4;
  const sphere = new THREE.SphereGeometry(0.5, 96, 128);
  const colors = [];
  for (let i = 0; i < sphere.attributes.position.count; i++) {
    const y = sphere.attributes.position.getY(i);
    const band = 0.5 + 0.25*Math.sin(30*y) + 0.14*Math.sin(65*y) + 0.08*Math.sin(150*y);
    colors.push(1, 0.23 + 0.42*band, 0.06 + 0.33*band);
  }
  sphere.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  model.add(new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({vertexColors:true})));

  for (const [inner,outer,color] of [
    [0.61,0.64,0xc4997c], [0.65,0.74,0xffd69f], [0.745,0.79,0xffedca],
    [0.815,0.875,0xe7ac76], [0.885,0.90,0xffddaa], [0.92,0.93,0xd3986b]
  ]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(inner,outer,128),
      new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
    ring.rotation.x = Math.PI/2 - 0.29;
    model.add(ring);
  }
  return model;
}
