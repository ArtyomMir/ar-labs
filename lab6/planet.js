import * as T from 'three';

export function light(scene) {
  const sun = new T.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(-3, 4, 3);
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0x707ca0, 1.6));
}

// Диаметр сферы до масштабирования равен единице.
export function planet() {
  const group = new T.Group();
  group.rotation.z = 0.38;
  const sphere = new T.SphereGeometry(0.5, 64, 64);
  const colors = [];
  for (let i = 0; i < sphere.attributes.position.count; i++) {
    const y = sphere.attributes.position.getY(i);
    const shade = 0.81 + 0.11 * Math.sin(36*y) + 0.08 * Math.cos(93*y);
    colors.push(shade, shade, shade);
  }
  sphere.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const material = new T.MeshStandardMaterial({vertexColors:true, color:0xff9950});
  group.add(new T.Mesh(sphere, material));
  for (const [a,b,color] of [[0.62,0.68,0xc59a7c],[0.7,0.82,0xffdbab],[0.85,0.88,0xffefce],[0.89,0.92,0xe49b68]]) {
    const ring = new T.Mesh(new T.RingGeometry(a,b,96), new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    ring.rotation.x = Math.PI/2 - 0.32;
    group.add(ring);
  }
  let blue = false;
  group.userData.recolor = () => { // Меняем цвет только у шара, кольца остаются как были.
    blue = !blue;
    material.color.set(blue ? 0x60caff : 0xff9950);
  };
  return group;
}
