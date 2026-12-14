import { readFile, readdir, mkdir, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { families, flowKinds, validate } from '../lib/spec.mjs';
import { caption, renderHtml, renderSvg } from '../lib/render.mjs';
import { browserExport } from '../lib/browser.mjs';
import { extractDocument } from '../lib/extract.mjs';
import { checkGeometry, midpoint, rectangle } from '../lib/geometry.mjs';

const root=new URL('../',import.meta.url);
const dir=new URL('examples/',root);
const names=(await readdir(dir)).filter(name=>name.endsWith('.json'));
const sample=async name=>JSON.parse(await readFile(new URL(name+'.json',dir),'utf8'));

test('contoh valid merender semua tipe, dengan SVG mandiri dan ukuran cetak',async()=>{
  const rendered=new Set();
  for (const name of names) {
    const spec=await sample(name.slice(0,-5));
    assert.deepEqual(validate(spec),[],name);
    const svg=renderSvg(spec);
    assert.match(svg,/^<svg[^>]+width="14cm"/,name);
    assert.match(svg,/font-size:40.57px/,name);
    assert.ok(Number(/viewBox="0 0 1400 (\d+)"/.exec(svg)[1])<=2000,name);
    assert.doesNotMatch(svg,/href=|<script/,name);
    rendered.add(spec.type);
  }
  assert.deepEqual(rendered,new Set(Object.keys(families)));
});

test('setiap simbol flowchart punya bentuk, dan label selalu ter-escape',()=>{
  const geometries=new Set();
  for (const kind of flowKinds) {
    const spec={type:'flowchart',title:'<script> & judul',nodes:[{id:'s',kind,label:'<uji>'}],edges:[]};
    const svg=renderSvg(spec);
    const body=svg.split(`data-kind="${kind}">`)[1].split('<text ')[0];
    assert.ok(body,kind);
    geometries.add(body);
    assert.match(svg,/&lt;script&gt; &amp; judul/);
    assert.match(svg,/&lt;uji&gt;/);
  }
  assert.equal(geometries.size,flowKinds.length);
});

test('menolak struktur, relasi, label dan dimensi yang tidak valid',async()=>{
  const spec=await sample('flowchart');
  assert.match(validate({...spec,unexpected:true}).join(),/additional/);
  assert.match(validate({...spec,nodes:[...spec.nodes,spec.nodes[0]]}).join(),/ganda/);
  assert.match(validate({...spec,nodes:[{id:'a',kind:'aktor',label:'Orang'}]}).join(),/simbol/);
  assert.match(validate({...spec,edges:[{from:'s',to:'x'}]}).join(),/tidak ditemukan/);
  assert.throws(()=>renderSvg({...spec,nodes:[{id:'x',kind:'process',label:'A'.repeat(150)}],edges:[]}),/tanpa spasi/);
  assert.throws(()=>renderSvg({...spec,nodes:Array.from({length:40},(_,i)=>({id:'a'+i,kind:'process',label:'Proses'})),edges:[]}),/melebihi/);
  const gantt=await sample('gantt');
  assert.match(validate({...gantt,tasks:[{label:'Uji',start:2,end:1}]}).join(),/rentang/);
  const dfd=await sample('dfd-level-1');
  assert.match(validate({...dfd,level:0}).join(),/konteks/);
  const erd=await sample('erd-crow-foot');
  assert.match(validate({...erd,edges:[{from:'a',to:'b'}]}).join(),/kardinalitas/);
  const moderation=await sample('kerangka-konseptual');
  assert.match(validate({...moderation,edges:[{from:'z',to:'y',kind:'moderation'}]}).join(),/jalur/);
});

test('keterangan HTML terpisah dari gambar SVG',async()=>{
  const spec=await sample('alur-penelitian');
  assert.match(caption(spec),/^Gambar 3\.1 [^\n]+\nSumber: /);
  assert.match(renderHtml(spec),/<\/svg>\s*<figcaption><div><strong>Gambar 3\.1<\/strong> /);
  assert.doesNotMatch(renderHtml(spec,{withCaption:false}),/<figcaption>/);
});

test('swimlane tetap menjadi kolom berbeda ketika langkah kedua peran tidak sejajar',async()=>{
  const svg=renderSvg(await sample('swimlane'));
  assert.match(svg,/data-lane="petugas" x="42"[^>]*[\s\S]*data-lane="validator" x="700"/);
  assert.match(svg,/translate\(371 [^)]+\)"><g class="node" data-kind="manual-input"/);
  assert.match(svg,/translate\(1029 [^)]+\)"><g class="node" data-kind="manual-operation"/);
});

test('pemeriksaan menolak panah melintasi simpul dan benturan label',()=>{
  const nodes=[rectangle(30,30,24,24,'simpul')];
  assert.throws(()=>checkGeometry(nodes,[{from:'A',to:'B',points:[{x:0,y:30},{x:60,y:30}]}],[]),/melintasi simpul/);
  assert.throws(()=>checkGeometry(nodes,[{from:'simpul',to:'B',points:[{x:18,y:30},{x:60,y:30}]}],[]),/melintasi simpul/);
  assert.throws(()=>checkGeometry(nodes,[],[rectangle(44,30,24,24,'H2')]),/bertumpuk dengan simpul/);
  assert.throws(()=>checkGeometry([],[],[rectangle(44,30,24,24,'H2'),rectangle(44,45,24,24,'H3')]),/bertumpuk dengan label H2/);
  assert.doesNotThrow(()=>checkGeometry(nodes,[{from:'A',to:'simpul',points:[{x:0,y:30},{x:18,y:30}]}],[]));
});

test('kerangka konseptual default LR, dengan moderator di atas dan tepat pada tengah jalur',async()=>{
  const svg=renderSvg(await sample('kerangka-konseptual'));
  const route=(from,to)=>new RegExp(`data-edge="${from}:${to}"[^>]* d="M([^"]+)"`).exec(svg)[1]
    .split(' L').map(point=>{const [x,y]=point.split(' ').map(Number);return {x,y};});
  const xm=route('x','m'), my=route('m','y'), zy=route('z','y');
  assert.ok(xm[0].x<xm.at(-1).x && xm.at(-1).x<my[0].x && my[0].x<my.at(-1).x);
  assert.ok(xm.every(p=>p.y===my[0].y) && my.every(p=>p.y===my[0].y));
  const {x,y}=midpoint(my);
  assert.ok(zy[0].y<y);
  assert.ok(Math.abs(zy.at(-1).x-x)<.011 && Math.abs(zy.at(-1).y-y)<.011);
  assert.match(svg,/>Y: Penggunaan<\/tspan>/);
});

test('label cabang keputusan tetap pada jalurnya walaupun berbagi segmen awal',async()=>{
  const svg=renderSvg(await sample('uml-activity'));
  const x=label=>Number(new RegExp('<tspan x="([^"]+)"[^>]*>\\['+label+'\\]').exec(svg)[1]);
  const decision=Number(/translate\(([^ ]+) [^)]+\)"><g class="node" data-kind="decision"/.exec(svg)[1]);
  assert.ok(x('ya')<decision && x('tidak')>decision);
});

test('DFD konteks memisahkan tiga aliran berlabel pada kedua arah cetak',async()=>{
  const spec=await sample('dfd-level-0');
  spec.edges.push({...spec.edges[0],label:'Berkas'});
  for (const direction of ['LR','TB']) {
    const svg=renderSvg({...spec,direction});
    for (const label of ['Formulir','Status','Berkas']) assert.ok(svg.includes('>'+label+'</tspan>'));
    const routes=[...svg.matchAll(/data-edge="[^"]+"[^>]* d="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(routes).size,3);
  }
});

test('ID simpul yang juga merupakan properti Object dapat dirender',()=>{
  const spec={type:'flowchart',title:'ID simpul',
    nodes:[{id:'constructor',kind:'process',label:'A'},{id:'toString',kind:'process',label:'B'}],
    edges:[{from:'constructor',to:'toString'}]};
  assert.deepEqual(validate(spec),[]);
  assert.match(renderSvg(spec),/data-edge="constructor:toString"/);
});

test('Gantt 12 bulan mempertahankan semua nama periode dan ukuran huruf',async()=>{
  const spec=await sample('gantt');
  const periods='Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'.split(' ');
  const svg=renderSvg({...spec,periods,tasks:[{label:'Penelitian',start:1,end:12}]});
  for (const month of periods) assert.ok(svg.includes('>'+month+'</tspan>'));
  assert.match(svg,/font-size:40.57px/);
});

test('tajuk Gantt terputar dekat tepi tidak menghalangi ekspor PNG dan PDF',async t=>{
  const spec={...await sample('gantt'),periods:'Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Desember'.split(' '),
    tasks:[{label:'Penelitian',start:1,end:12}]};
  let png;
  try { png=await browserExport(spec,'png'); }
  catch (error) {
    if (/^(Ekspor PNG\/PDF membutuhkan dependensi opsional|Chromium tidak ditemukan)/.test(error.message))
      return t.skip(error.message);
    throw error;
  }
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.equal((await browserExport(spec,'pdf')).toString('ascii',0,5),'%PDF-');
});

test('panah LR menyentuh garis simbol extract dan collate',()=>{
  const kinds=['process','extract','collate','process'];
  const spec={type:'flowchart',direction:'LR',title:'Outline simbol',
    nodes:kinds.map((kind,i)=>({id:'n'+i,kind,label:'A'})),
    edges:kinds.slice(1).map((_,i)=>({from:'n'+i,to:'n'+(i+1)}))};
  const svg=renderSvg(spec);
  const extract=Number(/translate\(([^ ]+) [^)]+\)"><g class="node" data-kind="extract"/.exec(svg)[1]);
  const collate=Number(/translate\(([^ ]+) [^)]+\)"><g class="node" data-kind="collate"/.exec(svg)[1]);
  const route=/data-edge="n1:n2"[^>]* d="M([^ ]+) [^"]*L([^ ]+) [^"]+"/.exec(svg);
  assert.equal(Number(route[1]),extract+32.5);
  assert.equal(Number(route[2]),collate);
});

test('asosiasi use case dapat ditulis dari kedua ujung tanpa mengubah tata letak',async()=>{
  const spec=await sample('uml-use-case');
  spec.nodes.push({id:'b',kind:'aktor',label:'Petugas penelitian'});
  const render=(from,to)=>renderSvg({...spec,edges:[...spec.edges,{from,to}]});
  assert.equal(render('v','b'),render('b','v'));
});

function fixturePdf(content) {
  const body=`BT /F1 16 Tf 40 300 Td (${content}) Tj ET`;
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(body)} >>\nstream\n${body}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf='%PDF-1.4\n';
  const offsets=[];
  for (const [index,object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf+=`${index+1} 0 obj\n${object}\nendobj\n`;
  }
  return pdf+`xref\n0 6\n0000000000 65535 f \n${offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${Buffer.byteLength(pdf)}\n%%EOF\n`;
}

test('ekstraksi DOCX mempertahankan daftar otomatis bertingkat',async()=>{
  const sandbox=new URL('dist/test-'+randomUUID()+'/',root);
  await mkdir(sandbox,{recursive:true});
  try {
    const p='http://schemas.openxmlformats.org';
    const word=p+'/wordprocessingml/2006/main';
    const para=(label,level,numId=1)=>`<w:p><w:pPr><w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${numId}"/></w:numPr></w:pPr><w:r><w:t>${label}</w:t></w:r></w:p>`;
    const parts={
      '[Content_Types].xml':strToU8(`<Types xmlns="${p}/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
      '_rels/.rels':strToU8(`<Relationships xmlns="${p}/package/2006/relationships"><Relationship Id="rId1" Type="${p}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
      'word/_rels/document.xml.rels':strToU8(`<Relationships xmlns="${p}/package/2006/relationships"><Relationship Id="rId1" Type="${p}/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`),
      'word/numbering.xml':strToU8(`<w:numbering xmlns:w="${word}"><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl><w:lvl w:ilvl="1"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`),
      'word/document.xml':strToU8(`<w:document xmlns:w="${word}"><w:body>${para('Siapkan',0)}${para('Cek berkas',1)}${para('Terbitkan',0)}</w:body></w:document>`),
    };
    const path=new URL('prosedur.docx',sandbox);
    await writeFile(path,zipSync(parts));
    assert.equal(await extractDocument(fileURLToPath(path)),'1. Siapkan\n    - Cek berkas\n2. Terbitkan\n');
    parts['word/numbering.xml']=strToU8(`<w:numbering xmlns:w="${word}">
      <w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="3"/><w:numFmt w:val="decimal"/></w:lvl><w:lvl w:ilvl="1"><w:start w:val="2"/><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>
      <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
      <w:num w:numId="2"><w:abstractNumId w:val="0"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>
      <w:num w:numId="3"><w:abstractNumId w:val="0"/></w:num>
    </w:numbering>`);
    parts['word/document.xml']=strToU8(`<w:document xmlns:w="${word}"><w:body>
      ${para('Siapkan',0)}${para('Buka arsip',1)}${para('Cek berkas',1)}
      <w:p><w:r><w:t>Catatan proses.</w:t></w:r></w:p>
      ${para('Terbitkan',0)}${para('Periksa hasil',1)}${para('Ulangi',0,2)}${para('Mulai lagi',0,3)}${para('Lanjutkan',0)}
    </w:body></w:document>`);
    await writeFile(path,zipSync(parts));
    assert.equal(await extractDocument(fileURLToPath(path)),
      '3. Siapkan\n    2. Buka arsip\n    3. Cek berkas\n\nCatatan proses.\n\n4. Terbitkan\n    2. Periksa hasil\n\n1. Ulangi\n\n3. Mulai lagi\n\n5. Lanjutkan\n');
  } finally { await rm(sandbox,{recursive:true,force:true}); }
});

async function extractWordLists(document,numbering,styles='') {
  const sandbox=new URL('dist/test-'+randomUUID()+'/',root);
  await mkdir(sandbox,{recursive:true});
  try {
    const ns='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const path=new URL('daftar.docx',sandbox);
    await writeFile(path,zipSync({
      'word/document.xml':strToU8(`<w:document ${ns}><w:body>${document}</w:body></w:document>`),
      'word/numbering.xml':strToU8(`<w:numbering ${ns}>${numbering}</w:numbering>`),
      'word/styles.xml':strToU8(`<w:styles ${ns}>${styles}</w:styles>`),
    }));
    return await extractDocument(fileURLToPath(path));
  } finally { await rm(sandbox,{recursive:true,force:true}); }
}

test('gaya paragraf memakai numId miliknya saat beberapa daftar berbagi definisi',async()=>{
  const paragraph=label=>`<w:p><w:pPr><w:pStyle w:val="Prosedur"/></w:pPr><w:r><w:t>${label}</w:t></w:r></w:p>`;
  const numbering=`<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="3"/><w:numFmt w:val="decimal"/><w:pStyle w:val="Prosedur"/></w:lvl></w:abstractNum>
    <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
    <w:num w:numId="2"><w:abstractNumId w:val="0"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="7"/></w:lvlOverride></w:num>`;
  const styles='<w:style w:type="paragraph" w:styleId="Prosedur"><w:pPr><w:numPr><w:numId w:val="2"/></w:numPr></w:pPr></w:style>';
  assert.equal(await extractWordLists(paragraph('Persiapan')+paragraph('Pelaksanaan'),numbering,styles),
    '7. Persiapan\n8. Pelaksanaan\n');
});

test('numId nol tanpa ilvl meniadakan penomoran dari gaya paragraf',async()=>{
  const paragraph=(label,numbering='')=>`<w:p><w:pPr><w:pStyle w:val="Prosedur"/>${numbering}</w:pPr><w:r><w:t>${label}</w:t></w:r></w:p>`;
  const numbering=`<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/><w:pStyle w:val="Prosedur"/></w:lvl></w:abstractNum>
    <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>`;
  const styles='<w:style w:type="paragraph" w:styleId="Prosedur"><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr></w:style>';
  const document=paragraph('Siapkan')+paragraph('Catatan','<w:numPr><w:numId w:val="0"/></w:numPr>')+paragraph('Terbitkan');
  assert.equal(await extractWordLists(document,numbering,styles),'1. Siapkan\n\nCatatan\n\n2. Terbitkan\n');
});

test('tajuk Word bernomor mereset urutan sublevel tanpa kehilangan format tajuk',async()=>{
  const paragraph=(label,level,style='')=>`<w:p><w:pPr>${style}<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>${label}</w:t></w:r></w:p>`;
  const heading=label=>paragraph(label,0,'<w:pStyle w:val="Heading1"/>');
  const numbering=`<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl>
    <w:lvl w:ilvl="1"><w:numFmt w:val="decimal"/><w:start w:val="4"/></w:lvl></w:abstractNum>
    <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>`;
  const styles='<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="Heading 1"/></w:style>';
  const document=heading('Persiapan')+paragraph('Cek bahan',1)+paragraph('Catat bahan',1)+
    heading('Pelaksanaan')+paragraph('Uji bahan',1);
  assert.equal(await extractWordLists(document,numbering,styles),
    '# Persiapan\n\n    4. Cek bahan\n    5. Catat bahan\n\n# Pelaksanaan\n\n    4. Uji bahan\n');
});

test('hanya daftar Word yang ditandai memulai ulang setelah section break',async()=>{
  const paragraph=(label,numId,props='')=>`<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${numId}"/></w:numPr>${props}</w:pPr><w:r><w:t>${label}</w:t></w:r></w:p>`;
  const numbering=`<w:abstractNum w:abstractNumId="0" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
    xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" mc:Ignorable="w15" w15:restartNumberingAfterBreak="1">
    <w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>
    <w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>
    <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
    <w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>`;
  const document=paragraph('Siapkan',1)+paragraph('Kumpulkan',2)+
    paragraph('Periksa',1,'<w:sectPr><w:type w:val="nextPage"/></w:sectPr>')+
    paragraph('Terbitkan',1)+paragraph('Analisis',2)+'<w:sectPr/>';
  assert.equal(await extractWordLists(document,numbering),
    '1. Siapkan\n\n1. Kumpulkan\n\n2. Periksa\n\n1. Terbitkan\n\n2. Analisis\n');
});

test('mengekstrak DOCX, PDF, Markdown dan TXT secara lokal serta mempertahankan tajuk',async()=>{
  const sandbox=new URL('dist/test-'+randomUUID()+'/',root);
  await mkdir(sandbox,{recursive:true});
  try {
    const p='http://schemas.openxmlformats.org';
    const word=p+'/wordprocessingml/2006/main';
    const docx=zipSync({
      '[Content_Types].xml':strToU8(`<Types xmlns="${p}/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
      '_rels/.rels':strToU8(`<Relationships xmlns="${p}/package/2006/relationships"><Relationship Id="rId1" Type="${p}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
      'word/document.xml':strToU8(`<w:document xmlns:w="${word}"><w:body><w:p><w:r><w:t>BAB III Metode</w:t></w:r></w:p><w:p><w:r><w:t>Analisis data.</w:t></w:r></w:p></w:body></w:document>`),
    });
    for (const [file,bytes,expected] of [
      ['naskah.docx',docx,/# BAB III Metode[\s\S]*Analisis data/],
      ['naskah.pdf',fixturePdf('BAB II Teori'),/\[Halaman 1\][\s\S]*# BAB II Teori/],
      ['naskah.md','## Metode\nAnalisis data.',/## Metode\nAnalisis data/],
      ['naskah.txt','BAB III\nAnalisis data.',/# BAB III\nAnalisis data/],
    ]) {
      const path=new URL(file,sandbox);
      await writeFile(path,bytes);
      assert.match(await extractDocument(fileURLToPath(path)),expected);
    }
    const binary=fileURLToPath(new URL('bin/diagram-akademik.mjs',root));
    const json=fileURLToPath(new URL('alur-penelitian.json',dir));
    const cli=(...args)=>spawnSync(process.execPath,[binary,...args],{encoding:'utf8'});
    assert.match(cli('check',json).stdout,/^OK:/);
    const out=fileURLToPath(new URL('diagram.svg',sandbox));
    assert.equal(cli('render',json,'-o',out).status,0);
    assert.match(await readFile(out,'utf8'),/^<svg/);
    assert.equal(cli('render',json,'-o',resolve(json)).status,1);
  } finally { await rm(sandbox,{recursive:true,force:true}); }
});
