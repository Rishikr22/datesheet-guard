import {createRequire} from 'node:module'
import {cp,copyFile,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises'
import {dirname,join} from 'node:path'
const require=createRequire(import.meta.url)
const JSZip=require('jszip')
const pdf=dirname(require.resolve('pdfjs-dist/package.json'))
const out='build/extension'
await Promise.all(['dist',out].map(dir=>rm(dir,{recursive:true,force:true})))
await cp('web','dist',{recursive:true})
await cp('extension',out,{recursive:true})
await mkdir(out+'/vendor')
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs']){
  await copyFile(join(pdf,'legacy/build',file),out+'/vendor/'+file)
}
await copyFile(join(pdf,'LICENSE'),out+'/vendor/PDF-JS-LICENSE.txt')
const zip=new JSZip()
for (const file of (await readdir(out,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name)).sort()){
  zip.file(file.slice(out.length+1).replaceAll('\\','/'),await readFile(file),{
    date:new Date('2026-01-01T00:00:00Z'),createFolders:false
  })
}
await writeFile('dist/datesheet-guard.zip',await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:9}}))
console.log('Load build/extension in Chrome or use dist/datesheet-guard.zip')

// Phone clients share the extension's parser and rule set, without Chrome APIs.
const {gunzipSync}=await import('node:zlib')
const catalog=JSON.parse(await readFile('mobile/catalog.json','utf8'))
const rows=JSON.parse(gunzipSync(await readFile('mobile/rows.json.gz')))
if(rows.length!==catalog.length)throw Error('Incomplete DU snapshot')
await writeFile('dist/schedule.json',JSON.stringify({asOf:'2026-12-27',catalog,rows}))
for(const f of ['rules.js','scan.js'])await copyFile(out+'/'+f,'dist/'+f)
await cp(out+'/vendor','dist/vendor',{recursive:true})
const lib=dirname(require.resolve('pdf-lib/package.json'))
await copyFile(join(lib,'dist/pdf-lib.min.js'),'dist/vendor/pdf-lib.js')
await copyFile(join(lib,'LICENSE.md'),'dist/vendor/PDF-LIB-LICENSE.md')
await copyFile(require.resolve('jszip/dist/jszip.min.js'),'dist/vendor/jszip.js')
await copyFile(join(dirname(require.resolve('jszip/package.json')),'LICENSE.markdown'),'dist/vendor/JSZIP-LICENSE.md')
