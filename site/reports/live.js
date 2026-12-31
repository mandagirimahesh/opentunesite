const byId=id=>document.getElementById(id);
byId('refresh').onclick=async()=>{
  const key=byId('key');
  const output=byId('daily');
  output.textContent='Loading…';
  try {
    const headers={Authorization:'Bearer '+key.value};
    key.value='';
    const response=await fetch('/.netlify/functions/report',{method:'POST',headers,redirect:'error',cache:'no-store'});
    if(!response.ok) throw Error(response.status===503?'Live reporting is not configured.':'Check your report key or connection.');
    const rows=await response.json();
    const days=new Map();
    for(const {day,page,event,count} of rows) {
      if(!days.has(day)) days.set(day,[]);
      days.get(day).push(page+' · '+event+' × '+count);
    }
    output.textContent=days.size?'':'No events yet.';
    for(const [day,lines] of days){
      const section=document.createElement('details');
      const label=document.createElement('summary');
      label.textContent=day+' · '+rows.filter(r=>r.day===day && r.event==='view').reduce((n,r)=>n+r.count,0)+' views';
      section.append(label);
      for(const text of lines){
        const line=document.createElement('p');
        line.textContent=text;
        section.append(line);
      }
      output.append(section);
    }
  }catch(e){output.textContent=e.message;}
};
byId('revenue').onchange=async e=>{
  const file=e.target.files[0];
  if(!file || file.size>2000000) return;
  const totals=new Map();
  const out=byId('earnings');
  for(const line of (await file.text()).split(/\r?\n/)){
    const [date,unit,views,earnings]=line.split(',');
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!unit||!/^\d+$/.test(views)||!/^\d+(\.\d+)?$/.test(earnings)) continue;
    const key=date+' · '+unit;
    const t=totals.get(key)||{views:0,value:0};
    t.views+=Number(views);t.value+=Number(earnings);totals.set(key,t);
  }
  out.textContent=totals.size?'':'No matching rows. Check the column order.';
  for(const [key,t] of [...totals].sort()){
    const p=document.createElement('p');
    p.textContent=key+' · '+t.views+' impressions · '+t.value.toFixed(2)+' earned · RPM '+(t.views?(1000*t.value/t.views).toFixed(2):'—');
    out.append(p);
  }
};
