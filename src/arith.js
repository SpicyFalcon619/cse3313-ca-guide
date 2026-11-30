'use strict';
/* Shift-and-add multiplication and restoring division, as drawn in Tasmin Sanjida's Content 09. */
const arith = (function () {
  const bin = (v, w) => v.toString(2).padStart(w, '0');

  /* Slide 4: 2n-bit multiplicand shifts left, n-bit multiplier shifts right, product accumulates. */
  function multiply(multiplicand, multiplier, bits) {
    let mcand = multiplicand, mult = multiplier, product = 0;
    const steps = [];
    for (let i = 1; i <= bits; i++) {
      const bit = mult & 1;
      const added = bit === 1;
      if (added) product += mcand;
      const row = { step: i, bit, added, afterAdd: product };
      mcand *= 2; mult >>= 1;
      row.multiplicand = mcand; row.multiplier = mult; row.product = product;
      steps.push(row);
    }
    return { product, steps, bits };
  }

  /* Slide 6: the multiplier sits in the right half of the product register; the multiplicand stays still. */
  function multiplyOptimized(multiplicand, multiplier, bits) {
    let product = multiplier; // left half 0, right half the multiplier
    const steps = [];
    for (let i = 1; i <= bits; i++) {
      const bit = product & 1;
      if (bit) product += multiplicand * 2 ** bits;
      const afterAdd = product;
      product = Math.floor(product / 2);
      steps.push({ step: i, bit, added: bit === 1, afterAdd, product });
    }
    return { product, steps, bits };
  }

  /* Slide 10: A <- 0, M <- divisor, Q <- dividend; repeat n times: shift A:Q left, A <- A - M, restore if negative. */
  function divide(dividend, divisor, bits) {
    if (divisor === 0) throw new Error('Check for a zero divisor first: division by zero is undefined.');
    let A = 0, Q = dividend;
    const M = divisor, mask = 2 ** bits - 1;
    const steps = [];
    for (let i = 1; i <= bits; i++) {
      const top = (Q >> (bits - 1)) & 1;
      A = A * 2 + top; Q = (Q * 2) & mask;
      const afterShift = { A, Q };
      A -= M;
      const negative = A < 0;
      const afterSub = A;
      if (negative) { A += M; } else { Q |= 1; }
      steps.push({ step: i, shiftA: afterShift.A, shiftQ: afterShift.Q, sub: afterSub, negative, A, Q });
    }
    return { quotient: Q, remainder: A, steps, bits };
  }

  return { multiply, multiplyOptimized, divide, bin };
})();
if (typeof module !== 'undefined') module.exports = arith;
