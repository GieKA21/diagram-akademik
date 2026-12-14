import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { renderHtml, renderSvg, width } from './render.mjs';

function executable() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const folder of (process.env.PATH||'').split(delimiter).filter(Boolean)) {
    for (const name of process.platform==='win32' ? ['chrome.exe','msedge.exe'] : ['chromium','chromium-browser','google-chrome','google-chrome-stable']) {
      const candidate=join(folder,name);
      if (existsSync(candidate)) return candidate;
    }
  }
  const candidates=process.platform==='darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'] :
    process.platform==='win32' ? [process.env.PROGRAMFILES,process.env['PROGRAMFILES(X86)'],process.env.LOCALAPPDATA].filter(Boolean).map(p=>join(p,'Google','Chrome','Application','chrome.exe')) : [];
  return candidates.find(existsSync);
}

function pngDensity(png, pixelsPerMeter) {
  const chunk=Buffer.alloc(21);
  chunk.writeUInt32BE(9);
  chunk.write('pHYs',4);
  chunk.writeUInt32BE(pixelsPerMeter,8);
  chunk.writeUInt32BE(pixelsPerMeter,12);
  chunk[16]=1;
  let crc=0xffffffff;
  for (const b of chunk.subarray(4,17)) {
    crc^=b;
    for (let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  chunk.writeUInt32BE((crc^0xffffffff)>>>0,17);
  const parts=[png.subarray(0,8)];
  for (let offset=8;offset<png.length;) {
    const end=offset+png.readUInt32BE(offset)+12;
    const type=png.toString('ascii',offset+4,offset+8);
    if (type!=='pHYs') parts.push(png.subarray(offset,end));
    if (type==='IHDR') parts.push(chunk);
    offset=end;
  }
  return Buffer.concat(parts);
}

export async function browserExport(spec,format,{ppi=363,withCaption=true}={}) {
  if (!['png','pdf'].includes(format)) throw new Error('Format browser harus png atau pdf.');
  if (!Number.isInteger(ppi) || ppi<300 || ppi>600) throw new Error('PPI harus berupa bilangan bulat antara 300 dan 600.');
  const svg=renderSvg(spec);
  let chromium;
  try { ({chromium}=await import('playwright-core')); }
  catch { throw new Error('Ekspor PNG/PDF membutuhkan dependensi opsional playwright-core. Pasang ulang dengan --include=optional.'); }
  const executablePath=executable();
  if (!executablePath && !existsSync(chromium.executablePath()))
    throw new Error('Chromium tidak ditemukan. Pasang Chrome/Chromium atau isi CHROME_PATH dengan path binarinya.');
  const browser=await chromium.launch({executablePath,headless:true});
  try {
    const px=Math.ceil(14/2.54*ppi);
    const units=Number(/viewBox="0 0 1400 (\d+)"/.exec(svg)[1]);
    const height=Math.ceil(units/width*px);
    const page=await browser.newPage({viewport:{width:px,height}});
    await page.route('**/*',route=>route.abort());
    const html=renderHtml(spec,{svg,withCaption:format==='pdf' && withCaption});
    await page.setContent(html);
    if (format==='png') await page.addStyleTag({content:`figure,svg{width:${px}px;height:${height}px}`});
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    const overflow=await page.locator('svg').evaluate(svg=>{
      const {width,height}=svg.viewBox.baseVal;
      const toSvg=svg.getCTM().inverse();
      return [...svg.querySelectorAll('text')].filter(text=>{
        const {x,y,width:w,height:h}=text.getBBox(), matrix=toSvg.multiply(text.getCTM());
        return [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].some(([cx,cy])=>{
          const point=new DOMPoint(cx,cy).matrixTransform(matrix);
          return point.x<-.5 || point.y<-.5 || point.x>width+.5 || point.y>height+.5;
        });
      }).map(t=>t.textContent);
    });
    if (overflow.length) throw new Error('Teks melampaui kanvas: '+overflow.join(', '));
    if (format==='pdf') return await page.pdf({printBackground:true,preferCSSPageSize:true});
    return pngDensity(await page.screenshot(),Math.round(px/.14));
  } finally { await browser.close(); }
}
