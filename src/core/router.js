// Cambia de escena. Cada escena es un módulo con mount(root, params) que puede devolver una función de limpieza.
const app = () => document.getElementById('app');
let cleanup = null;
let current = { name: 'start', params: {} };
const scenes = {};

export function register(name, loader) { scenes[name] = loader; }

export async function go(name, params = {}) {
  current = { name, params };
  try { cleanup?.(); } catch {}
  cleanup = null;
  const mod = await scenes[name]();
  const root = document.createElement('div');
  root.className = 'scene';
  app().replaceChildren(root);
  cleanup = (await mod.mount(root, params)) || null;
}

// iOS puede perder el contexto 3D (WebGL) al pasar a segundo plano: al volver, se vuelve a montar la escena actual.
export function watchGL(canvas) {
  let lost = false, off = false;
  const onLost = (e) => { e.preventDefault(); if (!off) { lost = true; setTimeout(back, 300); } }; // si la app está visible, se monta otra vez enseguida
  const back = () => { if (lost && !off && !document.hidden) { off = true; go(current.name, current.params); } };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', back);
  document.addEventListener('visibilitychange', back);
  return () => { off = true; canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', back); document.removeEventListener('visibilitychange', back); };
}
