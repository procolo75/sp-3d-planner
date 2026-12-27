// Casa di esempio arredata, per la pagina di prova della card e per i test.
import mappa from '../../docs/esempio-appartamento.json';
import { CATALOG_BY_ID } from '../catalog/catalog';
import { mapToProject, type MapData } from '../import/mapJson';
import type { Opening, Project, SensorKind } from '../model/types';

export function sampleProject(): Project {
  const { project } = mapToProject(mappa as unknown as MapData);
  const p: Project = { ...project, items: { ...project.items }, lights: {}, sensors: {}, cameras: {}, openings: { ...project.openings } };
  let n = 0;
  const item = (id: string, x: number, y: number, deg = 0) => {
    const c = CATALOG_BY_ID[id];
    const k = 'i' + n++;
    p.items[k] = { id: k, catalogId: id, x, y, z: c.z ?? 0, rotation: (deg * Math.PI) / 180, w: c.w, d: c.d, h: c.h };
  };
  item('rug', 230, 210);
  item('sofa3', 230, 320, 180);
  item('coffee', 230, 210);
  item('tvunit', 230, 38);
  item('plant', 50, 400);
  item('bookcase', 480, 34);
  item('dining4', 470, 300, 90);
  for (const [x, y, a] of [[405, 265, 270], [405, 335, 270], [535, 265, 90], [535, 335, 90]]) item('chair', x, y, a);
  item('kLinear', 850, 48);
  item('fridge', 645, 50);
  item('island', 800, 260);
  item('bedD', 130, 690, 180);
  item('night', 25 + 15, 690 + 60, 180);
  item('night', 245, 755, 180);
  item('wardrobe3', 200, 490);
  item('wc', 430 + 30, 760, 180);
  item('vanity', 590, 600);
  item('piatto80x80', 600, 750);
  item('bedS', 940, 690, 180);
  item('desk', 740, 765, 180);
  item('officechair', 740, 700);
  const light = (id: string, x: number, y: number, name: string, color = '#ffd9a0', intensity = 0.6) => {
    p.lights![id] = { id, x, y, z: 240, entityId: 'light.' + id, label: name, color, intensity };
  };
  light('soggiorno', 230, 200, 'Soggiorno');
  light('pranzo', 470, 300, 'Tavolo');
  light('cucina', 800, 200, 'Cucina', '#fff1dc');
  light('disimpegno', 700, 510, 'Disimpegno', '#ffd9a0', 0.4);
  light('camera', 200, 640, 'Camera');
  light('bagno', 525, 685, 'Bagno', '#ffffff');
  light('cameretta', 825, 690, 'Cameretta');
  const sensor = (id: string, kind: SensorKind, x: number, y: number) => {
    p.sensors![id] = { id, x, y, kind, entityId: 'sensor.' + id };
  };
  sensor('temperatura_soggiorno', 'temperature', 90, 120);
  sensor('eco2_soggiorno', 'co2', 360, 130);
  sensor('umidita_bagno', 'humidity', 450, 600);
  sensor('temperatura_camera', 'temperature', 330, 700);
  sensor('temperatura_esterna', 'temperature', -180, 250);
  Object.assign(p.sensors!.temperatura_esterna, { label: 'Temperatura esterna', showLabel: true });
  p.cameras!.ingresso = { id: 'ingresso', x: 975, y: 470, z: 230, rotation: Math.PI, fov: 90, range: 500, color: '#2f7de1', label: 'Ingresso', haEntity: 'camera.ingresso' };
  // porta d'ingresso, finestra del soggiorno e porta della cameretta con sensore
  const near = (x: number, y: number) =>
    Object.values(p.openings).find((o: Opening) => {
      const w = p.walls[o.wallId];
      const A = p.nodes[w.a];
      const B = p.nodes[w.b];
      const L = Math.hypot(B.x - A.x, B.y - A.y);
      return Math.hypot(A.x + ((B.x - A.x) * o.offset) / L - x, A.y + ((B.y - A.y) * o.offset) / L - y) < 10;
    })!;
  for (const [x, y, e] of [[1000, 510, 'porta_ingresso'], [300, 0, 'finestra_soggiorno'], [820, 570, 'porta_cameretta']] as const) {
    const o = near(x, y);
    p.openings[o.id] = { ...o, haEntity: 'binary_sensor.' + e };
  }
  // garage staccato: sulla card è un edificio a parte
  const corners = [[1300, 150], [1800, 150], [1800, 750], [1300, 750]];
  corners.forEach(([x, y], i) => {
    p.nodes['g' + i] = { id: 'g' + i, x, y };
    p.walls['gw' + i] = { id: 'gw' + i, a: 'g' + i, b: 'g' + ((i + 1) % 4), thickness: 20, height: 260 };
  });
  p.labels.garage = { id: 'garage', x: 1550, y: 450, name: 'Garage' };
  p.openings.portone = { id: 'portone', wallId: 'gw2', type: 'garage', offset: 250, width: 300, height: 215, sill: 0, haEntity: 'cover.garage' };
  light('garage', 1550, 400, 'Garage', '#ffffff');
  // pannello fisso: due sensori e due pulsanti
  p.sensors!.temperatura_soggiorno.label = 'Soggiorno';
  p.haPanel = {
    sensors: ['temperatura_esterna', 'temperatura_soggiorno'],
    buttons: [
      { id: 'clima', label: 'Clima', icon: '🌡', tap: { action: 'navigate', path: '/lovelace/clima' } },
      { id: 'energia', label: 'Energia', icon: 'mdi:flash', tap: { action: 'navigate', path: '/energy' } },
    ],
  };
  p.name = 'Casa di esempio';
  return p;
}
