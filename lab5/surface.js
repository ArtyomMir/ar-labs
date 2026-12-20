import * as THREE from './vendor/three.module.min.js';
import {light, planet} from './planet.js';

const overlay = document.querySelector('#overlay');
const status = document.querySelector('#status');
const place = document.querySelector('#place');
const exit = document.querySelector('#exit');
const models = {gold:planet(), blue:planet(true)};
const preview = new THREE.Scene();
const previewCamera = new THREE.OrthographicCamera(-1,1,1,-1,0.1,10);
previewCamera.position.z = 3;
preview.add(models.gold);
light(preview);

let renderer, zone = null, refresh;
try {
  renderer = new THREE.WebGLRenderer({canvas:document.querySelector('#preview'), alpha:true, antialias:true});
  renderer.setSize(960,960,false);
  renderer.render(preview,previewCamera);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
} catch {
  document.querySelector('figure').hidden = true;
}

export function setZone(next) {
  zone = next;
  refresh?.();
}

overlay.addEventListener('beforexrselect', event => event.preventDefault());

export async function startAR() {
  if (!renderer) throw Error('WebGL');
  const session = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures:['hit-test','anchors','dom-overlay'], domOverlay:{root:overlay}
  });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  light(scene);
  const objects = new Map();
  const cursor = new THREE.Mesh(
    new THREE.RingGeometry(0.08,0.09,64).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({side:THREE.DoubleSide})
  );
  cursor.matrixAutoUpdate = false;
  cursor.visible = false;
  scene.add(cursor);
  let source, ended = false, tapped = false, pending = false, failed = false;

  overlay.hidden = false;
  place.hidden = true;
  status.textContent = 'Запускаю AR…';
  exit.onclick = () => session.end();
  place.onclick = () => { tapped = !place.hidden; };
  const closed = new Promise(resolve => session.addEventListener('end', () => {
    ended = true;
    refresh = place.onclick = exit.onclick = null;
    renderer.xr.setAnimationLoop(null);
    cursor.geometry.dispose();
    cursor.material.dispose();
    overlay.hidden = true;
    resolve();
  },{once:true}));

  let viewer;
  try {
    await renderer.xr.setSession(session);
    viewer = await session.requestReferenceSpace('viewer');
  } catch (error) {
    if (!ended) await session.end();
    throw error;
  }
  if (ended) return;
  const space = renderer.xr.getReferenceSpace();

  // Каждому входу в зону соответствует отдельный объект, даже при возврате к той же метке.
  refresh = async () => {
    source?.cancel();
    source = null;
    cursor.visible = tapped = pending = failed = false;
    place.hidden = true;
    const target = zone;
    if (!target) {
      status.textContent = 'Вне зоны метки. Размещение недоступно.';
      return;
    }
    cursor.material.color.set(target.content === 'blue' ? 0x60caff : 0xffb579);
    status.textContent = 'Метка №' + target.id + ' · Наведите камеру на поверхность';
    try {
      const result = await session.requestHitTestSource({space:viewer, entityTypes:['plane']});
      if (ended) return;
      if (target !== zone) result.cancel();
      else source = result;
    } catch {
      if (!ended && target === zone) status.textContent = 'Поиск плоскости недоступен. Перезапустите AR.';
    }
  };
  refresh();
  // Геометка разрешает поставить планету, а место на столе берём из hit.
  async function attach(hit, target) {
    pending = true;
    failed = false;
    try {
      const anchor = await hit.createAnchor();
      if (ended) return;
      if (target !== zone) { // Пока ждали якорь, могли выйти из зоны.
        anchor.delete();
        return;
      }
      const root = new THREE.Group();
      root.matrixAutoUpdate = root.visible = false;
      const model = models[target.content].clone();
      model.scale.setScalar(0.18);
      model.position.y = 0.09;
      root.add(model);
      objects.set(anchor,root);
      scene.add(root);
    } catch {
      if (target === zone) failed = true;
    } finally {
      if (target === zone) pending = false;
    }
  }

  renderer.xr.setAnimationLoop((time,frame) => {
    // Положение уже закреплённых планет обновляется и за пределами зоны.
    for (const [anchor,root] of objects) {
      const pose = frame.trackedAnchors.has(anchor) && frame.getPose(anchor.anchorSpace,space);
      root.visible = !!pose;
      if (pose) {
        root.matrix.fromArray(pose.transform.matrix);
        root.matrixWorldNeedsUpdate = true;
      }
    }
    if (source) {
      const hit = frame.getHitTestResults(source)[0];
      const pose = hit?.getPose(space);
      if (pose && tapped && !pending) attach(hit,zone);
      tapped = false;
      cursor.visible = !!pose && !pending;
      place.hidden = !cursor.visible;
      if (pose) {
        cursor.matrix.fromArray(pose.transform.matrix);
        cursor.matrixWorldNeedsUpdate = true;
      }
      const hint = pending ? 'Закрепляю планету…'
        : !pose ? 'Наведите камеру на поверхность'
        : failed ? 'Не удалось закрепить. Нажмите на кольцо ещё раз.'
        : 'Нажмите на кольцо, чтобы поставить Сатурн';
      const text = 'Метка №' + zone.id + ' · ' + hint;
      if (status.textContent !== text) status.textContent = text;
    }
    renderer.render(scene,camera);
  });
  await closed;
  renderer.render(preview,previewCamera);
}
