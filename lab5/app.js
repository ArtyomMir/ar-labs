import {LocationManager} from './location.js';
import {startAR, setZone} from './surface.js';

const manager = new LocationManager();
const locate = document.querySelector('#locate');
const intro = document.querySelector('#intro');
const panel = document.querySelector('#panel');
const list = document.querySelector('#list');
const mark = document.querySelector('#mark');
const start = document.querySelector('#start');
const note = document.querySelector('#note');
const warning = document.querySelector('#error');

locate.onclick = async () => {
  locate.disabled = true;
  note.textContent = 'Определяю местоположение…';
  try {
    await manager.start();
  } catch {
    note.textContent = 'Проверьте доступ к геолокации и хранилищу браузера.';
    locate.disabled = false;
  }
};
// Список обновляем при каждом замере, а AR оповещаем только при смене зоны.
manager.addEventListener('zone', event => setZone(event.detail));
manager.addEventListener('nearby', ({detail}) => {
  const {ready, list:points, activeId} = detail;
  intro.hidden = ready;
  panel.hidden = !ready;
  locate.disabled = false;
  if (!ready) {
    note.textContent = 'Нет координат. Проверьте разрешение на геолокацию и повторите попытку.';
    return;
  }
  list.replaceChildren();
  if (!points.length) list.append('Поблизости пока нет меток.');
  for (const point of points) {
    const row = document.createElement('li');
    row.dataset.color = point.content;
    row.textContent = 'Сатурн №' + point.id;
    const distance = document.createElement('span');
    const active = point.id === activeId;
    if (active) row.setAttribute('aria-current','true');
    distance.textContent = (active ? 'В зоне · ' : '') + Math.round(point.meters) + ' м';
    row.append(distance);
    list.append(row);
  }
  note.textContent = activeId
    ? 'Вы в зоне метки №' + activeId + '. Запустите AR и наведите камеру на плоскую поверхность.'
    : 'Поставьте метку здесь или подойдите к существующей на 50 м.';
});

mark.onclick = async () => {
  warning.textContent = '';
  mark.disabled = true;
  try {
    await manager.mark();
  } catch {
    warning.textContent = 'Не удалось сохранить метку в браузере.';
  } finally {
    mark.disabled = false;
  }
};

start.onclick = async () => {
  warning.textContent = '';
  start.disabled = true;
  try {
    await startAR();
  } catch (error) {
    warning.textContent = ['NotAllowedError','SecurityError'].includes(error.name)
      ? 'Разрешите доступ к камере и дополненной реальности в настройках сайта.'
      : 'AR недоступна. Откройте страницу в Chrome на Android с ARCore и поддержкой якорей WebXR.';
  } finally {
    start.disabled = false;
  }
};
