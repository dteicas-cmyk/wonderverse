import { BY_SHOP } from './hogar.js';
// Tienda 🛒 (V-7): tabla de objetos. cat: hat | cape | suit | pet. price en 🪙. Los colores son números 0xRRGGBB (los usa avatar.js y los dibujos de shop.js).
// Se guarda: save.life.owned = [ids] y lo puesto en save.avatar { hatX, cape, suit, pet } (hat/shirt siguen siendo los gratis de siempre).
export const CATS = [['hat', '🪖'], ['cape', '🦸'], ['suit', '👕'], ['pet', '🐾'], ['home', '🛋️']];
export const FIELD = { hat: 'hatX', cape: 'cape', suit: 'suit', pet: 'pet' }; // 'home' (V-12: cristales de colores y muebles) no se pone en el muñeco: al comprar pasa a la barra de bloques
export const ITEMS = [
  { id: 'h-hard', cat: 'hat', price: 15, icon: '👷' }, { id: 'h-shades', cat: 'hat', price: 20, icon: '🕶️' }, { id: 'h-ninja', cat: 'hat', price: 30, icon: '🥷' },
  { id: 'h-fire', cat: 'hat', price: 35, icon: '🧑‍🚒' }, { id: 'h-space', cat: 'hat', price: 60, icon: '🧑‍🚀' }, { id: 'h-crown', cat: 'hat', price: 100, icon: '👑' },
  { id: 'c-red', cat: 'cape', price: 40, icon: '🦸' }, { id: 'c-black', cat: 'cape', price: 55, icon: '🦹' }, { id: 'c-blue', cat: 'cape', price: 80, icon: '⚡' }, { id: 'c-gold', cat: 'cape', price: 120, icon: '🏆' },
  { id: 's-builder', cat: 'suit', price: 45, icon: '🦺' }, { id: 's-racer', cat: 'suit', price: 60, icon: '🏎️' }, { id: 's-fire', cat: 'suit', price: 75, icon: '🚒' },
  { id: 's-ninja', cat: 'suit', price: 90, icon: '🥷' }, { id: 's-astro', cat: 'suit', price: 110, icon: '🚀' },
  { id: 'p-dog', cat: 'pet', price: 50, icon: '🐶' }, { id: 'p-fox', cat: 'pet', price: 70, icon: '🦊' }, { id: 'p-drone', cat: 'pet', price: 90, icon: '🤖' }, { id: 'p-dragon', cat: 'pet', price: 150, icon: '🐲' },
];
// Casa (V-12): id 'm-<pieza>' y base = id de bloque que aparece en la barra al comprar (ver hogar.js, que tiene los precios)
ITEMS.push(...Object.entries(BY_SHOP).map(([id, it]) => ({ id, cat: 'home', price: it.price, icon: '🛋️', base: it.base })));
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));
// Trajes: camiseta, pantalón, brazo (por defecto la camiseta), guante (por defecto la piel), mochila, zapatos, franja de detalle.
export const SUITS = {
  's-fire': { shirt: 0xd8302a, pants: 0xb52420, pack: 0x8a1c18, shoe: 0x2a2a2e, stripe: 0xffd23f },
  's-astro': { shirt: 0xeceff4, pants: 0xc3cad6, pack: 0xdfe4ec, shoe: 0x8892a4, glove: 0xaab3c2, stripe: 0x3d8bff },
  's-ninja': { shirt: 0x17171f, pants: 0x17171f, pack: 0x2a2a38, shoe: 0x0e0e14, glove: 0x17171f, stripe: 0xd8302a },
  's-builder': { shirt: 0xff8c1a, pants: 0x4a4a58, arm: 0x6b7a90, pack: 0x7a5a2a, shoe: 0x3a2e28, stripe: 0xe4ff3a, tee: 0x6b7a90 },
  's-racer': { shirt: 0x2a63d8, pants: 0x1f3f94, pack: 0x1b2a5a, shoe: 0xf2f2f2, stripe: 0xffffff },
};
