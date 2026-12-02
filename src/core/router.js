// Cambia de escena. Cada escena es un módulo con mount(root, params) que puede devolver una función de limpieza.
const app = () => document.getElementById('app');
let cleanup = null;
const scenes = {};

export function register(name, loader) { scenes[name] = loader; }

export async function go(name, params = {}) {
  try { cleanup?.(); } catch {}
  cleanup = null;
  const mod = await scenes[name]();
  const root = document.createElement('div');
  root.className = 'scene';
  app().replaceChildren(root);
  cleanup = (await mod.mount(root, params)) || null;
}
