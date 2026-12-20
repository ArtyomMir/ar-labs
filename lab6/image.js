import {Vector3} from 'three';
import {light, planet} from './planet.js';

const start = document.querySelector('#start');
const note = document.querySelector('#note');
const session = document.querySelector('#session');
const camera = document.querySelector('#camera');
const status = document.querySelector('#status');
const guide = document.querySelector('#guide');
const controls = document.querySelector('#controls');
const arrow = document.querySelector('#arrow');
const size = document.querySelector('#size');
const search = 'Ищу метку. Совместите фото с рамкой.';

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
  status.textContent = 'Запускаю камеру для поиска метки…';

  let timer;
  try {
    const {MindARThree} = await import('./vendor/mindar-image-three.prod.js');
    ar = new MindARThree({
      container:camera, imageTargetSrc:'./img/marker.mind', maxTrack:1,
      uiLoading:'no', uiScanning:'no', uiError:'no'
    });
    const target = ar.addAnchor(0); // 0 — первое фото в marker.mind.
    const saturn = planet();
    target.group.add(saturn);
    light(ar.scene);

    const normal = 0.47;
    function resize(large) {
      // Единица масштаба равна ширине фото. Поднимаем центр на радиус планеты.
      const diameter = large ? 0.68 : normal;
      saturn.scale.setScalar(diameter);
      saturn.position.z = diameter / 2;
      size.textContent = large ? 'Уменьшить' : 'Увеличить';
    }
    resize(false);
    size.onclick = () => resize(saturn.scale.x === normal);
    document.querySelector('#color').onclick = saturn.userData.recolor;
    // В центре экрана (0, 0), по краям координаты доходят до ±1.
    const point = new Vector3();
    function updateGuide() {
      // После потери трекинга сохраняем последнюю известную проекцию якоря.
      if (target.visible) target.group.getWorldPosition(point).project(ar.camera);
      const found = target.visible && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1;
      if (guide.hidden !== found) {
        guide.hidden = found;
        controls.hidden = !found;
      }
      if (found) return;
      // В atan2 сначала x, потому что стрелка смотрит вверх.
      // Если фотографию закрыли в центре кадра, направление неизвестно.
      const centered = Math.hypot(point.x,point.y) < 0.32;
      if (arrow.hidden !== centered) arrow.hidden = centered;
      if (!centered) {
        const angle = Math.atan2(point.x * camera.clientWidth, point.y * camera.clientHeight);
        arrow.style.transform = 'rotate(' + angle + 'rad)';
      }
      const hint = centered ? search : target.visible
        ? 'Метка за краем экрана. Следуйте за стрелкой.'
        : 'Ищу метку. Стрелка показывает, где она была.';
      if (status.textContent !== hint) status.textContent = hint;
    }

    // При долгом запросе разрешения оставляем камеру и кнопку выхода на виду.
    timer = setTimeout(() => {
      status.textContent = 'Проверьте доступ к камере и подключение к сети. Для повторного запуска нажмите ×.';
    }, 45000);
    await ar.start();
    ar.renderer.setAnimationLoop(() => {
      ar.renderer.render(ar.scene,ar.camera);
      updateGuide();
    });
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
