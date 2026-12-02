const INV_SQRT_2PI = 0.3989422804014327;
const SQRT_2PI = 2.5066282746310002;

/**
 * Standard normal CDF using Hart (1968) / West (2005) "double precision"
 * rational approximation. Absolute error is below 1e-14 across the real line,
 * which matters for IV solving: the older Abramowitz–Stegun 7.1.26 formula has
 * error up to 7.5e-8, i.e. about ₹0.002 on a 24,000 spot, enough to move an IV
 * solve by a visible amount on cheap far-OTM options.
 */
export function normalCdf(x: number): number {
  const z = Math.abs(x);
  let tail: number;

  if (z > 37) {
    tail = 0;
  } else {
    const e = Math.exp(-0.5 * z * z);
    if (z < 7.07106781186547) {
      let num = 3.52624965998911e-2 * z + 0.700383064443688;
      num = num * z + 6.37396220353165;
      num = num * z + 33.912866078383;
      num = num * z + 112.079291497871;
      num = num * z + 221.213596169931;
      num = num * z + 220.206867912376;
      let den = 8.83883476483184e-2 * z + 1.75566716318264;
      den = den * z + 16.064177579207;
      den = den * z + 86.7807322029461;
      den = den * z + 296.564248779674;
      den = den * z + 637.333633378831;
      den = den * z + 793.826512519948;
      den = den * z + 440.413735824752;
      tail = (e * num) / den;
    } else {
      let b = z + 0.65;
      b = z + 4 / b;
      b = z + 3 / b;
      b = z + 2 / b;
      b = z + 1 / b;
      tail = e / b / SQRT_2PI;
    }
  }

  return x > 0 ? 1 - tail : tail;
}

export function normalPdf(x: number): number {
  return INV_SQRT_2PI * Math.exp(-0.5 * x * x);
}

export function d1d2(params: {
  spot: number;
  strike: number;
  timeToExpiry: number;
  rate: number;
  volatility: number;
}): { d1: number; d2: number } {
  const { spot, strike, timeToExpiry: t, rate, volatility: sigma } = params;
  const sqrtT = Math.sqrt(t);
  const d1 = (Math.log(spot / strike) + (rate + 0.5 * sigma * sigma) * t) / (sigma * sqrtT);
  return { d1, d2: d1 - sigma * sqrtT };
}
