import dagre from '@dagrejs/dagre';
import { validate, implicitEdge } from './spec.mjs';
import { shape, elliptical, diamonds, iconKinds } from './shapes.mjs';
import { checkGeometry, expand, midpoint, orthogonal, overlaps, placeLabel, rectangle } from './geometry.mjs';

export const width = 1400;
const maxHeight = 2000;
const fontSize = 40.57;
const leading = 49;
const pad = 42;
const palettes = {
  mono: ['#1b1b1b','#fff','#f3f3f3','#333'],
  warna: ['#17394a','#f0f7fb','#e0eff3','#34576a'],
};
export const xml = text => String(text).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
const round = n => Math.round(n*100)/100;
const pair = ({x,y}) => `${round(x)} ${round(y)}`;

function measure(text) {
  return [...text].reduce((sum,char) => sum + (/[ .,:;!|ilI'’]/.test(char) ? .36 :
    /[MW@%#&]/.test(char) || /[^\x00-\xFF]/.test(char) ? 1.05 :
      /[A-Z]/.test(char) ? .75 : .59), 0)*fontSize;
}

function wrap(label, available) {
  const lines = [];
  for (const paragraph of label.trim().split(/\n/)) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      if (measure(word) > available) throw new Error(`Teks terlalu panjang tanpa spasi: “${word}”. Ringkas label.`);
      if (line && measure(line+' '+word) > available) { lines.push(line); line = ''; }
      line += (line ? ' ' : '')+word;
    }
    if (line) lines.push(line);
  }
  return lines;
}

function text(lines,x,y,anchor='middle',klass='') {
  return `<text x="${round(x)}" y="${round(y-(lines.length-1)*leading/2)}" text-anchor="${anchor}" dominant-baseline="central"${klass ? ` class="${klass}"` : ''}>${lines.map((l,i)=>`<tspan x="${round(x)}"${i ? ` dy="${leading}"` : ''}>${xml(l)}</tspan>`).join('')}</text>`;
}
const path = (points, props='') => `<path ${props} d="M${points.map(pair).join(' L')}"/>`;
const labelBG = (x,y,w,h) => `<rect class="paper" x="${round(x-w/2)}" y="${round(y-h/2)}" width="${round(w)}" height="${round(h)}" rx="8"/>`;
const edgeText = (lines,x,y) => lines.length ? `<g class="edge-label">${labelBG(x,y,Math.max(...lines.map(measure))+12,lines.length*leading)+text(lines,x,y)}</g>` : '';
const shift = (x,y,content) => `<g transform="translate(${round(x)} ${round(y)})">${content}</g>`;

function prepare(node, notation, cap) {
  const {kind,label} = node;
  const isDiamond = diamonds.has(kind) || kind === 'sort';
  const isOval = elliptical.has(kind) || (kind === 'proses' && notation === 'yourdon');
  const icon = iconKinds.has(kind) || ['collate','sequential-storage','parallel-mode'].includes(kind);
  const lines = wrap(label, Math.max(45,Math.min(cap-(isDiamond ? 89 : isOval ? 85 : 74), isDiamond ? 260 : 345)));
  const attr = (node.attributes || []).flatMap(item => wrap(item,cap-72));
  const ops = (node.operations || []).flatMap(item => wrap(item,cap-72));
  const widest = Math.max(...lines.concat(attr,ops).map(measure));
  const width = Math.min(cap,Math.max(icon ? 140 : 215,widest+(icon ? 18 : isDiamond ? 145 : isOval ? 108 : 78)));
  if (icon) {
    const compact={initial:34,final:42};
    const sw = compact[kind] || (kind === 'aktor' ? 52 : kind === 'on-page' ? 66 : 130);
    const sh = compact[kind] || (kind === 'aktor' ? 84 : kind === 'on-page' ? 66 : ['fork','join'].includes(kind) ? 12 : 63);
    const inline=['initial','final','fork','join','merge-node'].includes(kind);
    if (inline) {
      const inlineLines=wrap(label,Math.max(50,cap-sw-45));
      const labelW=Math.max(...inlineLines.map(measure));
      return {...node,width:sw+labelW+39,height:Math.max(sh,inlineLines.length*leading),sw,sh,lines:inlineLines,icon,inline};
    }
    const inside = kind === 'on-page' && lines.length === 1 && widest <= 48;
    return {...node, width, height: sh+(inside ? 0 : lines.length*leading+10), sw, sh, lines, inside, icon};
  }
  const extra = (attr.length? 20 : 0)+(ops.length? 20 : 0);
  let height = (lines.length+attr.length+ops.length)*leading+extra+(isDiamond ? 114 : isOval ? 77 : 62);
  if (isDiamond) for (const [i,line] of lines.entries()) {
    const outerY=Math.abs(i-(lines.length-1)/2)*leading+25;
    height=Math.max(height,2*outerY/(1-(measure(line)+8)/width));
  }
  return {...node,width,height,sw:width,sh:height,lines,attr,ops};
}

const nodeShapeCenter = n => n.inline ? {x:n.x-n.width/2+n.sw/2,y:n.y} : {x:n.x,y:n.y-n.height/2+n.sh/2};
function drawNode(n,notation) {
  const center = nodeShapeCenter(n);
  if (n.inline) return shift(center.x,center.y,`<g class="node" data-kind="${n.kind}">${shape(n.kind,n.sw,n.sh,notation)}${text(n.lines,n.sw/2+16,0,'start')}</g>`);
  if (n.icon) return shift(center.x,center.y,`<g class="node" data-kind="${n.kind}">${shape(n.kind,n.sw,n.sh,notation)}${text(n.lines,0,n.inside ? 0 : n.sh/2+10+n.lines.length*leading/2)}</g>`);
  const compartments = n.attr.length || n.ops.length;
  let labels = text(n.lines,0,compartments ? -n.sh/2+30+n.lines.length*leading/2 : ['document','multi-document'].includes(n.kind) ? -7 : n.kind === 'database' ? 13 : n.kind === 'internal-storage' ? 8 : 0, 'middle', compartments ? 'heading' : '');
  let y = -n.sh/2+30+n.lines.length*leading;
  for (const group of [n.attr,n.ops]) if (group.length) {
    labels += path([{x:-n.sw/2,y:y+4},{x:n.sw/2,y:y+4}],'class="detail"')+
      text(group,-n.sw/2+20,y+20+group.length*leading/2,'start');
    y += 20+group.length*leading;
  }
  return shift(center.x,center.y,`<g class="node" data-kind="${n.kind}">${shape(n.kind,n.sw,n.sh,notation)}${labels}</g>`);
}

function connection(n,toward,notation) {
  const c = nodeShapeCenter(n);
  const dx=toward.x-c.x, dy=toward.y-c.y, a=n.sw/2, b=n.sh/2;
  if (!dx && !dy) return c;
  const t = diamonds.has(n.kind) || n.kind === 'sort' ? 1/(Math.abs(dx)/a+Math.abs(dy)/b) :
    elliptical.has(n.kind) || (n.kind==='proses' && notation==='yourdon') ? 1/Math.hypot(dx/a,dy/b) :
    1/Math.max(Math.abs(dx)/a,Math.abs(dy)/b);
  let x=dx*t,y=dy*t;
  if (Math.abs(x)>.99*a) {
    if (['extract','merge'].includes(n.kind)) x/=2;
    if (n.kind==='collate') x=0;
  }
  if (n.kind==='manual-input' && y<-.99*b) y+=23*(a-x)/(2*a);
  if (['document','multi-document'].includes(n.kind) && y>.99*b) {
    const right=(x+a)/(2*a);
    const base=n.kind==='multi-document'?b-14:b;
    y=base-14*right**3-42*3*right**2*(1-right)+20*3*right*(1-right)**2-4*(1-right)**3;
  }
  if (['data','manual-operation'].includes(n.kind) && Math.abs(x)>.99*a) {
    if (n.kind==='data') x+=x>0 ? -23*(y+b)/(2*b) : 23*(b-y)/(2*b);
    else x-=Math.sign(x)*23*(y+b)/(2*b);
  }
  return {x:c.x+x,y:c.y+y};
}

function relationStyle(kind, type, from, to, notation) {
  const head = name => ` marker-end="url(#${name})"`;
  const tail = name => ` marker-start="url(#${name})"`;
  if (type === 'erd' && notation === 'crow-foot') {
    const names = {'1':'one','0..1':'zero-one','0..*':'zero-many','1..*':'one-many'};
    return tail(names[from])+head(names[to]);
  }
  if (kind === 'association') return '';
  if (kind === 'aggregation' || kind === 'composition') return tail(kind);
  if (kind === 'generalization' || kind === 'realization') return head('triangle')+(kind === 'realization' ? ' stroke-dasharray="12 8"' : '');
  if (kind === 'correlation') return head('open')+tail('open');
  if (kind === 'annotation') return ' stroke-dasharray="9 7"';
  if (['include','extend','dependency','moderation','return'].includes(kind))
    return head('open')+' stroke-dasharray="12 8"';
  return head(kind === 'async' ? 'open' : 'arrow');
}

function markers() {
  const mark = (id,d,fill='none') => `<marker id="${id}" viewBox="0 0 42 30" refX="40" refY="15" markerWidth="42" markerHeight="30" markerUnits="userSpaceOnUse" orient="auto-start-reverse" overflow="visible"><path transform="translate(42) scale(-1 1)" d="${d}" fill="${fill}" stroke="var(--ink)" stroke-width="3"/></marker>`;
  return mark('arrow','M2 15 L20 6 V24 Z','var(--ink)')+mark('open','M20 6 L2 15 L20 24')+
    mark('triangle','M2 15 L24 3 V27 Z','#fff')+
    mark('aggregation','M2 15 L15 5 L28 15 L15 25 Z','#fff')+
    mark('composition','M2 15 L15 5 L28 15 L15 25 Z','var(--ink)')+
    mark('one','M8 5 V25 M22 5 V25')+
    mark('zero-one','M8 5 V25 M34 15 A6 6 0 1 1 22 15 A6 6 0 1 1 34 15','#fff')+
    mark('zero-many','M2 3 L17 15 L2 27 M34 15 A6 6 0 1 1 22 15 A6 6 0 1 1 34 15','#fff')+
    mark('one-many','M2 3 L17 15 L2 27 M23 5 V25');
}

function checkFit(w,h) {
  if (w > width || h > maxHeight)
    throw new Error(`Diagram membutuhkan ${Math.ceil(w)/10} × ${Math.ceil(h)/10} cm, melebihi 14 × 20 cm. Ringkas label, ganti arah TB/LR, atau pecah diagram.`);
}

function ports(node, toward, notation, direction,{side:forced,offset=0}={}) {
  const {x,y}=nodeShapeCenter(node);
  const r=expand(rectangle(node.x,node.y,node.width,node.height,node.id),16);
  const horizontal=toward.x>x?'right':'left', vertical=toward.y>y?'bottom':'top';
  const preferred=forced||(direction==='LR'?(Math.abs(toward.x-x)>1?horizontal:vertical):(Math.abs(toward.y-y)>1?vertical:horizontal));
  const sides=[
    ['left',{x:r.left,y}],['right',{x:r.right,y}],
    ['top',{x,y:r.top}],['bottom',{x,y:r.bottom}],
  ];
  return sides.filter(([side])=>node.inline?side!=='right':side!=='bottom'||!node.icon||node.inside).map(([side,outer])=>{
    const port=connection(node,outer,notation);
    const lateral=side==='left'||side==='right';
    if (offset && !node.icon && (lateral===(direction==='LR'))) {
      const axis=lateral?'y':'x', cross=lateral?'x':'y';
      const size=(lateral?node.sh:node.sw)/2, other=(lateral?node.sw:node.sh)/2;
      const step=Math.max(-size+20,Math.min(size-20,offset));
      const sign=Math.sign(port[cross]-(lateral?x:y));
      outer[axis]+=step;
      port[axis]+=step;
      if (elliptical.has(node.kind)||(node.kind==='proses'&&notation==='yourdon'))
        port[cross]-=sign*other*(1-Math.sqrt(1-(step/size)**2));
      else if (diamonds.has(node.kind)||node.kind==='sort')
        port[cross]-=sign*other*Math.abs(step/size);
    }
    return {node:node.id,outer,port,penalty:side===preferred?0:side===horizontal||side===vertical?102:167};
  });
}

function graph(spec) {
  const {nodes,edges,lanes=[],type} = spec;
  const notation = spec.notation || (type === 'dfd' ? 'yourdon' : 'crow-foot');
  const rankdir = spec.direction || (['kerangka-pikir','kerangka-konseptual','dfd','erd','sem','uml-use-case'].includes(type) ? 'LR' : 'TB');
  const actors=new Set(nodes.filter(n=>n.kind==='aktor').map(n=>n.id));
  const relations=edges.map(e=>{
    const kind=e.kind||implicitEdge(type);
    const tag=['extend','include'].includes(kind)?`«${kind}»`:'';
    const ends=type==='uml-use-case'&&kind==='association'&&actors.has(e.to)?{from:e.to,to:e.from}:{};
    return {...e,...ends,kind,lines:wrap([tag,e.label].filter(Boolean).join('\n'),245)};
  });
  const ordinary=relations.filter(e=>e.kind!=='moderation');
  const dfdPairs=new Map();
  const pairKey=e=>[e.from,e.to].sort().join(':');
  if (type==='dfd') for (const edge of ordinary) {
    const key=pairKey(edge);
    if (!dfdPairs.has(key)) dfdPairs.set(key,[]);
    dfdPairs.get(key).push(edge);
  }
  const spacing=peers=>peers.length<3?44:Math.max(...peers.map(e=>
    rankdir==='LR'?e.lines.length*leading:Math.max(...e.lines.map(measure))+16))+34;
  const moderators=relations.filter(e=>e.kind==='moderation');
  const onRail=new Set(moderators.map(e=>e.from).filter(id=>rankdir==='LR' && !ordinary.some(e=>e.from===id||e.to===id)));
  const lrGap=Math.max(112,...ordinary.flatMap(e=>e.lines.map(line=>measure(line)+
    (ordinary.some(r=>r.from===e.to&&r.to===e.from)?70:36))));
  const layout = new dagre.graphlib.Graph({multigraph:true,compound:!!lanes.length});
  const layoutId=id=>'node:'+id;
  layout.setGraph({rankdir,nodesep:66,ranksep:rankdir==='LR'?lrGap:
    ordinary.some(e=>e.fromCardinality||e.toCardinality)?136:86,edgesep:32,marginx:pad,marginy:pad+25});
  layout.setDefaultEdgeLabel(()=>({}));
  const focused=['kerangka-konseptual','sem'].includes(type);
  const cap = lanes.length ? Math.floor((width-200)/lanes.length) : rankdir==='LR' && !focused ? 355 : focused ? 410 : 498;
  const offRail=[];
  for (const lane of lanes) layout.setNode('lane:'+lane.id,{});
  for (const n of nodes) {
    const box=prepare(n,notation,cap);
    for (const peers of dfdPairs.values()) {
      if (peers.length<3 || ![peers[0].from,peers[0].to].includes(n.id)) continue;
      const span=(peers.length-1)*spacing(peers)+48;
      if (rankdir==='LR') box.height=box.sh=Math.max(box.height,span);
      else box.width=box.sw=Math.max(box.width,span);
    }
    if (onRail.has(n.id)) { offRail.push(box); continue; }
    layout.setNode(layoutId(n.id),box);
    if (n.lane) layout.setParent(layoutId(n.id),'lane:'+n.lane);
  }
  for (const [i,e] of ordinary.entries()) layout.setEdge(layoutId(e.from),layoutId(e.to),{},String(i));
  dagre.layout(layout);
  const w=lanes.length ? width : layout.graph().width;
  let h=layout.graph().height;
  const laneHeader = lanes.length ? 116 : 0;
  const boundary = type==='uml-use-case' && nodes.some(n=>n.kind==='use-case');
  const boxes = nodes.filter(n=>!onRail.has(n.id)).map(n=>layout.node(layoutId(n.id)));
  const laneWidth=(width-2*pad)/lanes.length;
  for (const [i,lane] of lanes.entries()) {
    const members=boxes.filter(n=>n.lane===lane.id).sort((a,b)=>a.y-b.y||a.x-b.x);
    let bottom=pad-52;
    for (const n of members) {
      n.x=pad+laneWidth*(i+.5);
      n.y=Math.max(n.y,bottom+52+n.height/2);
      bottom=n.y+n.height/2;
    }
    h=Math.max(h,bottom+pad);
  }
  for (const n of boxes) n.x+=(width-w)/2;
  const byId=new Map(boxes.map(n=>[n.id,n]));
  const rail=[];
  let top=pad;
  for (const n of offRail) {
    const target=moderators.find(e=>e.from===n.id);
    const from=byId.get(target.pathFrom),to=byId.get(target.to);
    const x=(connection(from,{x:to.x,y:from.y},notation).x+connection(to,{x:from.x,y:to.y},notation).x)/2;
    n.x=Math.min(width-pad-n.width/2,Math.max(pad+n.width/2,x));
    n.y=pad+n.height/2;
    for (const prev of rail) if (overlaps(expand(rectangle(n.x,n.y,n.width,n.height),24),prev))
      n.y=prev.bottom+38+n.height/2;
    rail.push(rectangle(n.x,n.y,n.width,n.height,n.id));
    top=Math.max(top,n.y+n.height/2);
  }
  if (offRail.length) {
    for (const n of boxes) n.y+=top+100-pad;
    h+=top+100-pad;
    for (const n of offRail) { boxes.push(n); byId.set(n.id,n); }
  }
  checkFit(w,h+laneHeader);
  const obstacles=boxes.map(n=>rectangle(n.x,n.y,n.width,n.height,n.id));
  for (const [i,a] of obstacles.entries()) for (const b of obstacles.slice(i+1))
    if (overlaps(a,b)) throw new Error(`Simpul ${a.id} dan ${b.id} bertumpuk.`);
  const laneBoxes = lanes.map((lane,i)=>{
    const lw=laneWidth, x=pad+lw*(i+.5);
    const lines = wrap(lane.label,lw-30);
    if (lines.length>2) throw new Error(`Judul swimlane “${lane.label}” terlalu panjang.`);
    return `<rect class="lane" data-lane="${lane.id}" x="${round(x-lw/2)}" y="${pad/2}" width="${round(lw)}" height="${h+laneHeader-pad}"/>`+
      text(lines,x,75,'middle','heading')+path([{x:x-lw/2,y:laneHeader},{x:x+lw/2,y:laneHeader}],'class="detail"');
  }).join('');
  const useCases=boxes.filter(n=>n.kind==='use-case');
  let frame='';
  if (boundary) {
    const left=Math.min(...useCases.map(n=>n.x-n.width/2))-24,right=Math.max(...useCases.map(n=>n.x+n.width/2))+24;
    const top=Math.min(...useCases.map(n=>n.y-n.height/2))-24,bottom=Math.max(...useCases.map(n=>n.y+n.height/2))+24;
    if (!boxes.some(n=>n.kind==='aktor' && n.x+n.width/2>left && n.x-n.width/2<right && n.y+n.height/2>top && n.y-n.height/2<bottom))
      frame=`<rect class="lane" x="${left}" y="${top}" width="${right-left}" height="${bottom-top}"/>`;
  }
  const routes=[];
  const curves=new Map();
  const bounds={left:20,top:20,right:width-20,bottom:h-20};
  const gutters=obstacles.map(n=>expand(n,16));
  const axis=rankdir==='LR'?'x':'y';
  const backwards=e=>byId.get(e.from)[axis]>byId.get(e.to)[axis]+1;
  for (const e of [...ordinary.sort((a,b)=>backwards(a)-backwards(b)),...moderators]) {
    const from=byId.get(e.from),to=byId.get(e.to);
    let points;
    if (e.kind==='moderation') {
      const target=curves.get(e.pathFrom+':'+e.to);
      const end=midpoint(target);
      const ends=[-1,1].map(sign=>({port:end,outer:{
        x:end.x+(end.axis==='y'?sign*18:0),y:end.y+(end.axis==='x'?sign*18:0),
      },penalty:0}));
      points=orthogonal(ports(from,end,notation,end.axis==='x'?'TB':'LR'),ends,gutters,routes,bounds,e);
    } else {
      const peers=type==='dfd' ? dfdPairs.get(pairKey(e)) :
        ordinary.filter(r=>r.from===e.from&&r.to===e.to);
      const offset=(peers.indexOf(e)-(peers.length-1)/2)*spacing(type==='dfd'?peers:[]);
      const side=backwards(e)&&peers.length===1?(rankdir==='LR'?'top':'right'):undefined;
      points=orthogonal(ports(from,to,notation,rankdir,{side,offset}),ports(to,from,notation,rankdir,{side,offset}),
        gutters,routes,bounds,e);
      if (e.kind==='flow') curves.set(e.from+':'+e.to,points);
    }
    routes.push({...e,to:e.kind==='moderation'?undefined:e.to,target:e.to,points});
  }
  const placements=[];
  let labels='';
  function addLabel(lines,points,anchor) {
    if (!lines.length) return;
    const label=placeLabel({w:Math.max(...lines.map(measure))+16,h:lines.length*leading,title:lines.join(' '),anchor},
      points,obstacles,routes,placements,bounds);
    placements.push(label);
    labels+=edgeText(lines,label.x,label.y);
  }
  for (const e of [...routes.filter(e=>e.kind==='moderation'),...routes.filter(e=>e.kind!=='moderation')]) {
    if (notation!=='crow-foot' || type!=='erd') {
      if (e.fromCardinality) addLabel([e.fromCardinality],e.points,e.points[0]);
      if (e.toCardinality) addLabel([e.toCardinality],e.points,e.points.at(-1));
    }
    const source=byId.get(e.from);
    const peers=routes.filter(r=>r!==e&&r.from===e.from);
    const branch=e.points.findIndex((point,i)=>i>0 && !peers.some(r=>r.points[i]?.x===point.x&&r.points[i]?.y===point.y));
    const labelPath=diamonds.has(source.kind)&&branch>0?e.points.slice(branch-1):e.points;
    const anchor=diamonds.has(source.kind)?midpoint(labelPath.slice(0,2)):undefined;
    addLabel(e.lines,labelPath,anchor);
  }
  checkGeometry(obstacles,routes,placements);
  const lines=routes.map(e=>path(e.points,`class="edge" data-edge="${e.from}:${e.target}"${relationStyle(e.kind,type,e.fromCardinality,e.toCardinality,notation)}`)).join('');
  return {h:h+laneHeader,body:laneBoxes+shift(0,laneHeader,frame+lines+boxes.map(n=>drawNode(n,notation)).join('')+labels)};
}

function sequence(spec) {
  const count=spec.nodes.length;
  const step=(width-2*pad)/count;
  if (step<200) throw new Error('Maksimal enam partisipan sequence per gambar cetak.');
  const people = new Map(spec.nodes.map((n,i)=>{
    const lines=wrap(n.label,step-58);
    return [n.id,{...n,x:pad+step*(i+.5),lines}];
  }));
  const header=Math.max(...[...people.values()].map(n=>n.lines.length*leading+(n.kind==='aktor'?115:66)));
  let y=header+pad*2;
  let messages='';
  for (const e of spec.edges) {
    const from=people.get(e.from).x,to=people.get(e.to).x;
    const self=from===to;
    const lines=wrap(e.label,Math.min(680,self ? step/2-26 : Math.abs(to-from)-40));
    y+=lines.length*leading/2;
    const style=relationStyle(e.kind||'flow',spec.type);
    if (self) {
      const dx=from>width/2?-Math.min(step/2,120):Math.min(step/2,120);
      messages+=edgeText(lines,from+dx/2,y)+path([{x:from,y:y+lines.length*leading/2+10},{x:from+dx,y:y+lines.length*leading/2+10},{x:from+dx,y:y+lines.length*leading/2+54},{x:from,y:y+lines.length*leading/2+54}],`class="edge"${style}`);
      y+=44;
    } else {
      messages+=edgeText(lines,(from+to)/2,y)+path([{x:from,y:y+lines.length*leading/2+8},{x:to,y:y+lines.length*leading/2+8}],`class="edge"${style}`);
    }
    y+=lines.length*leading/2+50;
  }
  const h=y+pad;
  checkFit(width,h);
  let body='';
  for (const n of people.values()) {
    const headerBody=n.kind==='aktor' ?
      shift(n.x,pad+47,`<g class="node">${shape('aktor',70,84)}</g>`)+text(n.lines,n.x,pad+95+n.lines.length*leading/2) :
      shift(n.x,pad+header/2,`<g class="node">${shape('participant',step-28,header)}${text(n.lines,0,0)}</g>`);
    body+=headerBody+path([{x:n.x,y:pad+header},{x:n.x,y:h-pad}],'class="edge" stroke-dasharray="13 11"');
  }
  return {h,body:body+messages};
}

function gantt(spec) {
  const left=440, right=width-pad, periodWidth=(right-left)/spec.periods.length;
  const vertical=spec.periods.some(p=>p.trim().split(/\s+/).some(word=>measure(word)>periodWidth-16));
  if (vertical && periodWidth<leading+16) throw new Error('Pecah Gantt agar tajuk periode tetap terbaca.');
  const periods=spec.periods.map(p=>vertical?[p.trim().replace(/\s+/g,' ')]:wrap(p,periodWidth-16));
  const top=pad+(vertical?Math.max(104,...periods.map(([period])=>measure(period)+24)):104);
  if (periods.some(p=>p.length>2)) throw new Error('Gunakan singkatan periode agar tajuk Gantt maksimal dua baris.');
  const rows=spec.tasks.map(t=>({...t,lines:wrap(t.label,left-pad-28)}));
  const h=top+pad+rows.reduce((sum,r)=>sum+Math.max(76,r.lines.length*leading+16),0);
  checkFit(width,h);
  let body=`<rect class="lane" x="${pad}" y="${pad}" width="${right-pad}" height="${h-2*pad}"/>`;
  for (let i=0;i<=periods.length;i++) {
    const x=left+periodWidth*i;
    body+=path([{x,y:pad},{x,y:h-pad}],'class="detail"');
    if (i<periods.length) {
      const cx=x+periodWidth/2, cy=(pad+top)/2;
      body+=vertical?`<g transform="translate(${pair({x:cx,y:cy})}) rotate(-90)">${text(periods[i],0,0,'middle','heading')}</g>`:
        text(periods[i],cx,cy,'middle','heading');
    }
  }
  let y=top;
  for (const row of rows) {
    const rh=Math.max(76,row.lines.length*leading+16);
    body+=path([{x:pad,y},{x:right,y}],'class="detail"')+text(row.lines,pad+13,y+rh/2,'start');
    const x=left+(row.start-1)*periodWidth+8, barWidth=(row.end-row.start+1)*periodWidth-16;
    body+=`<rect class="solid" x="${round(x)}" y="${round(y+rh/2-13)}" width="${round(barWidth)}" height="26" rx="9"/>`;
    y+=rh;
  }
  return {h,body};
}

function fishbone(spec) {
  const effect=spec.nodes.find(n=>n.kind==='efek');
  const categories=spec.nodes.filter(n=>n.kind==='kategori');
  const perSide=Math.ceil(categories.length/2);
  const col=1020/perSide;
  if (col<160) throw new Error('Pecah fishbone dengan lebih dari 12 kategori.');
  const effectLines=wrap(effect.label,207);
  const branches=categories.map(c=>{
    const causes=spec.nodes.filter(n=>spec.edges.some(e=>e.from===n.id && e.to===c.id));
    const lines=wrap(c.label,col-48);
    const leaves=causes.map(cause=>wrap(cause.label,col*.49-18));
    return {lines,leaves,extent:lines.length*leading+leaves.reduce((n,l)=>n+l.length*leading+25,0)+94};
  });
  const half=Math.max(effectLines.length*leading/2+46,...branches.map(b=>b.extent+b.lines.length*leading+8))+pad;
  const headX=1228;
  const h=half*2;
  checkFit(width,h);
  let body=path([{x:pad,y:half},{x:headX-130,y:half}],'class="edge" marker-end="url(#arrow)"')+
    shift(headX,half,`<g class="node">${shape('process',260,effectLines.length*leading+50)}${text(effectLines,0,0)}</g>`);
  for (const [i,b] of branches.entries()) {
    const sign=i%2?1:-1;
    const x=pad+Math.floor(i/2)*col;
    const y=half+sign*b.extent;
    const joint=x+col-25;
    const startX=x+col*.52;
    body+=path([{x:startX,y},{x:joint,y:half}],'class="edge"');
    body+=text(b.lines,x+14,y+sign*(b.lines.length*leading/2+8),'start','heading');
    let gap=36;
    for (const l of b.leaves) {
      const ly=y-sign*(gap+l.length*leading/2);
      const branchY=ly+sign*(l.length*leading/2+4);
      const endX=startX+(joint-startX)*Math.abs((branchY-y)/(half-y));
      body+=path([{x:x+14,y:branchY},{x:endX,y:branchY}],'class="detail"');
      body+=text(l,x+14,ly,'start');
      gap+=l.length*leading+25;
    }
  }
  return {h,body};
}

function stages(spec) {
  const n=spec.nodes.length;
  if (spec.direction==='LR'||spec.edges.length!==n-1||spec.edges.some((e,i)=>e.from!==spec.nodes[i].id||e.to!==spec.nodes[i+1].id||e.label)) return graph(spec);
  const rows=spec.nodes.map(node=>({...node,lines:wrap(node.label,700)}));
  const boxes=[];
  let y=pad;
  for (const [i,row] of rows.entries()) {
    const h=row.lines.length*leading+52;
    const x=spec.type==='waterfall'?540+i*(320/Math.max(1,n-1)):width/2;
    boxes.push({...row,x,y:y+h/2,h,w:800});
    y+=h+56;
  }
  const h=y-56+pad;
  checkFit(width,h);
  const paths=boxes.slice(1).map((b,i)=> {
    const a=boxes[i], start=a.y+a.h/2, end=b.y-b.h/2;
    return path([{x:a.x,y:start},{x:a.x,y:(start+end)/2},{x:b.x,y:(start+end)/2},{x:b.x,y:end}],'class="edge" marker-end="url(#arrow)"');
  });
  const nodes=boxes.map(b=>shift(b.x,b.y,`<g class="node" data-kind="${b.kind}">${shape(b.kind,b.w,b.h)}${text(b.lines,0,0)}</g>`));
  return {h,body:paths.join('')+nodes.join('')};
}

export function renderSvg(spec) {
  const errors=validate(spec);
  if (errors.length) throw new Error(errors.join('\n'));
  const {h,body}=({gantt,fishbone,'uml-sequence':sequence,waterfall:stages,'borg-gall':stages,addie:stages,'4d':stages,sdlc:stages}[spec.type]||graph)(spec);
  const height=Math.ceil(h);
  const [ink,pale,lane,edge]=palettes[spec.preset||'mono'];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="14cm" height="${height/100}cm" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title description">
<title id="title">${xml(spec.title)}</title><desc id="description">${xml(spec.description||spec.title)}</desc>
<style>
svg{--ink:${ink};--edge:${edge}} text{font-family:Cambria,Caladea,"Liberation Serif",serif;font-size:${fontSize}px;fill:var(--ink)}
.heading{font-weight:bold}.edge,.detail{fill:none;stroke:var(--edge);stroke-width:3}.node{fill:${pale};stroke:var(--ink);stroke-width:3}.node text{stroke:none}
.lane{fill:${lane};stroke:var(--edge);stroke-width:2}.paper{fill:#fff}.solid,.node .solid{fill:var(--ink)}
</style><defs>${markers()}</defs><rect class="paper" width="100%" height="100%"/>${body}</svg>\n`;
}

export function caption(spec, format='text') {
  const errors=validate(spec);
  if (errors.length) throw new Error(errors.join('\n'));
  if (!spec.caption) return '';
  const {number,source}=spec.caption;
  const sourceLine=source ? `Sumber: ${source}` : '';
  if (format==='html') return `<figcaption><div><strong>Gambar ${xml(number)}</strong> ${xml(spec.title)}</div>${sourceLine ? `<div class="sumber">${xml(sourceLine)}</div>` : ''}</figcaption>`;
  return [`Gambar ${number} ${spec.title}`,sourceLine].filter(Boolean).join('\n');
}

export function renderHtml(spec,{svg=renderSvg(spec),withCaption=true}={}) {
  return `<!doctype html>
<html lang="id"><meta charset="utf-8"><title>${xml(spec.title)}</title>
<style>@page{size:A4;margin:18mm}body{margin:0;font:12pt Cambria,Caladea,"Liberation Serif",serif;background:#fff}figure{width:14cm;margin:0 auto;break-inside:avoid}svg{display:block}figcaption{text-align:center;margin-top:7pt}.sumber{line-height:14pt;margin-bottom:10pt}</style>
<figure>${svg}${withCaption ? caption(spec,'html') : ''}</figure></html>\n`;
}
