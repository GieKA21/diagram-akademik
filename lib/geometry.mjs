export const rectangle = (x,y,w,h,id) => ({left:x-w/2,right:x+w/2,top:y-h/2,bottom:y+h/2,id});
export const expand = (r,d) => ({...r,left:r.left-d,right:r.right+d,top:r.top-d,bottom:r.bottom+d});
const near = (a,b) => Math.abs(a-b)<.001;
const eq = (a,b) => near(a.x,b.x) && near(a.y,b.y);
const inside = (p,r) => p.x>r.left+.001 && p.x<r.right-.001 && p.y>r.top+.001 && p.y<r.bottom-.001;
export const overlaps = (a,b) => a.left<b.right-.001 && b.left<a.right-.001 && a.top<b.bottom-.001 && b.top<a.bottom-.001;
const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const segments = points => points.slice(1).map((point,i)=>[points[i],point]);

export function cuts(a,b,r) {
  if (near(a.x,b.x)) return a.x>r.left+.001 && a.x<r.right-.001 &&
    Math.min(a.y,b.y)<r.bottom-.001 && Math.max(a.y,b.y)>r.top+.001;
  if (near(a.y,b.y)) return a.y>r.top+.001 && a.y<r.bottom-.001 &&
    Math.min(a.x,b.x)<r.right-.001 && Math.max(a.x,b.x)>r.left+.001;
  throw new Error('Segmen relasi tidak ortogonal.');
}

export function midpoint(points) {
  const pairs=segments(points);
  let remaining=pairs.reduce((n,[a,b])=>n+distance(a,b),0)/2;
  for (const [a,b] of pairs) {
    const length=distance(a,b);
    if (length && remaining<=length) {
      const t=remaining/length;
      return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,axis:near(a.y,b.y)?'x':'y'};
    }
    remaining-=length;
  }
  throw new Error('Relasi tidak mempunyai titik tengah.');
}

function simplify(points) {
  const out=[];
  for (const p of points) {
    if (out.length && eq(p,out.at(-1))) continue;
    if (out.length>1) {
      const [a,b]=out.slice(-2);
      if (near(distance(a,p),distance(a,b)+distance(b,p)) &&
          ((near(a.x,b.x) && near(b.x,p.x)) || (near(a.y,b.y) && near(b.y,p.y)))) out.pop();
    }
    out.push(p);
  }
  return out;
}

const between = (n,a,b) => n>Math.min(a,b)+.001 && n<Math.max(a,b)-.001;
function conflict([a,b],[c,d],shared) {
  const horizontal=near(a.y,b.y), otherHorizontal=near(c.y,d.y);
  if (horizontal!==otherHorizontal) {
    if (!horizontal) return conflict([c,d],[a,b],shared);
    return between(c.x,a.x,b.x) && between(a.y,c.y,d.y) ? 200 : 0;
  }
  const axis=horizontal?'x':'y', opposite=horizontal?'y':'x';
  const overlap=Math.min(Math.max(a[axis],b[axis]),Math.max(c[axis],d[axis]))-
    Math.max(Math.min(a[axis],b[axis]),Math.min(c[axis],d[axis]));
  if (overlap>1 && !shared && near(a[opposite],c[opposite])) return 300+overlap;
  if (!shared && Math.abs(a[opposite]-c[opposite])<22 &&
      Math.sign(b[axis]-a[axis])!==Math.sign(d[axis]-c[axis]) && overlap>4) return 90+overlap;
  return 0;
}

// Route between obstacles on the rectilinear grid defined by their gutters.
export function orthogonal(starts,ends,obstacles,prior,limit,relation) {
  const used=prior.flatMap(r=>segments(r.points).map(segment=>({
    segment,shared:relation.from===r.from||relation.to===r.to,
  })));
  const clear=(a,b)=>obstacles.every(r=>!cuts(a,b,r));
  const xs=[...new Set([limit.left,limit.right,...obstacles.flatMap(r=>[r.left,r.right])])];
  const ys=[...new Set([limit.top,limit.bottom,...obstacles.flatMap(r=>[r.top,r.bottom])])];
  let best;
  const consider=(start,end,raw)=>{
    const core=simplify(raw);
    const spine=segments(core);
    if (spine.some(([a,b])=>!clear(a,b) || !inside(a,expand(limit,1)) || !inside(b,expand(limit,1)))) return;
    const points=simplify([start.port,...core,end.port]);
    if (points.length<2 || (start.node && start.node===end.node && eq(points[0],points.at(-1)))) return;
    const pairs=segments(points);
    const score=pairs.reduce((n,p)=>n+distance(...p),0)+Math.max(0,pairs.length-1)*27+
      start.penalty+end.penalty+spine.reduce((n,p)=>n+used.reduce((m,q)=>m+conflict(p,q.segment,q.shared),0),0);
    if (!best || score<best.score) best={points,score};
  };
  for (const start of starts) for (const end of ends) {
    const a=start.outer,b=end.outer;
    if (eq(a,b)) continue;
    if (near(a.x,b.x)||near(a.y,b.y)) consider(start,end,[a,b]);
    for (const x of [a.x,b.x,(a.x+b.x)/2,...xs]) consider(start,end,[a,{x,y:a.y},{x,y:b.y},b]);
    for (const y of [a.y,b.y,(a.y+b.y)/2,...ys]) consider(start,end,[a,{x:a.x,y},{x:b.x,y},b]);
  }
  if (best) return best.points;
  for (const start of starts) for (const end of ends) {
    const a=start.outer,b=end.outer;
    const xx=[...new Set([...xs,a.x,b.x])].sort((a,b)=>a-b);
    const yy=[...new Set([...ys,a.y,b.y])].sort((a,b)=>a-b);
    const ix=xx.indexOf(a.x),iy=yy.indexOf(a.y);
    const queue=[[ix,iy,[a]]], visited=new Set([`${ix}:${iy}`]);
    for (let i=0;i<queue.length;i++) {
      const [x,y,route]=queue[i];
      if (eq(route.at(-1),b)) { consider(start,end,route); break; }
      for (const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]) {
        if (nx<0||ny<0||nx>=xx.length||ny>=yy.length) continue;
        const key=`${nx}:${ny}`, p={x:xx[nx],y:yy[ny]};
        if (visited.has(key)||!inside(p,expand(limit,1))||!clear(route.at(-1),p)) continue;
        visited.add(key);
        queue.push([nx,ny,[...route,p]]);
      }
    }
  }
  if (!best) throw new Error('Tidak ada rute ortogonal bebas simpul; ringkas atau pecah diagram.');
  return best.points;
}

export function placeLabel({w,h,title,anchor}, points, nodes, routes, placed, bounds) {
  const candidates=[];
  for (const [a,b] of segments(points)) {
    const horizontal=near(a.y,b.y);
    for (const t of [.5,.35,.65,.2,.8,.08,.92,0,1]) for (const gap of [11,23,38,58,85,120,155]) {
      const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
      if (horizontal) candidates.push([x,y-h/2-gap],[x,y+h/2+gap]);
      else candidates.push([x+w/2+gap,y],[x-w/2-gap,y]);
    }
  }
  const center=anchor||midpoint(points);
  const lines=routes.flatMap(r=>segments(r.points));
  for (const [x,y] of candidates.sort(([a,b],[c,d])=>{
    const score=(x,y)=>Math.hypot(x-center.x,y-center.y);
    return score(a,b)-score(c,d);
  })) {
    const r=rectangle(x,y,w,h,title);
    if (r.left<bounds.left || r.top<bounds.top || r.right>bounds.right || r.bottom>bounds.bottom) continue;
    if ([...nodes,...placed].some(n=>overlaps(r,expand(n,6)))) continue;
    if (lines.some(([a,b])=>cuts(a,b,expand(r,5)))) continue;
    return {...r,x,y};
  }
  throw new Error(`Label ${title} tidak memiliki ruang bebas; ringkas atau pecah diagram.`);
}

export function checkGeometry(nodes,routes,labels) {
  for (const {from,to,points} of routes) {
    const parts=segments(points);
    for (const [i,[a,b]] of parts.entries()) for (const n of nodes) {
      if ((i===0 && n.id===from && inside(a,n) && !inside(b,n)) ||
          (i===parts.length-1 && n.id===to && inside(b,n) && !inside(a,n))) continue;
      if (cuts(a,b,n)) throw new Error(`Relasi ${from} → ${to} melintasi simpul ${n.id}.`);
    }
  }
  for (const [i,label] of labels.entries()) {
    const node=nodes.find(n=>overlaps(n,label));
    if (node) throw new Error(`Label ${label.id} bertumpuk dengan simpul ${node.id}.`);
    const other=labels.slice(0,i).find(p=>overlaps(p,label));
    if (other) throw new Error(`Label ${label.id} bertumpuk dengan label ${other.id}.`);
  }
}
