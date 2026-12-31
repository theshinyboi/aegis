import { embedFonts, fontLicense } from './fonts.mjs'
import { embed19 } from './embed19.mjs'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFileSync as read, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs'
import { brotliCompressSync, constants as zlibConstants, gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const absWorkingDir = fileURLToPath(new URL('../', import.meta.url))
process.chdir(absWorkingDir)
const test = process.argv.includes('--test')
const wordmark = read('src/aegis.svg', 'utf8').trim()
const favicon = '<link rel="icon" href="data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#0c1624"/><path fill="#ffc051" d="m12 2 4.5 5.2L12 12 7.5 7.2ZM1 6l5 1 6 8 6-8 5-1-2 4-2 .4-7 10-7-10-2-.4Z"/></svg>').toString('base64') + '">'
const template = path => read(path, 'utf8').replace('<!--WORDMARK-->', () => wordmark).replace('</head>', () => favicon + '</head>')
const motors = await build({ absWorkingDir, entryPoints: ['src/audio24/warm32.js'], bundle: true, format: 'iife', platform: 'browser', target: 'es2022', write: false, minify: true })
const optionalGlb = path => (existsSync(path) ? './' + path : '')
const js = await build({
  absWorkingDir,
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  legalComments: 'inline',
  write: false,
  minify: !test,
  define: {
    ...embed19(undefined, true),
    __RIVALS_ENDGAME_GLB__: JSON.stringify(optionalGlb('models/marvel_rivals_endgame_iron_man.glb')),
    __TONY_NEW_GLB__: JSON.stringify(optionalGlb('models/glb/aegis_tony_claude.glb') || optionalGlb('models/tony_stark_anthony_edward_stark.glb')),
    __CHAR_PACK_URL__: JSON.stringify(''),
    __IRON_MONGER_GLB__: JSON.stringify(optionalGlb('models/iron_man_mark_1.glb')),
    __F1_CAR_GLB__: JSON.stringify(optionalGlb('models/low_poly-f1.glb')),
    MOTOR_WORKER: JSON.stringify(motors.outputFiles[0].text),
    DEBUG: JSON.stringify(test)
  }
})
const asset = name => 'data:image/jpeg;base64,' + read('src/textures/' + name + '.jpg').toString('base64')
const styles = embedFonts(['src/style.css', 'src/sl/controls.css', 'src/cockpit.css', 'src/settings32.css', 'src/invasion33.css', 'src/update33.css', 'src/touch33.css'].map(path => read(path, 'utf8')).join('\n'))
const html = template('src/index.html').replace('/*STYLE*/', () => styles).replace('//!GAME', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')).replace('SKY_TEXTURE', () => asset('clouds')).replace('ASPHALT_TEXTURES', () => JSON.stringify(['Diffuse', 'nor_gl', 'Rough'].map(n => asset('asphalt-' + n))))
mkdirSync(test ? 'test' : 'dist', { recursive: true })
const name = test ? 'test/diagnostics.html' : 'dist/AEGIS.html'
const license = read('LICENSE', 'utf8') + '\n' + 'three\n' + read('node_modules/three/LICENSE', 'utf8').replaceAll('--', '—') + '\n' + ['jetbrains-mono'].map(n => '@fontsource/' + n + '\n' + fontLicense(n)).join('\n')
writeFileSync(name, html + '\n<!-- AEGIS Credits\n' + license + '\nSL UI Library\n' + read('src/sl/LICENSE', 'utf8').replaceAll('--', '—') + '\n' + read('src/audio24/CREDITS.md', 'utf8').replaceAll('--', '—') + '\n-->\n')
console.log(name, Math.round(html.length / 1024), 'KiB')

if (!test) {
  const lab = await build({ absWorkingDir, entryPoints: ['src/lab.js'], bundle: true, format: 'iife', platform: 'browser', target: 'es2022', legalComments: 'inline', write: false, minify: true, define: embed19(['titan', 'wardrobe', 'rig23'], true) })
  const page = template('src/lab.html').replace('/*STYLE*/', () => embedFonts(read('src/lab.css', 'utf8'))).replace('//!LAB', () => lab.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')).replace('SKY_TEXTURE', () => asset('clouds'))
  writeFileSync('dist/Motion Lab.html', page + '\n<!--\n' + license + '\n-->\n')

  // Build ultra-lean web assets in dist/web/ with pre-compressed .br (q9) & .gz (q9):
  // - Only 3 requests on initial cold load (index.html + media.pack + app.js)
  // - Invasion fleet33 (~3 MB br) is lazy-loaded ONLY when launching Invasion
  // - Persistent CacheStorage caches every immutable asset across reloads & hard refreshes
  const hashOf = buf => createHash('sha1').update(buf).digest('hex').slice(0, 10)
  const writeCompressed = (relPath, buf) => {
    writeFileSync(relPath, buf)
    const br = brotliCompressSync(buf, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 9 } })
    const gz = gzipSync(buf, { level: 9 })
    writeFileSync(relPath + '.br', br)
    writeFileSync(relPath + '.gz', gz)
    return { raw: buf.length, br: br.length, gz: gz.length }
  }

  rmSync('dist/web', { recursive: true, force: true })
  mkdirSync('dist/web/assets', { recursive: true })

  // 1. Single 4-byte-aligned binary media pack (10 GLBs + 4 JPEGs)
  const glbKeys = ['titan', 'astoria', 'street', 'tower', 'wardrobe', 'district20', 'architecture21', 'vehicles21', 'people21', 'rig23']
  const texKeys = ['clouds', 'asphalt-Diffuse', 'asphalt-nor_gl', 'asphalt-Rough']
  const packChunks = []
  const manifest = []
  const pushAligned = (key, bytes, kind) => {
    manifest.push([key, bytes.length, kind])
    packChunks.push(bytes)
    const rem = (4 - (bytes.length % 4)) % 4
    if (rem) {
      manifest[manifest.length - 1].push(rem)
      packChunks.push(Buffer.alloc(rem))
    }
  }
  for (const key of glbKeys) {
    const filePath = 'models/glb/' + key + '.glb'
    if (existsSync(filePath)) pushAligned(key, read(filePath), 'glb')
  }
  for (const key of texKeys) {
    const filePath = 'src/textures/' + key + '.jpg'
    if (existsSync(filePath)) pushAligned(key, read(filePath), 'jpg')
  }
  let headerBytes = Buffer.from(JSON.stringify(manifest), 'utf8')
  const headerPad = (4 - (headerBytes.length % 4)) % 4
  if (headerPad) headerBytes = Buffer.concat([headerBytes, Buffer.alloc(headerPad, 0x20)])
  const lenPrefix = Buffer.alloc(4)
  lenPrefix.writeUInt32LE(headerBytes.length, 0)
  const mediaPack = Buffer.concat([lenPrefix, headerBytes, ...packChunks])
  const mediaPackFile = `media.${hashOf(mediaPack)}.pack`
  const mediaSz = writeCompressed('dist/web/assets/' + mediaPackFile, mediaPack)

  // 2. Lazy-loaded Invasion fleet bundle (6.6 MB raw -> ~2.9 MB br, NOT fetched on page load)
  const fleetBuild = await build({
    absWorkingDir,
    stdin: {
      contents: `import {hulls} from './models/generated/fleet33-data.js';\nglobalThis.__AEGIS_FLEET33__=hulls;`,
      resolveDir: absWorkingDir,
      loader: 'js'
    },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    write: false,
    minify: true
  })
  const fleetBuf = Buffer.from(fleetBuild.outputFiles[0].text, 'utf8')
  const fleetFile = `fleet33.${hashOf(fleetBuf)}.js`
  const fleetSz = writeCompressed('dist/web/assets/' + fleetFile, fleetBuf)

  // 2b. Lazy-loaded high-detail GLB/FBX models (fetched strictly on demand, never on cold boot)
  const emitLazyAsset = (srcPath, outPrefix, ext = 'glb') => {
    if (!existsSync(srcPath)) return ''
    const buf = read(srcPath)
    const file = `${outPrefix}.${hashOf(buf)}.${ext}`
    const relPath = 'dist/web/assets/' + file
    writeFileSync(relPath, buf)
    writeFileSync(relPath + '.br', brotliCompressSync(buf, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 } }))
    writeFileSync(relPath + '.gz', gzipSync(buf, { level: 6 }))
    return '/assets/' + file
  }
  const rivalsGlbUrl = emitLazyAsset('models/marvel_rivals_endgame_iron_man.glb', 'rivals-endgame', 'glb')
  const tonyNewGlbUrl = emitLazyAsset('models/tony_stark_anthony_edward_stark.glb', 'tony-new-outfit', 'glb')
  const ironMongerGlbUrl = emitLazyAsset('models/iron_man_mark_1.glb', 'iron-monger', 'glb')
  const f1CarGlbUrl = emitLazyAsset('models/low_poly-f1.glb', 'low-poly-f1', 'glb')

  // 2c. Single 4-byte-aligned Character & NPC GLB pack (Tony Stark + 11 GTA III NPCs)
  const charEntries = [
    ['tony_claude', 'models/glb/aegis_tony_claude.glb'],
    ['gta_navy_suit', 'models/glb/aegis_gta_navy_suit.glb'],
    ['gta_olive_suit', 'models/glb/aegis_gta_olive_suit.glb'],
    ['gta_lc_red', 'models/glb/aegis_gta_lc_red.glb'],
    ['gta_brown_coat', 'models/glb/aegis_gta_brown_coat.glb'],
    ['gta_dark_jacket', 'models/glb/aegis_gta_dark_jacket.glb'],
    ['gta_dark_blazer', 'models/glb/aegis_gta_dark_blazer.glb'],
    ['gta_lib_worker', 'models/glb/aegis_gta_lib_worker.glb'],
    ['gta_purple_coat', 'models/glb/aegis_gta_purple_coat.glb'],
    ['gta_charcoal_suit', 'models/glb/aegis_gta_charcoal_suit.glb'],
    ['gta_tan_suit', 'models/glb/aegis_gta_tan_suit.glb'],
    ['gta_bomber_jacket', 'models/glb/aegis_gta_bomber_jacket.glb']
  ]
  const charChunks = []
  const charManifest = []
  for (const [id, filePath] of charEntries) {
    if (!existsSync(filePath)) continue
    const bytes = read(filePath)
    const pad = (4 - (bytes.length % 4)) % 4
    charManifest.push(pad ? [id, bytes.length, pad] : [id, bytes.length])
    charChunks.push(bytes)
    if (pad) charChunks.push(Buffer.alloc(pad))
  }
  let charPackUrl = ''
  let charSz = { raw: 0, br: 0, gz: 0 }
  if (charChunks.length) {
    let charHeader = Buffer.from(JSON.stringify(charManifest), 'utf8')
    const charHeaderPad = (4 - (charHeader.length % 4)) % 4
    if (charHeaderPad) charHeader = Buffer.concat([charHeader, Buffer.alloc(charHeaderPad, 0x20)])
    const charLen = Buffer.alloc(4)
    charLen.writeUInt32LE(charHeader.length, 0)
    const charPack = Buffer.concat([charLen, charHeader, ...charChunks])
    const charPackFile = `characters.${hashOf(charPack)}.pack`
    charSz = writeCompressed('dist/web/assets/' + charPackFile, charPack)
    charPackUrl = '/assets/' + charPackFile
  }

  // 3. Core app JS bundle (audio31 stays bundled to eliminate an extra HTTP request; fleet33 is lazy)
  const lazyFleetPlugin = {
    name: 'lazy-fleet33',
    setup(b) {
      b.onResolve({ filter: /fleet33-data\.js$/ }, () => ({ path: 'fleet33-data', namespace: 'aegis-ext' }))
      b.onLoad({ filter: /^fleet33-data$/, namespace: 'aegis-ext' }, () => ({
        contents: 'export const hulls = new Proxy({}, { get(_, k) { return globalThis.__AEGIS_FLEET33__?.[k]; } });',
        loader: 'js'
      }))
    }
  }
  const webJs = await build({
    absWorkingDir,
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    legalComments: 'inline',
    write: false,
    minify: true,
    plugins: [lazyFleetPlugin],
    define: {
      __ASSETS19__: JSON.stringify('/assets/' + mediaPackFile),
      __RIVALS_ENDGAME_GLB__: JSON.stringify(rivalsGlbUrl),
      __TONY_NEW_GLB__: JSON.stringify(tonyNewGlbUrl),
      __CHAR_PACK_URL__: JSON.stringify(charPackUrl),
      __IRON_MONGER_GLB__: JSON.stringify(ironMongerGlbUrl),
      __F1_CAR_GLB__: JSON.stringify(f1CarGlbUrl),
      MOTOR_WORKER: JSON.stringify(motors.outputFiles[0].text),
      DEBUG: 'false'
    }
  })
  const appBuf = Buffer.from(webJs.outputFiles[0].text, 'utf8')
  const appFile = `app.${hashOf(appBuf)}.js`
  const appSz = writeCompressed('dist/web/assets/' + appFile, appBuf)

  // 4. Sequential, CacheStorage-backed, 429-resilient inline bootstrapper
  const keepList = ['/assets/' + mediaPackFile, '/assets/' + appFile, '/assets/' + fleetFile, charPackUrl, rivalsGlbUrl, tonyNewGlbUrl, ironMongerGlbUrl, f1CarGlbUrl].filter(Boolean)
  const bootstrap = `
(async()=>{
  const btn=document.querySelector('#start span');
  const setStatus=t=>{if(btn)btn.textContent=t};
  const CACHE='aegis-assets-v1';
  const keep=new Set(${JSON.stringify(keepList)});
  async function openCache(){try{return typeof caches!=='undefined'?await caches.open(CACHE):null}catch{return null}}
  async function pruneCache(c){if(!c)return;try{for(const r of await c.keys()){const p=new URL(r.url).pathname;if(!keep.has(p))c.delete(r)}}catch{}}
  async function fetchCached(url,label){
    const c=await openCache();
    if(c){
      try{
        const hit=await c.match(url);
        if(hit&&hit.ok)return {buf:await hit.arrayBuffer(),cached:true};
      }catch{}
    }
    for(let i=0;i<7;i++){
      try{
        const res=await fetch(url,{credentials:'same-origin'});
        if(res.ok){
          const buf=await res.arrayBuffer();
          if(c){try{await c.put(url,new Response(buf.slice(0),{headers:{'Content-Type':res.headers.get('content-type')||'application/octet-stream'}}))}catch{}}
          return {buf,cached:false};
        }
        if(res.status!==429&&res.status<500)throw new Error('Failed to load '+label+' (HTTP '+res.status+')');
        const ra=Number(res.headers.get('retry-after'));
        const ms=Number.isFinite(ra)&&ra>0?Math.min(ra*1000,12000):Math.min(1200*Math.pow(1.7,i),10000);
        setStatus('Preview cooling down · retrying '+label+'…');
        await new Promise(r=>setTimeout(r,ms));
      }catch(err){
        if(i===6)throw err;
        setStatus('Retrying '+label+'…');
        await new Promise(r=>setTimeout(r,Math.min(1200*Math.pow(1.7,i),10000)));
      }
    }
    throw new Error('Preview rate-limited while loading '+label+'. Wait a few seconds and refresh.');
  }
  function runScript(buf,label){
    return new Promise((resolve,reject)=>{
      const u=URL.createObjectURL(new Blob([buf],{type:'application/javascript'}));
      const s=document.createElement('script');
      s.src=u;
      s.onload=()=>{URL.revokeObjectURL(u);resolve()};
      s.onerror=()=>{URL.revokeObjectURL(u);reject(new Error('Failed to run '+label))};
      document.body.appendChild(s);
    });
  }
  let fleetPromise=null;
  globalThis.__ensureFleet33__=()=>{
    if(globalThis.__AEGIS_FLEET33__)return Promise.resolve();
    if(!fleetPromise){
      fleetPromise=fetchCached(${JSON.stringify('/assets/' + fleetFile)},'fleet')
        .then(({buf})=>runScript(buf,'fleet'))
        .catch(err=>{fleetPromise=null;throw err});
    }
    return fleetPromise;
  };
  let charPackPromise=null;
  globalThis.__fetchCharPack__=()=>{
    const u=${JSON.stringify(charPackUrl)};
    if(!u)return Promise.resolve(null);
    if(!charPackPromise){
      charPackPromise=fetchCached(u,'characters')
        .then(({buf})=>buf)
        .catch(err=>{charPackPromise=null;throw err});
    }
    return charPackPromise;
  };
  openCache().then(pruneCache);
  setStatus('Loading city & suits…');
  const m=await fetchCached(${JSON.stringify('/assets/' + mediaPackFile)},'models');
  const dv=new DataView(m.buf);
  const hLen=dv.getUint32(0,true);
  const manifest=JSON.parse(new TextDecoder().decode(new Uint8Array(m.buf,4,hLen)));
  const glbs=[],texUrls={};
  let off=4+hLen;
  for(const item of manifest){
    const [key,len,kind,pad=0]=item;
    if(kind==='glb')glbs.push([key,off,len]);
    else if(kind==='jpg')texUrls[key]=URL.createObjectURL(new Blob([new Uint8Array(m.buf,off,len)],{type:'image/jpeg'}));
    off+=len+pad;
  }
  globalThis.__AEGIS_GLB_PACK__={buf:m.buf,glbs};
  document.getElementById('sky').textContent=texUrls['clouds']||'';
  document.getElementById('street').textContent=JSON.stringify([texUrls['asphalt-Diffuse'],texUrls['asphalt-nor_gl'],texUrls['asphalt-Rough']]);
  if(!m.cached)await new Promise(r=>setTimeout(r,220));
  setStatus('Starting systems');
  const a=await fetchCached(${JSON.stringify('/assets/' + appFile)},'engine');
  await runScript(a.buf,'engine');
})().catch(err=>{
  const box=document.getElementById('error');
  if(box){box.textContent=err?.message||String(err);box.hidden=false}
});
`.trim()

  const webHtml = template('src/index.html')
    .replace('/*STYLE*/', () => styles)
    .replace('//!GAME', () => bootstrap)
    .replace('SKY_TEXTURE', () => '')
    .replace('ASPHALT_TEXTURES', () => '[]')
  const htmlSz = writeCompressed('dist/web/index.html', Buffer.from(webHtml, 'utf8'))
  console.log(
    'dist/web br9:',
    'html', Math.round(htmlSz.br / 1024) + 'KiB',
    '+ media', (mediaSz.br / 1048576).toFixed(2) + 'MB',
    '+ app', (appSz.br / 1048576).toFixed(2) + 'MB',
    '+ chars', (charSz.br / 1048576).toFixed(2) + 'MB',
    '(lazy fleet:', (fleetSz.br / 1048576).toFixed(2) + 'MB)'
  )
}
