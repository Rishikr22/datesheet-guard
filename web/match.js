// Compare normalized, contiguous word sequences. A bit per source prevents double-counting.
const word=/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu
const normalize=s=>s.normalize('NFKC').toLowerCase()
export function words(text){
 return [...text.matchAll(word)].map(m=>({key:normalize(m[0]),start:m.index,end:m.index+m[0].length}))
}
export function eligible(text,{quotes=false,refs=false}={}){
 let last=text.length
 if(refs){
   const at=text.search(/^[ \t]*(?:references|bibliography|works cited|reference list)[ \t]*:?[ \t]*\r?$/im)
   if(at>=0)last=at
 }
 const body=text.slice(0,last)
 const omit=quotes?[...body.matchAll(/“[^”]*”|"[^"]*"|«[^»]*»/gu)].map(m=>[m.index,m.index+m[0].length]):[]
 const all=words(text)
 let j=0
 const keep=all.filter(t=>{
   while(omit[j]&&omit[j][1]<=t.start)j++
   if(t.start>=last||omit[j]&&t.start>=omit[j][0])return false
   t.block=j
   return true
 })
 return {total:all.length,keep}
}
export function analyze(text,sources,options={}){
 const n=Number(options.min||8)
 if(!Number.isInteger(n)||n<5||n>30)throw Error('Use a minimum match of 5 to 30 words.')
 if(!sources.length||sources.length>24)throw Error('Add at least one comparison source. The limit is 24.')
 const {total,keep}=eligible(text,options)
 if(keep.length<n)throw Error('The paper has too few eligible words. Add more text or lower the minimum match.')
 if(total>30000)throw Error('The paper exceeds 30,000 words. Check a shorter section.')
 const masks=new Uint32Array(keep.length)
 const grams=new Map()
 for(let i=0;i<=keep.length-n;i++){
   if(keep[i].block!==keep[i+n-1].block)continue
   const k=keep.slice(i,i+n).map(t=>t.key).join(' ')
   if(!grams.has(k))grams.set(k,[])
   grams.get(k).push(i)
 }
 let usable=0
 const stats=sources.map((s,index)=>{
   const keys=words(s.text).map(t=>t.key)
   if(keys.length>100000)throw Error('A comparison source exceeds 100,000 words.')
   if(keys.length>=n)usable++
   const bit=1<<index
   const seen=new Set()
   let count=0
   for(let j=0;j<=keys.length-n;j++){
     const k=keys.slice(j,j+n).join(' ')
     const positions=grams.get(k)
     if(!positions||seen.has(k))continue
     seen.add(k)
     for(const start of positions)for(let a=start;a<start+n;a++){
       if(!(masks[a]&bit))count++
       masks[a]|=bit
     }
   }
   return {name:s.name,url:s.url||'',type:s.type||'Provided',number:index+1,count,percent:count/keep.length*100,short:keys.length<n}
 })
 if(!usable)throw Error('Each source is shorter than your minimum match. Add a longer source or lower the minimum.')
 let matched=0,passages=0
 const parts=[]
 let start=0
 for(let i=0;i<keep.length;i++){
   if(!masks[i])continue
   if(!masks[i-1]||keep[i-1].block!==keep[i].block||!(masks[i-1]&masks[i]))passages++
   matched++
   const token=keep[i],prev=parts.at(-1)
   if(i>0&&masks[i-1]===masks[i]&&keep[i-1].block===token.block){
     prev.end=token.end
   }else{
     if(token.start>start)parts.push({start,end:token.start,mask:0})
     parts.push({start:token.start,end:token.end,mask:masks[i]})
   }
   start=token.end
 }
 if(start<text.length)parts.push({start,end:text.length,mask:0})
 return {text,parts,stats,total,eligible:keep.length,matched,passages,percent:matched/keep.length*100,options:{...options,min:n}}
}
export function samples(text,options){
 const {keep}=eligible(text,options)
 const out=[]
 for(const f of [0,.3,.61,.9]){
   const i=Math.floor(Math.max(0,keep.length-7)*f)
   const tokens=keep.slice(i,i+7)
   if(tokens.length!==7||tokens[0].block!==tokens[6].block)continue
   const q=tokens.map(t=>t.key).join(' ')
   if(q.length<=125&&!out.includes(q))out.push(q)
 }
 return out
}
export const numbers=mask=>Array.from({length:24},(_,i)=>(mask&(1<<i))?i+1:0).filter(Boolean)
export const percent=n=>n>0&&n<.1?'<0.1%':n<100&&n>99.9?'>99.9%':Number(n.toFixed(1))+'%'
