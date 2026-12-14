const pages = {
  3: ['Объекты на плоскости', 'Наведите камеру на пол или стол. Поместите планету на кольцо. Чтобы удалить её, наведите центр экрана на планету.'],
  4: ['Галерея 3D', 'Откройте фотографию на другом экране или распечатайте её. Наведите камеру на фото и коснитесь планеты, чтобы изменить её цвет.'],
  5: ['Геометки', 'Поставьте метку в текущей точке. В пределах 50 м от неё коснитесь экрана, чтобы поставить планету на найденную поверхность. Метки хранятся в этом браузере.'],
  6: ['Поиск с подсказками', 'Откройте фотографию на другом экране или распечатайте её. Совместите снимок с рамкой. После обнаружения появятся кнопки управления планетой.']
};
const id = new URLSearchParams(location.search).get('lab');
if (Object.hasOwn(pages, id)) {
  const [title, text] = pages[id];
  const image = id === '4' || id === '6';
  const el = name => document.getElementById(name);
  document.title = title + ' · Орбита';
  document.querySelector('nav').hidden = true;
  document.querySelector('h1').textContent = title;
  el('number').textContent = 'Лабораторная 0' + id;
  el('description').textContent = text;
  el('intro').hidden = false;
  el('marker').hidden = !image;
  const start = el('start');
  const note = el('note');
  const overlay = el('overlay');
  const status = el('status');
  if (!image) note.textContent = 'Нужен Chrome на Android с поддержкой ARCore.';
  try {
    start.disabled = true;
    const module = await (image ? import('./image.js') : import('./surface.js'));
    start.disabled = false;
    const launch = async () => {
      start.disabled = true;
      try {
        await module.run(Number(id), el);
      } catch (error) {
        console.error(error);
        overlay.hidden = true;
        status.textContent = '';
        document.querySelector('main').hidden = false;
        note.textContent = image ? 'Камера недоступна. Проверьте разрешение и доступ к метке.'
          : 'Для запуска нужны Chrome на Android, сервисы ARCore, доступ к камере и поддержка якорей WebXR.';
        start.textContent = 'Обновить страницу';
        start.onclick = () => location.reload();
        start.disabled = false;
      }
    };
    start.onclick = launch;
    if (id === '5') {
      const {LocationManager} = await import('./location.js');
      start.textContent = 'Разрешить геолокацию';
      start.onclick = async () => {
        start.disabled = true;
        note.textContent = 'Определяю местоположение…';
        try {
          await LocationManager.requestAccess();
          start.textContent = 'Запустить AR';
          start.onclick = launch;
          note.textContent = 'Местоположение определено. Теперь разрешите доступ к камере.';
        } catch {
          note.textContent = 'Нет координат. Включите геолокацию и разрешите доступ в Chrome.';
        } finally { start.disabled = false; }
      };
    }
  } catch (error) {
    console.error(error);
    note.textContent = 'Не удалось загрузить модуль AR. Обновите страницу.';
  }
}
