// Monstruo amable: una bola gigante y esponjosa, de diseño propio (un cuerpo redondo con pelusa, orejitas, ojazos y sonrisa).
// Una sola malla por monstruo. Se mece de lado a lado sobre el tramo. Al tocarlo hace "boing" y empuja suave al robotito (sin caídas,
// sin perder nada). Si se salta por encima, saluda y se ríe. Tras 3 toques se aparta y se encoge para dejar pasar.
import { mergeGeos } from './geo.js';

const TINTS = { // [cuerpo, pelusa, orejas/mejillas]
  cheese: [0xffa23a, 0xffd98a, 0xff7a6a],
  ice: [0x7cc8ff, 0xe6f6ff, 0xff9ad0],
  mush: [0xc98cff, 0xf2d4ff, 0xff8fb8],
  test: [0xffa23a, 0xffd98a, 0xff7a6a],
};
const HIT_D = 1.0, HIT_X = 1.05, TOP = 1.4; // zona de toque y altura por encima de la cual se salta por encima

function buildGeo(THREE, tint) {
  const [body, fluff, acc] = tint, items = [];
  const S = (r, pos, scl, c) => items.push({ g: new THREE.SphereGeometry(r, 16, 12), pos, scl, c });
  S(.85, [0, .9, 0], [1.12, 1, 1.05], body);
  for (let i = 0; i < 16; i++) { // pelusa: bolitas claras repartidas por la espalda y los lados
    const y = 1 - (i + .5) / 16 * 1.7, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
    const x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > .55 && y < .5) continue; // sin pelusa sobre la cara
    S(.24, [x * .95 * 1.12, .9 + y * .85, z * .95 * 1.05], [1, 1, 1], fluff);
  }
  S(.3, [-.5, 1.72, -.05], [.9, 1.15, .9], body); S(.3, [.5, 1.72, -.05], [.9, 1.15, .9], body); // orejitas
  S(.16, [-.5, 1.72, .08], [.9, 1.1, .6], acc); S(.16, [.5, 1.72, .08], [.9, 1.1, .6], acc);
  S(.6, [0, .72, .5], [1, .85, .5], fluff); // barriguita
  for (const sx of [-1, 1]) { // ojazos
    S(.25, [sx * .33, 1.12, .72], [1, 1.15, .55], 0xffffff);
    S(.13, [sx * .33, 1.1, .85], [1, 1.2, .5], 0x1d1b30); S(.045, [sx * .3, 1.17, .92], [1, 1, 1], 0xffffff);
    S(.1, [sx * .6, .84, .66], [1, .7, .4], acc); // mejillas
    S(.2, [sx * .5, .13, .3], [1.1, .55, 1.4], fluff); // pies
    S(.17, [sx * 1.0, .78, .15], [.7, 1.2, .8], body); // bracitos
  }
  items.push({ g: new THREE.TorusGeometry(.2, .04, 6, 14, Math.PI), pos: [0, .88, .84], rot: [0, 0, Math.PI], c: 0x6a2a4a });
  S(.1, [0, .79, .82], [1.4, .55, .5], 0xff6f91); // lengüita
  return mergeGeos(THREE, items);
}

// Crea los monstruos de una pista: course.monsters = [[d, x, amplitud]]
export function createMonsters(THREE, course, track, group, opts = {}) {
  const KS = opts.easy ? .65 : 1, KT = opts.easy ? .5 : 1; // modo fácil: más pequeños y lentos
  const list = course.monsters || [], tint = TINTS[course.theme] || TINTS.test;
  if (!list.length) return { list: [], interact() {}, update() {}, reset() {}, dispose() {} };
  const geo = buildGeo(THREE, tint), mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a1a30 });
  const ms = list.map(([d, x0, amp = .8], i) => {
    const seg = track.segs.find(s => d >= s.d0 && d <= s.d1), mesh = new THREE.Mesh(geo, mat);
    mesh.scale.setScalar(.9); group.add(mesh);
    return { d, x0, amp: amp * KS, y: seg ? seg.top : 0, mesh, x: x0, ph: i * 2.1, bumps: 0, gone: false, goneT: 0, jumped: false, wave: 0, bounce: 0, cx: x0 };
  });
  const api = {
    list: ms,
    reset() { for (const m of ms) { m.bumps = 0; m.gone = false; m.goneT = 0; m.jumped = false; m.wave = 0; m.bounce = 0; m.cx = m.x0; } },
    update(dt, t, dRobot) {
      for (const m of ms) {
        const near = Math.abs(m.d - dRobot) < 60; m.mesh.visible = near && !(m.gone && m.goneT >= 1); if (!m.mesh.visible) continue;
        if (m.gone) m.goneT = Math.min(1, m.goneT + dt * 1.2);
        const k = m.goneT, e = k * k * (3 - 2 * k), side = m.x0 >= (track.segs.find(s => m.d >= s.d0 && m.d <= s.d1)?.cx ?? 0) ? 1 : -1;
        m.cx = m.x0 + side * 1.6 * e; // al apartarse, se corre hacia un lado
        m.x = m.cx + (m.gone ? 0 : Math.sin(t * .75 * KT + m.ph) * m.amp);
        if (m.wave > 0) m.wave -= dt; if (m.bounce > 0) m.bounce -= dt;
        const hop = Math.abs(Math.sin(t * 2.6 + m.ph)) * .1 + (m.bounce > 0 ? Math.sin(m.bounce / .5 * Math.PI) * .45 : 0) + (m.wave > 0 ? Math.abs(Math.sin(m.wave * 9)) * .5 : 0);
        const sq = 1 + Math.sin(t * 5.2 + m.ph) * .03, sc = .9 * KS * (1 - .55 * e);
        m.mesh.position.set(m.x, m.y + hop, -m.d); m.mesh.scale.set(sc / sq, sc * sq, sc / sq);
        m.mesh.rotation.z = m.wave > 0 ? Math.sin(m.wave * 12) * .18 : Math.sin(t * .75 + m.ph) * .06;
        m.mesh.rotation.y = Math.sin(t * .5 + m.ph) * .15;
      }
    },
    // Roce con el robotito: devuelve { type: 'bump'|'jump', m, dir } o null
    interact(S) {
      for (const m of ms) {
        if (m.gone) continue; if (S.d < m.d - 3) m.jumped = false; const dd = Math.abs(S.d - m.d), dx = S.x - m.x;
        if (dd < 1.4 && S.y > m.y + TOP && !m.jumped) { m.jumped = true; m.wave = 1.1; return { type: 'jump', m }; }
        if (!m.jumped && dd < HIT_D && Math.abs(dx) < HIT_X && S.y < m.y + TOP) {
          m.bumps++; m.bounce = .5; if (m.bumps >= 3) { m.gone = true; m.goneT = 0; }
          return { type: 'bump', m, dir: dx >= 0 ? 1 : -1, left: m.gone };
        }
      }
      return null;
    },
    dispose() { for (const m of ms) group.remove(m.mesh); geo.dispose(); mat.dispose(); },
  };
  return api;
}
