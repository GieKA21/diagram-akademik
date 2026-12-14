#!/usr/bin/env node
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { extractDocument } from '../lib/extract.mjs';
import { caption, renderHtml, renderSvg } from '../lib/render.mjs';
import { browserExport } from '../lib/browser.mjs';

const help=`diagram-akademik — diagram berbasis naskah

  diagram-akademik extract NASKAH.docx
  diagram-akademik check SPESIFIKASI.json
  diagram-akademik render SPESIFIKASI.json -o GAMBAR.svg
  diagram-akademik render SPESIFIKASI.json -o GAMBAR.png [--ppi 363]
  diagram-akademik render SPESIFIKASI.json -o GAMBAR.html|GAMBAR.pdf [--tanpa-keterangan]
  diagram-akademik caption SPESIFIKASI.json [--format text|html]

Naskah: .docx, .pdf (lapisan teks), .md, .txt.
Spesifikasi: lihat schema/diagram.schema.json dan examples/.`;

async function main() {
  const [command,...args]=process.argv.slice(2);
  if (!command || ['help','--help','-h'].includes(command)) return console.log(help);
  if (!['extract','check','render','caption'].includes(command)) throw new Error(`Perintah tidak dikenal: ${command}. Coba --help.`);
  const parsed=parseArgs({args,allowPositionals:true,options:command==='render' ?
    {output:{type:'string',short:'o'},ppi:{type:'string'},'tanpa-keterangan':{type:'boolean'}} :
    command==='caption' ? {format:{type:'string'}} : {}});
  if (parsed.positionals.length!==1) throw new Error('Berikan tepat satu path masukan. Coba --help.');
  const [input]=parsed.positionals;
  if (command==='extract') return process.stdout.write(await extractDocument(input));
  const spec=JSON.parse(await readFile(input,'utf8'));
  if (command==='check') {
    renderSvg(spec);
    return console.log('OK: skema, relasi, ukuran cetak, dan benturan simpul/jalur/label.');
  }
  if (command==='caption') {
    const format=parsed.values.format||'text';
    if (!['text','html'].includes(format)) throw new Error('Format caption harus text atau html.');
    const value=caption(spec,format);
    if (value) console.log(value);
    return;
  }
  const output=parsed.values.output;
  if (!output) throw new Error('Tentukan berkas keluaran dengan -o.');
  if (resolve(input)===resolve(output) || await realpath(input)===await realpath(output).catch(()=>null))
    throw new Error('Path keluaran tidak boleh menimpa masukan.');
  const format=extname(output).toLowerCase().slice(1);
  const withCaption=!parsed.values['tanpa-keterangan'];
  if (!['svg','html','png','pdf'].includes(format)) throw new Error('Ekstensi keluaran harus .svg, .html, .png, atau .pdf.');
  if (parsed.values.ppi!==undefined && format!=='png') throw new Error('--ppi hanya untuk PNG.');
  const bytes=format==='svg' ? renderSvg(spec) : format==='html' ? renderHtml(spec,{withCaption}) :
    await browserExport(spec,format,{ppi:Number(parsed.values.ppi??363),withCaption});
  await writeFile(output,bytes);
  console.log(output);
}

main().catch(e=>{
  console.error('Galat: '+e.message);
  process.exitCode=1;
});
