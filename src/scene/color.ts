/** Hex colour helpers. */
const hx = (c: string) => [1, 3, 5].map((i) => parseInt(c.substr(i, 2), 16));
/** Blend two #rrggbb colours: u=0 gives a, u=1 gives b. */
export const mix = (a: string, b: string, u: number): string => {
  const A = hx(a), B = hx(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * u).toString(16).padStart(2, '0')).join('');
};
