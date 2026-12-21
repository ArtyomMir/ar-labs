const radians = degrees => degrees * Math.PI / 180;
export function distance(a,b) {
  const h = Math.sin(radians(b.latitude-a.latitude)/2)**2 +
    Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*
    Math.sin(radians(b.longitude-a.longitude)/2)**2;
  return 2 * 6371000 * Math.asin(Math.sqrt(Math.min(1,h))); // 6371000 — радиус Земли в метрах.
}
// 500 м — для списка, 50 м — для размещения планеты.
export function nearest(points, origin, count=3, visibility=500) {
  return points.map(p => ({...p, meters:distance(origin,p)}))
    .filter(p => p.meters <= visibility)
    .sort((a,b) => a.meters-b.meters || b.id-a.id).slice(0,count);
}

const storageKey = 'orbit-lab5-points';

function loadPoints() {
  const saved = localStorage.getItem(storageKey);
  const points = JSON.parse(saved ?? '[]');
  if (!Array.isArray(points)) throw new Error('Ошибка чтения меток');
  return points;
}

export class LocationManager extends EventTarget {
  points = [];
  active = null;
  position = null;

  start() {
    this.points = loadPoints();
    if (this.watch != null) navigator.geolocation.clearWatch(this.watch);
    this.watch = navigator.geolocation.watchPosition(
      ({coords}) => this.update(coords),
      () => this.update(null), {enableHighAccuracy:true, maximumAge:0, timeout:20000});
  }

  update(coords) {
    this.position = coords;
    const list = coords ? nearest(this.points,coords) : [];
    const active = list.find(p => p.meters <= p.radius) ?? null;
    this.dispatchEvent(new CustomEvent('nearby',{detail:{list,ready:!!coords,activeId:active?.id}}));
    if (active?.id !== this.active?.id) {
      this.active = active && {id:active.id, content:active.content};
      this.dispatchEvent(new CustomEvent('zone',{detail:this.active}));
    }
  }

  mark() {
    if (!this.position) return;
    const {latitude,longitude} = this.position;
    // Пока страница была открыта, метки могли добавить в другой вкладке.
    const points = loadPoints();
    const id = points.length + 1;
    const content = id % 2 ? 'gold' : 'blue';
    points.push({id,latitude,longitude,radius:50,content});
    localStorage.setItem(storageKey, JSON.stringify(points));
    this.points = points;
    this.update(this.position);
  }
}
