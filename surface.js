import * as T from 'three';
import {light,planet} from './planet.js';
import {LocationManager} from './location.js';

export async function run(lab, el) {
  const zones = lab === 5;
  const overlay = el('overlay'), status = el('status'), place = el('place');
  const session = await navigator.xr.requestSession('immersive-ar',{
    requiredFeatures:['hit-test','anchors','dom-overlay'],
    domOverlay:{root:overlay}
  });
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
  const scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const locations = zones ? new LocationManager() : null;
  const objects = new Map();
  const ray = new T.Raycaster();
  const cursor = new T.Mesh(new T.RingGeometry(0.09,0.105,48).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xffc47e,side:T.DoubleSide}));
  cursor.matrixAutoUpdate = false;
  cursor.visible = false;
  scene.add(cursor);
  light(scene);
  let source, zone, viewer, selected, pending = false, tap = false, ended = false;
  let revision = 0;

  const message = text => { if (status.textContent !== text) status.textContent = text; };
  function remove(anchor) {
    const object = objects.get(anchor);
    scene.remove(object);
    object.traverse(child => { child.geometry?.dispose(); child.material?.dispose(); });
    objects.delete(anchor);
    anchor.delete();
  }
  session.addEventListener('end',()=>{
    ended = true;
    revision++;
    locations?.stop();
    renderer.xr.setAnimationLoop(null);
    overlay.hidden = true;
    location.reload();
  });
  el('exit').onclick = () => session.end();
  overlay.addEventListener('beforexrselect',e => e.preventDefault());
  overlay.onclick = e => {
    if (e.target.closest('#gps,#exit,#status')) return;
    if (cursor.visible || selected) tap = true;
  };

  async function setZone(point) {
    const rev = ++revision;
    zone = point;
    source?.cancel();
    source = null;
    cursor.visible = tap = false;
    place.disabled = true;
    if (!zone) {
      message('Вне зоны. Подойдите к метке или поставьте новую.');
      return;
    }
    message('Наведите камеру на поверхность');
    try {
      const created = await session.requestHitTestSource({space:viewer,entityTypes:['plane']});
      if (rev !== revision) created.cancel();
      else source = created;
    } catch {
      if (rev === revision) message('Поиск плоскостей недоступен. Перезапустите AR.');
    }
  }

  async function add(hit) {
    const rev = revision;
    pending = true;
    try {
      const anchor = await hit.createAnchor();
      if (ended || rev !== revision) { anchor.delete(); return; }
      const root = new T.Group(), body = planet(zone.content === 'blue');
      body.scale.setScalar(0.17);
      body.position.y = 0.12;
      root.add(body);
      root.matrixAutoUpdate = false;
      root.visible = false;
      objects.set(anchor,root);
      scene.add(root);
    } catch {
      if (rev === revision) message('Якорь не создан. Попробуйте другую поверхность.');
    } finally { pending = false; }
  }

  function draw(time,frame) {
    const space = renderer.xr.getReferenceSpace();
    for (const [anchor,object] of objects) {
      const pose = frame.trackedAnchors.has(anchor) && frame.getPose(anchor.anchorSpace,space);
      object.visible = !!pose;
      if (pose) {
        object.matrix.fromArray(pose.transform.matrix);
        object.updateMatrixWorld(true);
      }
    }
    selected = null;
    if (!zones && objects.size) {
      renderer.xr.updateCamera(camera);
      const view = renderer.xr.getCamera().cameras[0];
      if (view) {
        ray.setFromCamera({x:0,y:0},view);
        let closest = Infinity;
        for (const [anchor,object] of objects) {
          if (!object.visible) continue;
          const match = ray.intersectObject(object,true)[0];
          if (match && match.distance < closest) { selected = anchor; closest = match.distance; }
        }
      }
    }
    const hit = source && !selected && frame.getHitTestResults(source)[0];
    const pose = hit && hit.getPose(space);
    cursor.visible = !!pose;
    if (pose) {
      cursor.matrix.fromArray(pose.transform.matrix);
      cursor.matrixWorldNeedsUpdate = true;
    }
    if (source && !pending) {
      message(selected ? 'Планета выбрана' : pose ? 'Коснитесь экрана для размещения' : 'Наведите камеру на поверхность');
    }
    place.disabled = pending || (!pose && !selected);
    const label = selected ? 'Удалить планету' : 'Разместить';
    if (place.textContent !== label) place.textContent = label;
    if (tap && !place.disabled) {
      if (selected) remove(selected);
      else add(hit);
    }
    tap = false;
    renderer.render(scene,camera);
  }

  try {
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    viewer = await session.requestReferenceSpace('viewer');
    overlay.hidden = el('aim').hidden = place.hidden = false;
    message('Наведите камеру на поверхность');
    renderer.xr.setAnimationLoop(draw);
    if (!zones) return setZone({content:'gold'});
    el('gps').hidden = false;
    const near = el('near'), mark = el('mark');
    near.textContent = 'Определяю местоположение…';
    message('Разрешите геолокацию для поиска меток');
    locations.addEventListener('zone', e => setZone(e.detail));
    locations.addEventListener('nearby', ({detail:{list,ready}}) => {
      mark.disabled = !ready;
      near.textContent = !ready ? 'Нет координат. Проверьте доступ к геолокации.'
        : list.map(p=>'№'+p.id+' · '+Math.round(p.meters)+' м').join('   /   ') || 'Нет меток в радиусе 500 м';
      if (!zone) message('Подойдите к метке или поставьте новую');
    });
    mark.onclick = async () => {
      mark.disabled = true;
      try { await locations.mark(); }
      catch { near.textContent = 'Не удалось сохранить метку'; }
      finally { mark.disabled = !locations.position; }
    };
    try { await locations.start(); }
    catch { near.textContent = 'Не удалось открыть локальную базу или геолокацию.'; }
  } catch (error) {
    await session.end();
    throw error;
  }
}
