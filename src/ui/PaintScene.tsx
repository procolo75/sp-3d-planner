// 3D della simulazione colori: una stanza sola, con tutte le pareti sempre in vista.
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { Derived } from '../model/derived';
import { add, labelPoint, mul, norm, pointInPolygon, sub, type Room, type V } from '../model/geom';
import { degree } from '../model/ops';
import { viewPoint, type RoomFace, type WallSide } from '../model/paint';
import { closeAllDoors, pocketOpenings } from '../model/pocketDoors';
import type { Project, Wall } from '../model/types';
import { Item3D, Opening3D } from '../three/Scene3D';
import { buildFloorGeometry, buildWallGeometry, S } from '../three/wallGeometry';

const PLAIN = '#f4f1ec';

/** all = dall'alto, a scatola aperta: tutte le pareti insieme */
export type PaintView = 'all' | 'outside' | 'inside';

interface Props {
  project: Project;
  der: Derived;
  room: Room;
  faces: RoomFace[];
  selected: string | null;
  onPick: (key: string) => void;
  furniture: boolean;
  view: PaintView;
  /** parete verso cui girarsi (cambia `n` a ogni richiesta) */
  aim: { key: string; n: number } | null;
}

/**
 * Niente tone mapping (`flat`) e luce bianca diffusa quasi uniforme: la parete sullo schermo ha il colore
 * della tinta, non una sua versione filtrata dall'illuminazione.
 */
export function PaintScene(props: Props) {
  return (
    <Canvas flat camera={{ fov: 50, near: 0.05, far: 300 }}>
      <color attach="background" args={['#eef1f5']} />
      <ambientLight intensity={2.9} />
      <directionalLight position={[3, 8, 5]} intensity={0.6} />
      <directionalLight position={[-4, 6, -6]} intensity={0.35} />
      <RoomModel {...props} />
      <Rig room={props.room} faces={props.faces} project={props.project} view={props.view} aim={props.aim} />
    </Canvas>
  );
}

/**
 * Parete piena, oppure (guardando la stanza da fuori) trasparente se sta davanti a chi guarda: così le
 * pareti si vedono sempre tutte. Con la camera dentro o sopra la stanza sono tutte piene.
 */
function SeeThrough({ at, normal, poly, ghost, children }: { at: V; normal: V | null; poly: V[]; ghost: ReactNode; children: ReactNode }) {
  const solid = useRef<THREE.Group>(null);
  const veil = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (!solid.current || !veil.current) return;
    const c = { x: camera.position.x / S, y: camera.position.z / S };
    const behind = !!normal && (c.x - at.x) * normal.x + (c.y - at.y) * normal.y < 0 && !pointInPolygon(c, poly);
    solid.current.visible = !behind;
    veil.current.visible = behind;
  }, -1);
  return (
    <>
      <group ref={solid}>{children}</group>
      <group ref={veil}>{ghost}</group>
    </>
  );
}

const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));

function RoomModel({ project: p0, der, room, faces, selected, onPick, furniture }: Props) {
  // porte chiuse: un'anta aperta coprirebbe la parete
  const p = useMemo(() => closeAllDoors(p0), [p0]);
  // le geometrie non dipendono dalle tinte: cambiando colore non si ricostruisce niente
  const shape = useMemo(() => {
    const ids = [...new Set(faces.flatMap((f) => f.refs.map((r) => r.wallId)))];
    const ops = [...Object.values(p.openings), ...pocketOpenings(p)];
    return ids.flatMap((id) => {
      const w = p.walls[id];
      const c = der.corners.get(id);
      if (!w || !c) return [];
      const geo = buildWallGeometry(p, w, c, ops.filter((o) => o.wallId === id), degree(p, w.a) === 1, degree(p, w.b) === 1);
      const own = faces.filter((f) => f.refs.some((r) => r.wallId === id));
      return [{ id, geo, at: p.nodes[w.a] as V, normal: own.length === 1 && !own[0].inner ? own[0].normal : null, side: own[0]?.refs.find((r) => r.wallId === id)?.side }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.nodes, p0.openings, p0.items, room.key]);
  useEffect(() => () => shape.forEach((s) => s.geo.dispose()), [shape]);
  const floor = useMemo(() => buildFloorGeometry(room.poly), [room]);
  useEffect(() => () => floor.dispose(), [floor]);

  const pick = (id: string) => (e: ThreeEvent<MouseEvent>) => {
    // il raggio colpisce anche le pareti nascoste, e a fine trascinamento arriva comunque un clic
    if (e.delta > 4 || !shown(e.object)) return;
    e.stopPropagation();
    const own = faces.filter((f) => f.refs.some((r) => r.wallId === id));
    const side: WallSide | null = e.face?.materialIndex === 0 ? 'L' : e.face?.materialIndex === 1 ? 'R' : null;
    const f = own.find((x) => x.refs.some((r) => r.wallId === id && r.side === side)) ?? own[0];
    if (f) onPick(f.key);
  };
  const colors = (w: Wall) => [w.paintL?.hex, w.paintR?.hex, undefined].map((c) => c ?? w.color ?? PLAIN);
  const sel = faces.find((f) => f.key === selected);

  return (
    <group>
      <mesh geometry={floor}>
        <meshLambertMaterial color={der.roomLabel.get(room.key)?.floorColor ?? '#d9c2a0'} side={THREE.DoubleSide} />
      </mesh>
      {shape.map((s) => (
        <SeeThrough
          key={s.id}
          at={s.at}
          normal={s.normal}
          poly={room.poly}
          ghost={
            <mesh geometry={s.geo} renderOrder={1}>
              <meshBasicMaterial color={colors(p.walls[s.id])[s.side === 'R' ? 1 : 0]} transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          }
        >
          <mesh geometry={s.geo} onClick={pick(s.id)}>
            {colors(p.walls[s.id]).map((c, i) => (
              <meshLambertMaterial key={i} attach={`material-${i}`} color={c} side={THREE.DoubleSide} />
            ))}
          </mesh>
          {Object.values(p.openings)
            .filter((o) => o.wallId === s.id)
            .map((o) => (
              <Opening3D key={o.id} p={p} o={o} cutaway={false} isSel={false} />
            ))}
        </SeeThrough>
      ))}
      {furniture &&
        Object.values(p.items)
          .filter((it) => pointInPolygon(it, room.poly))
          .map((it) => <Item3D key={it.id} it={it} selected={false} interactive={false} />)}
      {sel && <Outline project={p} face={sel} />}
    </group>
  );
}

/** contorno della parete scelta (non un velo colorato: falserebbe la tinta) */
function Outline({ project, face }: { project: Project; face: RoomFace }) {
  const pts = useMemo(() => {
    const ws = face.refs.map((r) => project.walls[r.wallId]).filter(Boolean);
    const half = Math.max(...ws.map((w) => w.thickness)) / 2;
    const H = Math.max(...ws.map((w) => w.height));
    const d = norm(sub(face.b, face.a));
    const inset = face.inner ? 0 : Math.min(half + 1, face.len / 4);
    const off = mul(face.normal, half + 1);
    const a = add(add(face.a, mul(d, inset)), off);
    const b = add(sub(face.b, mul(d, inset)), off);
    return [[a, 2], [b, 2], [b, H], [a, H], [a, 2]].map(([q, y]) => [(q as V).x * S, (y as number) * S, (q as V).y * S] as [number, number, number]);
  }, [project, face]);
  return (
    <Line points={pts} color="#2f7de1" lineWidth={3} />
  );
}

/** inquadratura: dall'alto con tutte le pareti, dall'esterno, o in piedi dentro la stanza */
function Rig({ room, faces, project, view, aim }: Pick<Props, 'room' | 'faces' | 'project' | 'view' | 'aim'>) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update(): void } | null;
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const latest = useRef({ faces, project, aspect });
  latest.current = { faces, project, aspect };

  /** la vista con tutte le pareti non si muove scegliendone una: è già visibile */
  const placed = useRef('');
  useEffect(() => {
    if (!controls) return;
    const spot = view + room.key;
    if (view === 'all' && placed.current === spot) return;
    placed.current = spot;
    const { faces, project, aspect } = latest.current;
    const face = faces.find((f) => f.key === aim?.key);
    if (view === 'inside') {
      const c = labelPoint(room.poly);
      const to = face ? mul(add(face.a, face.b), 0.5) : mul(add(room.poly[0], room.poly[1]), 0.5);
      const d = norm(sub(to, c));
      const eye = new THREE.Vector3(c.x * S, 1.55, c.y * S);
      // si guarda attorno a un punto vicinissimo: trascinare equivale a girare la testa
      controls.target.set(eye.x + d.x * 0.1, 1.54, eye.z + d.y * 0.1);
      camera.position.copy(eye);
      camera.fov = 75;
    } else {
      const xs = room.poly.map((q) => q.x * S);
      const zs = room.poly.map((q) => q.y * S);
      const H = Math.max(250, ...faces.flatMap((f) => f.refs.map((r) => project.walls[r.wallId]?.height ?? 0))) * S;
      const box = new THREE.Box3(new THREE.Vector3(Math.min(...xs), 0, Math.min(...zs)), new THREE.Vector3(Math.max(...xs), H, Math.max(...zs)));
      const c = box.getCenter(new THREE.Vector3());
      if (view === 'all') {
        // vicino al bordo alto dei muri, con grandangolo: le facce interne si aprono verso l'esterno
        const t = Math.tan((35 * Math.PI) / 180);
        const eye = viewPoint(room.poly, faces);
        const [ex, ez] = [eye.x * S, eye.y * S];
        const halfX = Math.max(ex - box.min.x, box.max.x - ex) + 0.2;
        const halfZ = Math.max(ez - box.min.z, box.max.z - ez) + 0.2;
        const above = Math.max(halfX / (t * aspect), halfZ / t) * 1.08;
        camera.fov = 70;
        controls.target.set(ex, 0, ez);
        camera.position.set(ex, H + above, ez + 0.01);
        camera.updateProjectionMatrix();
        controls.update();
        return;
      }
      const r = box.getSize(new THREE.Vector3()).length() / 2;
      // di fronte alla parete scelta, un po' di lato e dall'alto
      const az = face ? Math.atan2(face.normal.y, face.normal.x) + 0.35 : 1.1;
      const el = 0.6;
      const half = (25 * Math.PI) / 180;
      const dist = r / Math.sin(Math.min(half, Math.atan(Math.tan(half) * aspect)));
      camera.fov = 50;
      camera.position.set(c.x + Math.cos(az) * Math.cos(el) * dist, c.y + Math.sin(el) * dist, c.z + Math.sin(az) * Math.cos(el) * dist);
      controls.target.copy(c);
    }
    camera.updateProjectionMatrix();
    controls.update();
  }, [camera, controls, room.key, room.poly, view, aim]);
  return <OrbitControls makeDefault enablePan={view !== 'inside'} enableZoom={view !== 'inside'} rotateSpeed={view === 'inside' ? -0.5 : 1} maxPolarAngle={view === 'inside' ? Math.PI * 0.85 : Math.PI / 2 - 0.02} />;
}
