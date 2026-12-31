// Fetch pinned build assets only at build time. Never send user audio to a CDN.
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const dir = new URL('../site/tools/player/encoder/',import.meta.url);
await mkdir(dir,{recursive:true});
for (const [ext,hash] of Object.entries({
  js:'67a48f11645f85439f3fde4f2119042c16b374b910206b7a7a24f342e28dcae3',
  wasm:'9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7'
})) {
  const name = 'ffmpeg-core.'+ext;
  const file = new URL(name,dir);
  const valid = b=>createHash('sha256').update(b).digest('hex')===hash;
  if (valid(await readFile(file).catch(()=>Buffer.alloc(0)))) continue;
  const data = process.argv[2] ? await readFile(process.argv[2]+'/'+name) :
    Buffer.from(await (await fetch('https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/'+name)).arrayBuffer());
  if (!valid(data)) throw Error('Unexpected encoder asset '+name);
  await writeFile(file,data);
}
