// Panel-by-panel compositing for browsers without WebGL 2.
const Finishes = (() => {
  const defaults = [1,0,0,0,0,0,0,1,1,0,0,0,0,0];
  const recent = new Map(), pending = new Map();
  const budget = 54 * 1024 * 1024;
  let used = 0;

  function asset(index) {
    return window.inlineLayers?.[index] || 'layers/' + String(index).padStart(2, '0') + '.bin';
  }

  async function fetchLayers(index) {
    const src = asset(index);
    let bytes;
    if (src.startsWith('data:')) {
      const raw = atob(src.slice(src.indexOf(',') + 1));
      bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; ++i) bytes[i] = raw.charCodeAt(i);
    } else {
      const res = await fetch(src);
      if (!res.ok) throw Error('Panel layers unavailable for view ' + index);
      bytes = new Uint8Array(await res.arrayBuffer());
    }
    const header = new DataView(bytes.buffer);
    if (bytes.length < 16 || header.getUint32(0) !== 0x464e5331) throw Error('Invalid layer file');
    let start = 16;
    const layers = [4,8,12].map(pos => {
      const end = start + header.getUint32(pos, true);
      const layer = new Blob([bytes.subarray(start, end)], {type:'image/webp'});
      start = end;
      return layer;
    });
    if (start !== bytes.length) throw Error('Incomplete layer file');
    return layers;
  }

  async function decode(ctx, source, mask = false) {
    const img = new Image();
    const url = typeof source === 'string' ? source : URL.createObjectURL(source);
    try {
      img.src = url;
      await img.decode();
      const {naturalWidth:w, naturalHeight:h} = img;
      if (!ctx.canvas.width) {
        ctx.canvas.width = w;
        ctx.canvas.height = h;
      }
      if (ctx.canvas.width !== w || ctx.canvas.height !== h) throw Error('Mismatched finish layers');
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(img,0,0);
      const {data} = ctx.getImageData(0,0,w,h);
      if (!mask) return new Uint32Array(data.buffer);
      const labels = new Uint8Array(w*h);
      for (let i=0; i<labels.length; ++i) labels[i] = data[i*4] >> 4;
      return labels;
    } finally {
      if (typeof source !== 'string') URL.revokeObjectURL(url);
    }
  }

  async function readFrame(index, baseURL) {
    const [alt, black, mask] = await fetchLayers(index);
    const canvas = document.createElement('canvas');
    canvas.width = 0;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    try {
      const [base, veneer, dark, labels] = await Promise.all([
        decode(ctx,baseURL), decode(ctx,alt), decode(ctx,black), decode(ctx,mask,true)
      ]);
      const bytes = labels.length*13;
      const item = {base, veneer, dark, labels, width:canvas.width, height:canvas.height, bytes};
      while (recent.size && (recent.size>=4 || used+bytes>budget)) {
        const key = recent.keys().next().value;
        used -= recent.get(key).bytes;
        recent.delete(key);
      }
      used += bytes;
      recent.set(index,item);
      return item;
    } finally {
      canvas.width = 0;
    }
  }

  function frame(index, baseURL) {
    const item = recent.get(index);
    if (item) {
      recent.delete(index);
      recent.set(index, item);
      return item;
    }
    if (!pending.has(index)) {
      pending.set(index, readFrame(index,baseURL).finally(() => pending.delete(index)));
    }
    return pending.get(index);
  }

  async function render(index, options, baseURL) {
    const picks = Uint8Array.from(defaults, (d,i) => {
      const finish = options[i] ?? d;
      return finish === d ? 0 : finish >= 2 ? finish : 1;
    });
    if (!picks.some(Boolean)) return baseURL;
    const {base, veneer, dark, labels, width, height} = await frame(index,baseURL);
    const result = new Uint32Array(base);
    const resultRGBA = new Uint8ClampedArray(result.buffer);
    const baseRGBA = new Uint8ClampedArray(base.buffer);
    const veneerRGBA = new Uint8ClampedArray(veneer.buffer);
    let changed = false;
    for (let i=0; i<labels.length; ++i) {
      const panel = labels[i];
      if (!panel) continue;
      const choice = picks[panel-1];
      if (!choice) continue;
      if (choice === 3) {
        // Walnut is already in the base image for the baffle/ends and in the
        // alternate veneer layer for the other panels. Stain the walnut only.
        const walnut = defaults[panel-1] === 1 ? baseRGBA : veneerRGBA;
        const j = i*4;
        resultRGBA[j] = walnut[j]*.68;
        resultRGBA[j+1] = walnut[j+1]*.62;
        resultRGBA[j+2] = walnut[j+2]*.55;
        resultRGBA[j+3] = walnut[j+3];
      } else result[i] = choice === 1 ? veneer[i] : dark[i];
      changed = true;
    }
    if (!changed) return baseURL;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const image = new ImageData(new Uint8ClampedArray(result.buffer),width,height);
    canvas.getContext('2d').putImageData(image,0,0);
    // Lossless output avoids re-compressing untouched hardware or panels.
    const url = canvas.toDataURL('image/png');
    canvas.width = 0;
    return url;
  }
  // Use the same per-pixel material IDs as the compositing pass.
  async function pick(index, u, v, baseURL) {
    if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) return -1;
    const {labels, width, height} = await frame(index,baseURL);
    const label = labels[Math.floor(v*height)*width+Math.floor(u*width)];
    return label >= 1 && label <= defaults.length ? label-1 : -1;
  }
  return {asset, render, pick};
})();
window.Finishes = Finishes;
