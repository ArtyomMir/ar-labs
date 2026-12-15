import * as THREE from './vendor/three.module.min.js';
import {addLights, makeSaturn} from './planet.js';

const start = document.querySelector('#start');
const note = document.querySelector('#note');
const requirements = note.textContent;
const overlay = document.querySelector('#overlay');
const action = document.querySelector('#action');
const status = document.querySelector('#status');
const exit = document.querySelector('#exit');

const model = makeSaturn();
const canvas = document.querySelector('#preview');
const preview = new THREE.Scene();
const previewCamera = new THREE.OrthographicCamera(-1,1,1,-1,0.1,10);
previewCamera.position.z = 3;
preview.add(model);
addLights(preview);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setSize(960,960,false);
  renderer.render(preview,previewCamera);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  start.disabled = false;
} catch {
  note.textContent = 'Для показа модели требуется WebGL. Откройте страницу в Chrome на Android.';
}

start.onclick = async () => {
  start.disabled = true;
  let session;
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures:['hit-test','anchors','dom-overlay'],
      domOverlay:{root:overlay}
    });
    overlay.hidden = false;
    await renderer.xr.setSession(session);
    await track(session);
    note.textContent = requirements;
  } catch (error) {
    if (session) await session.end().catch(()=>{});
    overlay.hidden = true;
    start.disabled = false;
    note.textContent = error.name === 'NotAllowedError' || error.name === 'SecurityError'
      ? 'Разрешите доступ к камере и дополненной реальности в настройках сайта.'
      : 'AR недоступна. Откройте ссылку в Chrome на Android с поддержкой ARCore, поиска плоскостей и якорей WebXR.';
  }
};

overlay.addEventListener('beforexrselect', event => event.preventDefault());

async function track(session) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  addLights(scene);
  const ray = new THREE.Raycaster();
  const objects = new Map();
  const cursor = new THREE.Mesh(
    new THREE.RingGeometry(0.083,0.09,64).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:0xffb579,side:THREE.DoubleSide})
  );
  cursor.matrixAutoUpdate = false;
  cursor.visible = false;
  scene.add(cursor);
  let ended = false, pending = false, selected = null, place = false;
  let errorUntil = 0;

  function show(text) {
    if (status.textContent !== text) status.textContent = text;
  }

  show('Плавно перемещайте телефон над столом или полом');
  action.disabled = true;
  action.textContent = 'Разместить';
  action.classList.remove('remove');
  exit.onclick = () => session.end();
  session.addEventListener('end', () => {
    ended = true;
    renderer.xr.setAnimationLoop(null);
    action.onclick = exit.onclick = null;
    objects.clear();
    cursor.geometry.dispose();
    cursor.material.dispose();
    overlay.hidden = true;
    start.disabled = false;
    renderer.render(preview,previewCamera);
  },{once:true});

  const viewer = await session.requestReferenceSpace('viewer');
  const source = await session.requestHitTestSource({space:viewer, entityTypes:['plane']});
  if (ended) return;
  const space = renderer.xr.getReferenceSpace();

  // Удаляем именно выбранную модель. Модели используют общую геометрию.
  action.onclick = () => {
    if (action.disabled) return;
    action.disabled = true;
    if (selected) {
      scene.remove(objects.get(selected));
      objects.delete(selected);
      selected.delete();
      selected = null;
    } else {
      place = true;
    }
  };

  async function attach(hit) {
    pending = true;
    errorUntil = 0;
    try {
      const anchor = await hit.createAnchor();
      if (ended) return;
      const root = new THREE.Group();
      root.matrixAutoUpdate = false;
      root.visible = false;
      const saturn = model.clone();
      // Размеры WebXR заданы в метрах. Нижняя точка сферы касается плоскости.
      saturn.scale.setScalar(0.18);
      saturn.position.y = 0.09;
      root.add(saturn);
      objects.set(anchor,root);
      scene.add(root);
    } catch {
      errorUntil = performance.now() + 2500;
    } finally { pending = false; }
  }

  function updateSelection(frame) {
    selected = null;
    renderer.xr.updateCamera(camera);
    const view = renderer.xr.getCamera().cameras[0];
    if (!view) return;
    ray.setFromCamera({x:0,y:0},view);
    let distance = Infinity;
    for (const [anchor,root] of objects) {
      const pose = frame.trackedAnchors.has(anchor) && frame.getPose(anchor.anchorSpace,space);
      root.visible = !!pose;
      if (!pose) continue;
      root.matrix.fromArray(pose.transform.matrix);
      root.updateMatrixWorld(true);
      const hit = ray.intersectObject(root,true)[0];
      if (hit && hit.distance < distance) {
        distance = hit.distance;
        selected = anchor;
      }
    }
  }

  renderer.xr.setAnimationLoop((time,frame) => {
    updateSelection(frame);
    const hit = !selected && frame.getHitTestResults(source)[0];
    const pose = hit && hit.getPose(space);
    cursor.visible = !!pose && !pending;
    if (pose) {
      cursor.matrix.fromArray(pose.transform.matrix);
      cursor.matrixWorldNeedsUpdate = true;
    }

    // Результат пересечения действителен только в текущем XR-кадре.
    if (place && pose && !pending) attach(hit);
    place = false;
    const label = selected ? 'Удалить' : 'Разместить';
    if (action.textContent !== label) action.textContent = label;
    action.classList.toggle('remove',!!selected);
    action.disabled = pending || (!selected && !pose);
    if (pending) show('Закрепляю планету…');
    else if (performance.now() < errorUntil) show('Не удалось создать якорь. Попробуйте другую точку.');
    else if (selected) show('В прицеле планета. Для размещения следующей отведите камеру в сторону.');
    else if (pose) show('Плоскость найдена. Планета появится на кольце.');
    else show('Плавно перемещайте телефон над столом или полом');
    renderer.render(scene,camera);
  });
}
