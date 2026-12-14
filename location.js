const radians = degrees => degrees * Math.PI / 180;
export function distance(a,b) {
  const h = Math.sin(radians(b.latitude-a.latitude)/2)**2 +
    Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*
    Math.sin(radians(b.longitude-a.longitude)/2)**2;
  return 2 * 6371000 * Math.asin(Math.sqrt(Math.min(1,h)));
}

export function nearest(points, origin, count=3, visibility=500) {
  return points.map(p => ({...p, meters:distance(origin,p)}))
    .filter(p => p.meters <= visibility)
    .sort((a,b) => a.meters-b.meters || b.id-a.id).slice(0,count);
}

export class LocationManager extends EventTarget {
  points = [];
  active = null;
  position = null;

  static requestAccess() {
    return new Promise((resolve,reject) => {
      navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:15000,maximumAge:30000});
    });
  }

  async start() {
    this.db = await new Promise((resolve,reject) => {
      const request = indexedDB.open('orbit-lab5',1);
      request.onupgradeneeded = () => request.result.createObjectStore('poi',{keyPath:'id',autoIncrement:true});
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    this.points = await this.query(store => store.getAll());
    this.watch = navigator.geolocation.watchPosition(
      ({coords}) => this.update(coords),
      () => this.update(null), {enableHighAccuracy:true, maximumAge:0, timeout:15000});
  }

  query(action,mode='readonly') {
    return new Promise((resolve,reject) => {
      const tx = this.db.transaction('poi', mode);
      const request = action(tx.objectStore('poi'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  update(coords) {
    this.position = coords;
    const list = coords ? nearest(this.points,coords) : [];
    const active = list.find(p => p.meters <= p.radius) ?? null;
    this.dispatchEvent(new CustomEvent('nearby',{detail:{list,ready:!!coords}}));
    if (active?.id !== this.active?.id) {
      this.active = active;
      this.dispatchEvent(new CustomEvent('zone',{detail:active}));
    }
  }

  async mark() {
    if (!this.position) return;
    const {latitude,longitude} = this.position;
    const point = {latitude,longitude,radius:50,content:this.points.length%2 ? 'blue' : 'gold'};
    point.id = await this.query(store => store.add(point),'readwrite');
    this.points.push(point);
    this.update(this.position);
  }

  stop() {
    navigator.geolocation.clearWatch(this.watch);
    this.db?.close();
  }
}
