import {numbers,percent} from './match.js'
export async function makePDF(r){
 const {PDFDocument,StandardFonts,rgb,PDFName,PDFString}=globalThis.PDFLib
 const doc=await PDFDocument.create()
 doc.setTitle('Similarity report — '+r.title);doc.setAuthor('Source Review')
 const normal=await doc.embedFont(StandardFonts.Helvetica)
 const bold=await doc.embedFont(StandardFonts.HelveticaBold)
 const ink='#15213c',blue='#243ed7',muted='#4e5d78',line='#dbe1ec'
 const palette=['#ffe3a7','#c2e9ff','#c9f5d7','#e5d8ff','#ffd6dc','#b2f0e5']
 const col=s=>rgb(...s.slice(1).match(/../g).map(x=>parseInt(x,16)/255))
 const width=595,height=842,L=44,R=551,limit=771
 const cv=document.createElement('canvas'),ctx=cv.getContext('2d')
 const plain=s=>/^[\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022]*$/.test(s)
 function measure(s,size,font=normal){
   if(plain(s))return font.widthOfTextAtSize(s,size)
   ctx.font=(font===bold?'bold ':'')+size+'px sans-serif'
   return ctx.measureText(s).width
 }
 let page,y
 function rect(x,top,w,h,color){
   page.drawRectangle({x,y:height-top-h,width:w,height:h,color:col(color)})
 }
 async function draw(str,x,top,size=11,font=normal,color=ink){
   const s=String(str).replace(/[\r\n\t]/g,' ')
   if(!s)return
   if(plain(s)){page.drawText(s,{x,y:height-top-size,size,font,color:col(color)});return}
   // Use the device's shaping engine for scripts not covered by the PDF base fonts.
   const w=measure(s,size,font)+3,h=size*1.65
   cv.width=Math.ceil(w*3);cv.height=Math.ceil(h*3)
   ctx.scale(3,3);ctx.font=(font===bold?'bold ':'')+size+'px sans-serif'
   ctx.fillStyle=color;ctx.fillText(s,0,size*1.16)
   const img=await doc.embedPng(cv.toDataURL('image/png'))
   page.drawImage(img,{x,y:height-top-h+size*.16,width:w,height:h})
 }
 async function next(section){
   page=doc.addPage([width,height]);y=87
   rect(L,33,16,16,blue);rect(L+4,38,8,2,'#ffffff');rect(L+4,43,6,2,'#ffffff')
   await draw('Source Review',L+24,32,14,bold)
   await draw(section,R-measure(section,9,bold),35,9,bold,blue)
   rect(L,64,R-L,1,line);rect(L,792,R-L,1,line)
   await draw('Independent comparison  /  Not a Turnitin report or a finding of plagiarism.',L,803,9,normal,muted)
   await draw(String(doc.getPageCount()),R-10,802,10,bold)
 }
 function split(s,size,font,max){
   const parts=[];let cur=''
   for(const a of s.split(/(\s+)/u)){
     if(measure(cur+a,size,font)<=max){cur+=a;continue}
     if(cur.trim())parts.push(cur.trim())
     cur=a.trim()
     if(measure(cur,size,font)>max){
       let piece=''
       for(const c of cur){
         if(measure(piece+c,size,font)>max){parts.push(piece);piece=''}
         piece+=c
       }
       cur=piece
     }
   }
   if(cur.trim())parts.push(cur.trim())
   return parts
 }
 async function para(s,size,font=normal,color=ink,x=L,w=R-L){
   for(const row of split(s,size,font,w)){
     if(y+size*1.5>limit)await next('SOURCE BREAKDOWN')
     await draw(row,x,y,size,font,color);y+=size*1.45
   }
 }
 await next(r.example?'SAMPLE  /  SIMILARITY REPORT':'SIMILARITY REPORT')
 await para(r.title,22,bold)
 y+=6
 await para(r.date+'   /   '+r.total+' words   /   '+r.stats.length+' sources listed',10,normal,muted)
 y+=18
 rect(L,y,R-L,90,'#edf1ff')
 await draw(percent(r.percent),L+15,y+13,32,bold,blue)
 await draw('Similarity',L+17,y+56,11,bold,blue)
 await draw(r.matched+' of '+r.eligible+' eligible words matched',L+173,y+19,14,bold)
 await draw(r.passages+' passages   /   '+r.stats.filter(x=>x.count).length+' matching sources',L+173,y+48,11,normal,muted)
 y+=108
 await para(r.note,11)
 y+=8
 await para('A word appearing in multiple sources counts once in the overall percentage. Source percentages can overlap. Public lookups, when used, sample only a few phrases. The report cannot assess authorship or intent.',10,normal,muted)
 y+=24
 await draw('Source breakdown',L,y,16,bold);y+=34
 for(const s of [...r.stats].sort((a,b)=>b.count-a.count)){
   if(y+68>limit)await next('SOURCE BREAKDOWN')
   rect(L,y,25,21,palette[(s.number-1)%6])
   await draw(s.number,L+6,y+4,10,bold)
   const score=percent(s.percent)
   await draw(score,R-measure(score,12,bold),y+2,12,bold,blue)
   await para(s.name,11,bold,ink,L+34,R-L-96);y+=5
   await para(s.type+'   /   '+(s.short?'Below minimum length':s.count+' matching words'),10,normal,muted,L+34,R-L-34)
   if(s.url&&/^https?:\/\//i.test(s.url)){
     if(y+18>limit)await next('SOURCE BREAKDOWN')
     const label='View source at '+new URL(s.url).hostname
     const annotation=doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[L+34,height-y-15,R,height-y+1],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(new URL(s.url).href)}})
     page.node.addAnnot(doc.context.register(annotation))
     await para(label,9,normal,blue,L+34,R-L-34)
   }
   y+=10;rect(L,y,R-L,.65,line);y+=12
 }
 await next(r.example?'SAMPLE  /  HIGHLIGHTED PAPER':'HIGHLIGHTED PAPER')
 await draw('Highlighted paper',L,y,18,bold);y+=32
 await draw('Numbers in brackets refer to the source breakdown. Unmarked text has no included match.',L,y,10,normal,muted);y+=29
 let x=L
 async function newLine(){
   x=L;y+=18
   if(y+17>limit)await next('HIGHLIGHTED PAPER')
 }
 for(const part of r.parts){
   const ids=numbers(part.mask),bg=ids.length?palette[(ids[0]-1)%6]:null
   const tokens=r.text.slice(part.start,part.end).replace(/\r\n?/g,'\n').match(/\n|[^\S\n]+|[^\s]+/gu)||[]
   if(ids.length){
     const label='['+ids.join(',')+']'
     const w=measure(label,8,bold)+6
     if(x+w+28>R)await newLine()
     rect(x,y-2,w,16,bg);await draw(label,x+2,y+1,8,bold);x+=w
   }
   for(const token of tokens){
     if(token==='\n'){await newLine();continue}
     if(!token.trim()){
       if(x>L){if(bg)rect(x,y-2,3,16,bg);x+=3}
       continue
     }
     const chunks=measure(token,11,normal)>R-L?split(token,11,normal,R-L):[token]
     for(const chunk of chunks){
       const w=measure(chunk,11,normal)
       if(x+w>R)await newLine()
       if(bg)rect(x,y-2,w+.25,16,bg)
       await draw(chunk,x,y,11);x+=w
     }
   }
 }
 return doc.save()
}
