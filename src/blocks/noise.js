// Ruido determinista para generar el mundo (sin librerías): hash de enteros, ruido de valor suave 2D y suma de octavas.
// Mismo resultado en todos los dispositivos: solo enteros de 32 bits y operaciones simples.
export const hash = (x, z, s) => { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const sm = t => t * t * (3 - 2 * t);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Ruido de valor suave en 0..1 (el mismo que generaba la isla de la V1).
export function noise(x, z, s) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = sm(x - xi), fz = sm(z - zi);
  const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

// Octavas: n capas, cada una el doble de fina y la mitad de fuerte. Resultado aprox. en 0..1.
export function fbm(x, z, s, n = 3) {
  let v = 0, amp = 1, tot = 0, f = 1;
  for (let i = 0; i < n; i++) { v += noise(x * f, z * f, s + i * 31) * amp; tot += amp; amp *= .5; f *= 2; }
  return v / tot;
}
