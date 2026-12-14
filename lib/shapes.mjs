const point = (x, y) => `${x},${y}`;
const polygon = (...points) => `<polygon points="${points.map(p => point(...p)).join(' ')}"/>`;
const path = d => `<path d="${d}"/>`;
const line = (x1,y1,x2,y2) => `<path class="detail" d="M${x1} ${y1} L${x2} ${y2}"/>`;
const rect = (x,y,w,h,r=0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const ellipse = (rx,ry) => `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}"/>`;
const diamond = (a,b) => polygon([0,-b],[a,0],[0,b],[-a,0]);
const wave = (a,b) => `M${-a} ${-b} H${a} V${b-14} C${a/2} ${b-42} ${-a/2} ${b+20} ${-a} ${b-4} Z`;

export const elliptical = new Set(['use-case','atribut','laten','galat','initial','final','on-page','actor-circle']);
export const diamonds = new Set(['decision','relasi','merge-node']);
export const iconKinds = new Set(['on-page','merge','extract','initial','final','fork','join','merge-node','aktor']);

export function shape(kind, w, h, notation) {
  const a = w/2, b = h/2, d = 23;
  if (diamonds.has(kind)) return diamond(a,b);
  if (elliptical.has(kind)) {
    if (kind === 'initial') return '<circle class="solid" r="17"/>';
    if (kind === 'final') return '<circle r="21"/><circle class="solid" r="13"/>';
    return ellipse(a,b);
  }
  switch (kind) {
    case 'terminator': return rect(-a,-b,w,h,b);
    case 'predefined-process': return rect(-a,-b,w,h)+line(-a+d,-b,-a+d,b)+line(a-d,-b,a-d,b);
    case 'data': return polygon([-a+d,-b],[a,-b],[a-d,b],[-a,b]);
    case 'manual-input': return polygon([-a,-b+d],[a,-b],[a,b],[-a,b]);
    case 'manual-operation': return polygon([-a,-b],[a,-b],[a-d,b],[-a+d,b]);
    case 'document': return path(wave(a,b));
    case 'multi-document': return `<g transform="translate(0 -14)">${path(wave(a-16,b-14))}</g><g transform="translate(-8 -7)">${path(wave(a-16,b-14))}</g><g transform="translate(-16 0)">${path(wave(a-16,b-14))}</g>`;
    case 'stored-data': return path(`M${-a+d} ${-b} H${a} Q${a-2*d} 0 ${a} ${b} H${-a+d} Q${-a-d} 0 ${-a+d} ${-b} Z`);
    case 'database': return path(`M${-a} ${-b+18} A${a} 18 0 0 1 ${a} ${-b+18} V${b-18} A${a} 18 0 0 1 ${-a} ${b-18} Z`)+
      `<path class="detail" d="M${-a} ${-b+18} A${a} 18 0 0 0 ${a} ${-b+18}"/>`;
    case 'internal-storage': return rect(-a,-b,w,h)+line(-a+d,-b,-a+d,b)+line(-a,-b+d,a,-b+d);
    case 'preparation': return polygon([-a+d,-b],[a-d,-b],[a,0],[a-d,b],[-a+d,b],[-a,0]);
    case 'delay': return path(`M${-a} ${-b} H${a-b} A${b} ${b} 0 0 1 ${a-b} ${b} H${-a} Z`);
    case 'display': return path(`M${-a} 0 L${-a+d} ${-b} H${a-d} Q${a+d} 0 ${a-d} ${b} H${-a+d} Z`);
    case 'off-page': return polygon([-a,-b],[a,-b],[a,b-d],[0,b],[-a,b-d]);
    case 'merge': return polygon([-a,-b],[a,-b],[0,b]);
    case 'extract': return polygon([0,-b],[a,b],[-a,b]);
    case 'sort': return diamond(a,b)+line(-a,0,a,0);
    case 'collate': return polygon([-a,-b],[a,-b],[0,0])+polygon([-a,b],[a,b],[0,0]);
    case 'loop-start': return polygon([-a+d,-b],[a-d,-b],[a,-b+d],[a,b],[-a,b],[-a,-b+d]);
    case 'loop-end': return polygon([-a,-b],[a,-b],[a,b-d],[a-d,b],[-a+d,b],[-a,b-d]);
    case 'annotation': return `<path class="detail" d="M${-a+d} ${-b} H${-a} V${b} H${-a+d}"/>`;
    case 'sequential-storage': return ellipse(Math.min(a,b)-9,Math.min(a,b)-9)+line(0,b-9,a,b-9);
    case 'card': return polygon([-a+d,-b],[a,-b],[a,b],[-a,b],[-a,-b+d]);
    case 'paper-tape': return path(`M${-a} ${-b+12} Q${-a/2} ${-b-12} 0 ${-b+12} T${a} ${-b+12} V${b-12} Q${a/2} ${b+12} 0 ${b-12} T${-a} ${b-12} Z`);
    case 'parallel-mode': return line(-a,-b,a,-b)+line(-a,b,a,b);
    case 'aktor': return '<path class="detail" d="M0 -13 V14 M-26 1 H26 M0 14 L-23 38 M0 14 L23 38"/><circle cy="-28" r="14"/>';
    case 'proses': return notation === 'yourdon' ? ellipse(a,b) : rect(-a,-b,w,h,14);
    case 'penyimpanan': return line(-a,-b,a,-b)+line(-a,b,a,b)+(notation==='gane-sarson' ? line(-a,-b,-a,b) : '');
    case 'action': return rect(-a,-b,w,h,18);
    case 'fork': case 'join': return '<rect class="solid" x="-65" y="-6" width="130" height="12"/>';
    default: return rect(-a,-b,w,h);
  }
}
