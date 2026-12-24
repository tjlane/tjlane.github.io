// Lossless electrical prototype, driven by an ideal voltage source.
// All three branches terminate in nominal 8 ohm resistors. The SP22R has no coil.
const Network = (() => {
  const R = 8, tau = 2 * Math.PI;
  // Starting with a series arm, these normalized ladder coefficients synthesize
  // LR2: H(p)=1/(1+p)²; LR4: H(p)=1/(1+sqrt(2)p+p²)².
  // The components in each ladder load one another.
  const prototypes = {
    2: [2, 1/2],
    4: [4*Math.SQRT2/3, 9/(4*Math.SQRT2), 2*Math.SQRT2/3, 1/(2*Math.SQRT2)]
  };
  const names = ['woofer', 'midrange', 'tweeter'];
  const dB = a => 20 * Math.log10(Math.max(a, 1e-15));

  function design({
    low = 300, high = 2600, midPad = 5.6, highPad = 7.1,
    midSens = 92, angle = 0, order = 2, reverse = order === 2
  } = {}) {
    if (![low, high, midPad, highPad, midSens, angle].every(Number.isFinite) ||
        low <= 0 || high <= low || midPad < 0 || highPad < 0) {
      throw new RangeError('Use finite values, ordered positive frequencies and nonnegative attenuation.');
    }
    if (order !== 2 && order !== 4) throw new RangeError('Use a second- or fourth-order Linkwitz–Riley filter.');
    const g = prototypes[order];
    const lo = tau*low, hi = tau*high, bd = hi-lo;
    const trims = [0, midPad, highPad];
    const sensitivity = [86.4, midSens, 93.5];
    const gain = trims.map((pad,k) => 10**((sensitivity[k]-86.4-pad)/20));
    const projection = tau * Math.sin(angle*Math.PI/180) / 343;
    // Positive elevation moves the listener toward the tweeter. With exp(+jwt)
    // a shorter path gives a positive phase. Height is measured along the baffle.
    const rotations = [-0.612*projection, reverse ? Math.PI : 0, 0.140*projection];

    const branches = trims.map((pad,k) => {
      const ratio = 10**(-pad/20);
      // A constant-resistance L-pad after the filter. Bypass removes both parts.
      const rs = R*(1-ratio), rp = ratio === 1 ? Infinity : R*ratio/(1-ratio);
      const stages = g.map((a,j) => {
        const series = j%2 === 0;
        let L = 0, C = 0;
        if (k === 0) {
          if (series) L = a*R/lo;
          else C = a/(R*lo);
        } else if (k === 2) {
          if (series) C = 1/(a*R*hi);
          else L = R/(a*hi);
        } else {
          // Low-pass to band-pass transform p=(s²+lo*hi)/(bd*s).
          // Each series arm becomes a series LC. Each shunt becomes a parallel LC.
          L = series ? a*R/bd : R*bd/(a*lo*hi);
          C = series ? bd/(a*R*lo*hi) : a/(R*bd);
        }
        return { L: L*1e3, C: C*1e6 }; // mH and µF
      });
      return {stages, rs, rp};
    });

    function at(f) {
      if (!(f > 0 && Number.isFinite(f))) throw new RangeError('Frequency must be positive.');
      const x = [f/low, (f*f-low*high)/((high-low)*f), -high/f];
      let yr = 0, yi = 0, pr = 0, pi = 0;
      const levels = [];
      for (let k=0; k<3; k++) {
        // Set output voltage to 1. Current is normalized by R. Traverse the
        // complete ladder backwards to obtain the source voltage and current.
        // Working with reactances/susceptances avoids singularities at midband.
        let vr = 1, vi = 0, ir = 1, ii = 0;
        for (let j=g.length-1; j>=0; j--) {
          const b = g[j]*x[k];
          if (j%2) { ir -= b*vi; ii += b*vr; }
          else     { vr -= b*ii; vi += b*ir; }
        }
        const norm = vr*vr + vi*vi;
        // Branches are paralleled, hence the admittances I/(R*V) add.
        yr += (ir*vr + ii*vi)/(norm*R);
        yi += (ii*vr - ir*vi)/(norm*R);
        // Combine complex pressure surrogates, not dB magnitudes. Tweeter and
        // woofer are in phase on the baffle normal only before filtering.
        const a = k === 1 ? rotations[k] : f*rotations[k];
        const c = Math.cos(a), s = Math.sin(a);
        pr += gain[k]*(vr*c + vi*s)/norm;
        pi += gain[k]*(vr*s - vi*c)/norm;
        levels.push(dB(gain[k]/Math.sqrt(norm)));
      }
      return {
        levels, sum:dB(Math.hypot(pr,pi)),
        z:1/Math.hypot(yr,yi), phase:-Math.atan2(yi,yr)*180/Math.PI
      };
    }

    function spice() {
      const lines = [
        'Stradivari - ideal LR' + order + ' 3-way passive crossover, ' + low + ' Hz / ' + high + ' Hz',
        '* AC 1 V source, ideal parts, resistive 8 ohm loads. No acoustic model.',
        '* Nominal driver voltages are measured from the output nodes to ground.',
        '* Midrange polarity in the acoustic sum: ' + (reverse ? 'reversed' : 'normal') +
          '. This does not change a resistor load.',
        'Vin input 0 AC 1'
      ];
      const number = n => Number(n.toPrecision(12)).toString();
      branches.forEach(({stages,rs,rp}, k) => {
        const out = names[k], tag = out[0], last = rs ? tag+'_pad' : out;
        lines.push('', '* ' + out);
        let node = 'input';
        stages.forEach(({L,C},j) => {
          const arm = tag + (j+1);
          const series = j%2 === 0;
          const next = series ? (j === stages.length-2 ? last : tag+'_a'+j) : '0';
          const join = series && L && C ? tag+'_lc'+(j+1) : next;
          if (L) lines.push('L'+arm+' '+node+' '+join+' '+number(L*1e-3));
          if (C) lines.push('C'+arm+' '+(series && L ? join : node)+' '+next+' '+number(C*1e-6));
          if (series) node = next;
        });
        if (rs) {
          lines.push('R'+tag+'s '+last+' '+out+' '+number(rs));
          lines.push('R'+tag+'p '+out+' 0 '+number(rp));
        }
        lines.push('R'+tag+'load '+out+' 0 '+R);
      });
      lines.push('', '.ac dec 120 20 20000',
        '.print ac vdb(woofer) vdb(midrange) vdb(tweeter)', '.end', '');
      return lines.join('\n');
    }
    return {branches, at, spice, order, reverse};
  }

  return {design};
})();
