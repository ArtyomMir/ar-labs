import * as T from 'three';
import {MindARThree} from './vendor/mindar-image-three.prod.js';
import {light, planet} from './planet.js';

export async function run(lab, el) {
  const assisted = lab === 6;
  const overlay = el('overlay'), status = el('status');
  const ar = new MindARThree({
    container: el('camera'), imageTargetSrc:'./img/marker.mind',
    uiLoading:'no', uiScanning:'no', uiError:'no', maxTrack:1
  });
  const target = ar.addAnchor(0);
  const model = planet();
  light(ar.scene);
  target.group.add(model);
  model.position.z = 0.26;
  model.scale.setScalar(0.54);
  const arrow = el('arrow'), frame = el('frame'), controls = el('controls');
  const projected = new T.Vector3();
  let seen = false;

  function guide(found) {
    controls.hidden = !assisted || !found;
    frame.hidden = !assisted || found;
    arrow.hidden = !assisted || found || !seen || Math.hypot(projected.x,projected.y) < 0.32;
    if (!arrow.hidden) {
      // The image tracker has no pose after loss. Point to the last observed edge.
      const angle = Math.atan2(projected.x*innerWidth, projected.y*innerHeight);
      arrow.style.transform = 'translate(-50%,-50%) rotate(' + angle + 'rad)';
    }
    status.textContent = found ? (assisted ? 'Метка найдена' : 'Коснитесь планеты')
      : arrow.hidden ? 'Ищу метку. Наведите камеру на фотографию.' : 'Вернитесь к последнему положению метки';
  }
  target.onTargetLost = () => guide(false);
  el('color').onclick = model.userData.recolor;
  el('size').onclick = () => {
    const enlarge = model.scale.x < 0.6;
    model.scale.setScalar(enlarge ? 0.74 : 0.54);
    el('size').textContent = enlarge ? 'Уменьшить' : 'Увеличить';
  };
  overlay.onclick = event => {
    if (assisted || !target.visible || event.target.closest('button')) return;
    const ray = new T.Raycaster();
    ray.setFromCamera({x:2*event.clientX/innerWidth-1,y:1-2*event.clientY/innerHeight},ar.camera);
    if (ray.intersectObject(model,true).length) model.userData.recolor();
  };
  const stop = () => {
    ar.renderer.setAnimationLoop(null);
    ar.controller?.stopProcessVideo();
    ar.video?.srcObject?.getTracks().forEach(track => track.stop());
  };
  el('exit').onclick = () => location.reload();
  window.addEventListener('pagehide',stop,{once:true});
  document.querySelector('main').hidden = true;
  overlay.hidden = false;
  status.textContent = 'Запускаю камеру и загружаю метку…';
  try {
    await ar.start();
  } catch (error) {
    stop();
    el('camera').replaceChildren();
    throw error;
  }
  guide(false);
  let inside = false;
  ar.renderer.setAnimationLoop(() => {
    ar.renderer.render(ar.scene, ar.camera);
    if (target.visible) {
      seen = true;
      model.getWorldPosition(projected).project(ar.camera);
      const onScreen = Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1;
      if (inside !== onScreen || !inside) guide(onScreen);
      inside = onScreen;
    } else inside = false;
  });
}
