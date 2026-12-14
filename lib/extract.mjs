import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, sep } from 'node:path';
import { createRequire } from 'node:module';
import { readDocxBody } from './docx-reader.mjs';

function withHeadings(text) {
  return text.replace(/^([ \t]*BAB[ \t]+(?:[IVXLCDM]+|\d+)(?:[ .:\t]+[^\r\n]*)?)[ \t]*$/gim,'# $1');
}

async function docx(bytes) {
  const paragraphs=[];
  const lists=new Map();
  const sectionRestarts=new Set();
  let previous;
  function visit(node) {
    if (node.type==='sectionBreak') {
      for (const numId of sectionRestarts) lists.delete(numId);
      if (sectionRestarts.has(previous)) previous=undefined;
      return;
    }
    if (node.type==='paragraph') {
      const scan = n => n.type==='text' ? n.value : n.type==='tab' ? '\t' : n.type==='break' ? '\n' : (n.children||[]).map(scan).join('');
      const text=scan(node).trim();
      const heading=/^(?:heading|judul|tajuk)\s*([1-6])$/i.exec(node.styleName||node.styleId||'');
      if (!text) return;
      if (node.numbering) {
        const {numId,level:depth,start,isOrdered,restartAfterBreak}=node.numbering;
        if (restartAfterBreak) sectionRestarts.add(numId);
        const level=Number(depth);
        if (!lists.has(numId)) lists.set(numId,[]);
        const counters=lists.get(numId);
        counters.length=level+1;
        counters[level]=counters[level]===undefined?start:counters[level]+1;
        if (!heading) {
          const marker=isOrdered?counters[level]+'. ':'- ';
          const indent='    '.repeat(level);
          const item=indent+marker+text.replace(/\n/g,'\n'+indent+' '.repeat(marker.length));
          if (previous===numId) paragraphs[paragraphs.length-1]+='\n'+item;
          else paragraphs.push(item);
          previous=numId;
          return;
        }
      }
      previous=undefined;
      paragraphs.push((heading ? '#'.repeat(Number(heading[1]))+' ' : '')+text);
    } else for (const child of node.children||[]) visit(child);
  }
  for (const node of await readDocxBody(bytes)) visit(node);
  return withHeadings(paragraphs.join('\n\n'));
}

async function pdf(bytes) {
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pkg=createRequire(import.meta.url).resolve('pdfjs-dist/package.json');
  const standardFontDataUrl=join(dirname(pkg),'standard_fonts')+sep;
  const document=await getDocument({data:new Uint8Array(bytes),isEvalSupported:false,disableFontFace:true,useSystemFonts:false,standardFontDataUrl}).promise;
  try {
    if (document.numPages>1000) throw new Error('PDF melebihi batas 1.000 halaman.');
    const pages=[];
    for (let n=1;n<=document.numPages;n++) {
      const page=await document.getPage(n);
      const content=await page.getTextContent();
      const text=content.items.map(i => 'str' in i ? i.str+(i.hasEOL?'\n':' ') : '').join('').trim();
      if (text) pages.push(`[Halaman ${n}]\n${withHeadings(text)}`);
      page.cleanup();
    }
    if (!pages.length) throw new Error('PDF tidak memuat lapisan teks. Jalankan OCR dahulu.');
    return pages.join('\n\n');
  } finally { await document.destroy(); }
}

export async function extractDocument(file) {
  const ext=extname(file).toLowerCase();
  if (!['.md','.markdown','.txt','.docx','.pdf'].includes(ext))
    throw new Error('Format naskah harus .docx, .pdf, .md, atau .txt.');
  const metadata=await stat(file);
  if (!metadata.isFile() || metadata.size>50*1024*1024) throw new Error('Gunakan berkas biasa hingga 50 MiB.');
  const bytes=await readFile(file);
  const text=ext==='.docx' ? await docx(bytes) : ext==='.pdf' ? await pdf(bytes) : withHeadings(bytes.toString('utf8'));
  if (!text.trim()) throw new Error('Naskah tidak memuat teks yang dapat diekstrak.');
  return text.trimEnd()+'\n';
}
