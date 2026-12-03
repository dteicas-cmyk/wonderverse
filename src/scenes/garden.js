// Jardín: el mismo mundo 3D que "A construir", pero con cosas para recoger (ver blocks/collect.js).
import { mount as mountWorld } from './build.js';
export const mount = (root, params = {}) => mountWorld(root, { ...params, mode: 'garden' });
