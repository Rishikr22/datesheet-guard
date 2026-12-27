// Each session has its own DU index. Do not silently carry the student to a new term.
export const HUB='https://misc.exam.du.ac.in/datesheetnd26/'
export const SOL=HUB+'pg/assets/Notice%20regarding%20change%20of%20B.%20Com%20sol%20students.pdf'
export const CLASH=HUB+'assets/NEP/notice%20and%20datesheet_of_clash_exam_nd26.pdf'
export const SESSION='Dec 2026 – Jan 2027'
export const courses=['B.A. (Hons)','B.Sc. (Hons)','B.A. (Prog)','B.Sc. (Prog)','B.Com (Hons)','B.Com (Prog)','B.A. (Vocational Studies)','B.A. (Vocation)','B.Sc. (Pass) Home Science','B.Sc. Physical Education, Health Education & Sports','Five Year Integrated Programme in Journalism','Bachelor in Nutrition and Dietics (Honours)','Other / notices only']
export const extras=['Generic Elective (GE)','Ability Enhancement Course (AEC)','Skill Enhancement Course (SEC)','Value Addition Course (VAC)','Discipline Specific Elective (DSE) Semester-7','Skill Based Course for Programme Course Semester-7']
export const clashHash='c8cf70e652301ed6943652adb68a176959617f3ee55f4f4955b7d9e281c2342c'
export const solHash='0241b142b74f9f6310836d88d5a183ac3f4c8b5fdc54ebfb20093292c6598e23'

export const prettyDate=d=>d?new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}):'Unknown date'
export function prettyTime(t){
  if(!t)return ''
  const [h,m]=t.split(':')
  return ' · '+(Number(h)%12||12)+':'+m+(Number(h)<12?' AM':' PM')
}
export const slot=(d,t)=>prettyDate(d)+prettyTime(t)
function dates(s){
  return [...s.matchAll(/\b(\d{1,2})[-./](\d{1,2})[-./]\s*(20\d\d)\b/g)].map(([,d,m,y])=>{
    const iso=[y,m.padStart(2,'0'),d.padStart(2,'0')].join('-')
    const date=new Date(iso)
    return Number.isFinite(+date)&&date.toISOString().startsWith(iso)?iso:null
  }).filter(Boolean)
}
function times(s){
  return [...s.matchAll(/\b(0?[1-9]|1[0-2])[:.]([0-5]\d)\s*([ap])\.?m\b/gi)].map(([,h,m,a])=>
    String(Number(h)%12+(a.toLowerCase()==='p'?12:0)).padStart(2,'0')+':'+m)
}

// DU's exported tables frequently split both the year and AM/PM on to a second line.
// Use the code cell as the anchor and reconstruct the text in column order.
export function extractRows(items,page){
  const cells=items.filter(i=>i.str?.trim()).map(i=>({s:i.str.trim(),x:i.transform[4],y:i.transform[5]}))
  const rows=[]
  for(const cell of cells){
    const codes=cell.s.match(/\b\d{8,12}\b/g)
    if(!codes)continue
    const line=cells.filter(i=>Math.abs(i.y-cell.y)<7.7)
      .sort((a,b)=>Math.abs(a.x-b.x)<2?b.y-a.y:a.x-b.x)
      .map(i=>i.s).join(' ').replace(/\s+/g,' ')
    const ds=dates(line),ts=times(line)
    for(const code of codes){
      const sem=line.split(code)[0].match(/\b([1-8])\s*$/)?.[1]
      rows.push({page,code,sem,line:line.slice(0,240),dates:ds,times:ts,
        unclear:codes.length!==1||(line.match(/\b\d{8,12}\b/g)||[]).length!==1})
    }
  }
  return rows
}
const key=r=>[r.date,r.time||''].join('T')
const unique=list=>Array.from(new Map(list.map(r=>[key(r),r])).values())
export function assess(p,profile,docs){
  const standard=[],revised=[],review=[],excluded=[]
  for(const doc of docs){
    const base={url:doc.url,title:doc.title,page:1}
    if(doc.hash===solHash){
      if(profile.mode==='SOL'&&profile.course==='B.Com (Prog)'&&p.date==='2026-12-21')
        revised.push({...base,date:'2026-12-31',time:p.time,reason:'B.Com (Prog) SOL only. Time and centre unchanged.'})
      continue
    }
    const special=doc.hash===clashHash
    const matches=doc.rows.filter(r=>r.code===p.code)
    if(!matches.length)continue
    for(const r of matches){
      const info={...base,page:r.page}
      if(special){
        if(profile.sem!=='7'||p.status==='regular'||(/SOL students only/i.test(r.line)&&profile.mode!=='SOL')){
          excluded.push({...info,reason:'The repeat-clash notice does not cover this profile.'})
          continue
        }
        if(p.status!=='clash'){
          review.push({...info,reason:'Check whether this Semester I repeat clashed with a Semester VII exam.'})
          continue
        }
        if(!p.date||!matches.some(x=>x.dates[0]===p.date)){
          review.push({...info,reason:'Confirm the original clash date. A paper code alone is insufficient.'})
          continue
        }
        if(r.dates[0]!==p.date)continue
        if(!r.unclear&&r.dates.length===2&&r.times.length===2&&(!p.time||p.time===r.times[0])){
          revised.push({...info,date:r.dates[1],time:r.times[1],reason:'Semester I repeat clash matched the original date.'})
        }else review.push({...info,reason:'Check the original time and paper in the clash notice.'})
        continue
      }
      if(p.status==='unknown'||doc.notice||r.unclear||r.dates.length!==1||r.times.length!==1){
        review.push({...info,reason:'Your paper appears in this document. Check the entry and eligibility.'})
        continue
      }
      if(r.sem && r.sem!==(p.status==='clash'?'1':profile.sem) && p.status!=='unknown'){
        review.push({...info,reason:'Semester differs from the saved profile. Check the original.'})
        continue
      }
      standard.push({...info,date:r.dates[0],time:r.times[0],reason:'Paper code found in the selected timetable.'})
    }
  }
  const options=unique(revised.length?revised:standard)
  const sources=[...revised,...review,...standard,...excluded].filter((s,i,a)=>a.findIndex(z=>z.url===s.url&&z.page===s.page)===i)
  const base={...p,sources}
  if(options.length>1||review.length)return {...base,kind:'review',reason:options.length>1?'Conflicting entries. Check all listed sources.':review[0].reason}
  if(!options.length)return {...base,kind:'missing',reason:excluded[0]?.reason||'No readable matching row. Check the DU portal.'}
  const pick=options[0]
  const changed=(p.date&&p.date!==pick.date)||(p.time&&pick.time&&pick.time!==p.time)
  return {...base,kind:changed?'change':'found',next:pick.date,at:pick.time,reason:pick.reason}
}
export function evaluate(profile,docs){
  const results=profile.papers.map(p=>assess(p,profile,docs))
  for(const p of results){
    const d=p.next||p.date,t=p.next?p.at:p.time
    p.overlap=results.filter(o=>o!==p&&d&&d===(o.next||o.date)&&(!t||!(o.next?o.at:o.time)||t===(o.next?o.at:o.time))).map(o=>o.code)
  }
  return results
}
export function calendar(r,stamp=new Date()){
  if(!r.next||!r.at)throw Error('Missing date or time')
  const compact=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
  const dt=compact(new Date(r.next+'T'+r.at+':00+05:30'))
  const clean=s=>s.replace(/[\r\n]/g,' ').replace(/[\\;,]/g,c=>'\\'+c)
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DateSheet Guard//DU//EN','BEGIN:VEVENT',
    'UID:'+r.code+'-du-nd26@datesheet-guard','DTSTAMP:'+compact(stamp),'DTSTART:'+dt,
    'SUMMARY:'+clean((r.name||'DU exam')+' ('+r.code+')'),
    'DESCRIPTION:Exam start only. Confirm the latest date and venue with DU.',
    'URL:'+r.sources[0].url,'END:VEVENT','END:VCALENDAR']
  return lines.map(line=>{
    let out='',n=0
    for(const ch of line){
      const size=new TextEncoder().encode(ch).length
      if(n+size>74){out+='\r\n ';n=1}
      out+=ch;n+=size
    }
    return out
  }).join('\r\n')+'\r\n'
}
