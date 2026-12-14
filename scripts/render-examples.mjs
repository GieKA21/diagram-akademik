import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { renderSvg } from '../lib/render.mjs';
import { browserExport } from '../lib/browser.mjs';

const examples=new URL('../examples/',import.meta.url);
const target=new URL('rendered/',examples);
await mkdir(target,{recursive:true});
const files=(await readdir(examples)).filter(name=>name.endsWith('.json'));
for (let i=0;i<files.length;i+=3) {
  await Promise.all(files.slice(i,i+3).map(async name=>{
    const base=name.slice(0,-5);
    const spec=JSON.parse(await readFile(new URL(name,examples),'utf8'));
    const svg=renderSvg(spec);
    const png=await browserExport(spec,'png');
    await Promise.all([writeFile(new URL(base+'.svg',target),svg),writeFile(new URL(base+'.png',target),png)]);
    console.log(base+': SVG dan PNG');
  }));
}
