const display={
  '7':['DEC','30','Revised exam date','30 Dec 2026 · 9:30 am','Morning instead of afternoon'],
  '11':['JAN','01','Revised exam date','1 Jan 2027 · 9:30 am','Morning instead of afternoon'],
  '0':['DU','?','Review required','Two dates found','Check the original date on your admit card.']
}
const choices=document.querySelectorAll('[data-day]')
for(const item of choices)item.addEventListener('click',()=>{
  for(const b of choices)b.setAttribute('aria-pressed',String(b===item))
  const day=item.dataset.day
  document.querySelector('.answer').classList.toggle('review',day==='0')
  ;['month','day','result','date','extra'].forEach((id,i)=>document.getElementById(id).textContent=display[day][i])
})
