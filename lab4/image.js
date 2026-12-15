import {Raycaster} from 'three';
import {light, planet} from './planet.js';

const start = document.querySelector('#start');
const note = document.querySelector('#note');
const session = document.querySelector('#session');
const camera = document.querySelector('#camera');
const status = document.querySelector('#status');
const search = 'Покажите камере фотографию астронавта';

let ar;
function stop() {
  ar?.renderer.setAnimationLoop(null);
  ar?.controller?.stopProcessVideo();
  ar?.video?.srcObject?.getTracks().forEach(track => track.stop());
}

window.addEventListener('pagehide', stop);
document.querySelector('#exit').onclick = () => location.reload();

start.disabled = false;
start.onclick = async () => {
  start.disabled = true;
  session.hidden = false;
  document.querySelector('main').hidden = true;
  status.textContent = 'Загружаю метку и запускаю камеру…';

  let timer;
  try {
    const {MindARThree} = await import('./vendor/mindar-image-three.prod.js');
    ar = new MindARThree({
      container:camera, imageTargetSrc:'./img/marker.mind', maxTrack:1,
      uiLoading:'no', uiScanning:'no', uiError:'no'
    });
    const target = ar.addAnchor(0);
    const saturn = planet();
    // Единица масштаба MindAR равна ширине фотографии.
    saturn.scale.setScalar(0.47);
    saturn.position.z = 0.235;
    target.group.add(saturn);
    light(ar.scene);

    target.onTargetFound = () => { status.textContent = 'Коснитесь планеты, чтобы сменить цвет'; };
    target.onTargetLost = () => { status.textContent = search; };

    const ray = new Raycaster();
    camera.onclick = event => {
      if (!target.visible) return;
      const rect = ar.renderer.domElement.getBoundingClientRect();
      ray.setFromCamera({
        x: 2 * (event.clientX - rect.left) / rect.width - 1,
        y: 1 - 2 * (event.clientY - rect.top) / rect.height
      }, ar.camera);
      if (ray.intersectObject(saturn,true).length) saturn.userData.recolor();
    };

    // При долгом запросе разрешения оставляем камеру и кнопку выхода на виду.
    timer = setTimeout(() => {
      status.textContent = 'Проверьте доступ к камере и подключение к сети. Для повторного запуска нажмите ×.';
    }, 45000);
    await ar.start();
    if (!target.visible) status.textContent = search;
    ar.renderer.setAnimationLoop(() => ar.renderer.render(ar.scene,ar.camera));
  } catch {
    stop();
    session.hidden = true;
    document.querySelector('main').hidden = false;
    note.textContent = 'Не удалось запустить AR. Проверьте доступ к камере и откройте ссылку в Chrome.';
    start.textContent = 'Обновить страницу';
    start.onclick = () => location.reload();
    start.disabled = false;
  } finally {
    clearTimeout(timer);
  }
};
