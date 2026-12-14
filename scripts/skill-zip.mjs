import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { zipSync } from 'fflate';

const root=new URL('../',import.meta.url);
const files=['SKILL.md','README.md','NOTICE','LICENSE','schema/diagram.schema.json'];
for (const dir of ['references','examples']) {
  for (const file of await readdir(new URL(dir+'/',root)))
    if (/\.(md|json)$/.test(file)) files.push(dir+'/'+file);
}
const entries=Object.fromEntries(await Promise.all(files.map(async file=>[
  'diagram-akademik/'+file,new Uint8Array(await readFile(new URL(file,root))),
])));
const dir=new URL('dist/',root);
await mkdir(dir,{recursive:true});
await writeFile(new URL('diagram-akademik-skill.zip',dir),zipSync(entries,{level:9}));
console.log(`dist/diagram-akademik-skill.zip (${files.length} berkas)`);
