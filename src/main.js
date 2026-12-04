// Arranque de WonderVerse.
import { register, go } from './core/router.js';
import { applyAccess } from './core/access.js';
applyAccess();
for (const s of ['start', 'island', 'plaza', 'garden', 'build', 'race', 'game', 'rest', 'goodbye', 'parents'])
  register(s, () => import(`./scenes/${s}.js`));

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
document.addEventListener('gesturestart', e => e.preventDefault()); // sin zoom con dos dedos
go('start');
