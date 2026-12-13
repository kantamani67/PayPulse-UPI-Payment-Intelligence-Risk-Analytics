'use strict';
const $=id=>document.getElementById(id);
const names=Object.keys(meta.labels), labels=Object.values(meta.labels);
const columns=names.map(()=>new Uint8Array(250000));
const amounts=new Uint16Array(250000);
let size=0, tab=0, breakdown=[], active=[];
const fmt=n=>n.toLocaleString('en-IN'), money=n=>'₹'+fmt(n);
const percent=(n,d,digits=2)=>d?(100*n/d).toFixed(digits)+'%':'—';
const viewNames=['Executive','Transactions','Fraud flags','Banks','Demographics'];
const filters=[0,2,3,4,5,6];
// Each seven-byte record holds 40 bits of dimensions and a little-endian INR amount.
function decode(payload){
 const raw=atob(payload);
 for(let i=0;i<raw.length;i+=7){
  let bits=0;
  for(let j=4;j>=0;j--)bits=bits*256+raw.charCodeAt(i+j);
  for(let j=0;j<columns.length;j++){
   const divisor=2**meta.widths[j];
   columns[j][size]=bits%divisor;
   bits=Math.floor(bits/divisor);
  }
  amounts[size++]=raw.charCodeAt(i+5)+256*raw.charCodeAt(i+6);
 }
}
function bucket(name){return {name,n:0,ok:0,flag:0,value:0,flagOk:0}}
function add(b,ok,flag,amount){
 b.n++;b.ok+=ok;b.flag+=flag;b.value+=amount*ok;b.flagOk+=ok*flag;
}
function aggregate(selection){
 const total=bucket('Total'),groups=labels.map(list=>list.map(bucket));
 outer:for(let i=0;i<size;i++){
  for(const [j,v] of selection)if(columns[j][i]!==v)continue outer;
  const ok=columns[9][i],flag=columns[10][i],a=amounts[i];
  add(total,ok,flag,a);
  for(let j=0;j<groups.length;j++)add(groups[j][columns[j][i]],ok,flag,a);
 }
 return {total,groups};
}
function hero(hours){
 const points=hours.map((d,i)=>[8+i*21,183-155*d.n/21232]);
 const path=points.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ');
 const [x,y]=points[19];
 $('curve').innerHTML='<svg viewBox="0 0 500 218" role="img" aria-label="Hourly demand peaks at 19:00 with 21,232 attempts"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#70eed7" stop-opacity=".42"/><stop offset="1" stop-color="#70eed7" stop-opacity="0"/></linearGradient></defs>'+
 [28,79,131,183].map(v=>'<path d="M8 '+v+'H491" stroke="#ffffff22" stroke-dasharray="4 5"/>').join('')+
 '<path d="'+path+'V183H8Z" fill="url(#fade)"/><path d="'+path+'" fill="none" stroke="#78efd3" stroke-width="3.6" stroke-linejoin="round"/>'+
 '<path d="M'+x+' '+y+'V183" stroke="#88efd7" stroke-dasharray="4 5"/><circle cx="'+x+'" cy="'+y+'" r="7" stroke="#d1fff6" stroke-width="3" fill="#5944a8"/>'+
 points.map(([a,b],i)=>'<circle cx="'+a+'" cy="'+b+'" r="9" fill="transparent"><title>'+hours[i].name+' · '+fmt(hours[i].n)+'</title></circle>').join('')+
 [0,4,8,12,16,20,23].map(i=>'<text y="206" x="'+(i*21+8)+'" fill="#ddd8f9" text-anchor="middle" font-size="13">'+i+'h</text>').join('')+'</svg>';
}
const metric={
 n:['Attempts',d=>d.n,fmt], value:['Successful value',d=>d.value,money],
 fail:['Failures',d=>d.n-d.ok,fmt], rate:['Failure rate',d=>d.n?(d.n-d.ok)/d.n:0,v=>percent(v,1)],
 flag:['Flagged attempts',d=>d.flag,fmt], risk:['Flag rate',d=>d.n?d.flag/d.n:0,v=>percent(v,1,3)],
 mean:['Mean successful payment',d=>d.ok?d.value/d.ok:0,v=>money(Math.round(v))]
};
const views=[
 [[0,'n'],[2,'value'],[3,'rate'],[4,'n']],
 [[1,'n'],[11,'n'],[0,'value'],[2,'mean']],
 [[4,'risk'],[3,'flag'],[0,'risk'],[9,'flag']],
 [[6,'n'],[7,'n'],[6,'rate'],[7,'rate']],
 [[8,'n'],[13,'n'],[5,'n'],[8,'mean']]
];
function chart(group,id,key,index){
 const [title,get,show]=metric[key],vertical=[0,1,11].includes(id);
 const rows=group.filter(d=>vertical||d.n);
 if(!vertical)rows.sort((a,b)=>get(b)-get(a));
 const max=Math.max(...rows.map(get),0);
 const color=['var(--bar)','var(--teal)','var(--coral)','var(--bar)'][index];
 const bars=rows.map((d,i)=>{
  const v=get(d), label=(!d.n||(key==='mean'&&!d.ok))?'—':show(v);
  const title=d.name+' · '+label+' · n = '+fmt(d.n);
  const attr=' tabindex="0" data-tip="'+title+'" aria-label="'+title+'"';
  const fill='<div class="fill" style="background:'+color+';'+(vertical?'height':'width')+':'+(max?v/max*100:0)+'%"></div>';
  if(vertical)return '<div class="bar"'+attr+'>'+fill+'<small>'+(id===1?(i%3?'':i+'h'):d.name)+'</small></div>';
  return '<div class="mark"'+attr+'><div class="row"><span>'+d.name+'</span><span>'+label+'</span></div><div class="rail">'+fill+'</div></div>';
 }).join('');
 return '<article><h3>'+title+' by '+names[id].toLowerCase()+'</h3><div class="chartnote">'+
 (max?'Scale from 0 to '+show(max)+' · Hover or tap for details':'No positive values for this selection')+'</div><div class="'+(vertical?'bars':'list')+'">'+bars+'</div></article>';
}
function table(head,rows){
 const row=(values,tag)=>'<tr>'+values.map(v=>'<'+tag+'>'+v+'</'+tag+'>').join('')+'</tr>';
 return '<table><thead>'+row(head,'th')+'</thead><tbody>'+rows.map(r=>row(r,'td')).join('')+'</tbody></table>';
}
function render(){
 active=filters.filter(j=>$('f'+j).value!=='').map(j=>[j,Number($('f'+j).value)]);
 const {total:t,groups:g}=aggregate(active);
 $('scope').textContent=fmt(t.n)+' of 2,50,000 attempts · '+(active.length?active.length+' filters applied':'All records');
 $('export').disabled=!t.n;
 const kpis=[['Attempts',fmt(t.n),fmt(t.n-t.ok)+' failed'],['Success rate',percent(t.ok,t.n),fmt(t.ok)+' successful'],
 ['Successful value',t.value>=1e7?'₹'+(t.value/1e7).toFixed(2)+' Cr':money(t.value),t.ok?money(Math.round(t.value/t.ok))+' average':'No successes'],
 ['Flag rate',percent(t.flag,t.n,3),fmt(t.flag)+' flagged · '+fmt(t.flagOk)+' succeeded']];
 $('kpis').innerHTML=kpis.map(([label,value,note])=>'<article>'+label+'<strong>'+value+'</strong><small>'+note+'</small></article>').join('');
 if(!t.n){$('charts').innerHTML='<p>No matching attempts. Reset filters or broaden the selection.</p>';$('table').innerHTML='';breakdown=[];return}
 $('charts').innerHTML=views[tab].map(([id,key],i)=>chart(g[id],id,key,i)).join('');
 const dim=[2,1,4,6,5][tab];
 const header=[names[dim],'Attempts','Successful','Failed','Flagged','Successful INR','Failure %','Flag %'];
 const rows=g[dim].filter(d=>d.n).map(d=>[d.name,d.n,d.ok,d.n-d.ok,d.flag,d.value,((d.n-d.ok)*100/d.n).toFixed(3),(100*d.flag/d.n).toFixed(3)]);
 $('table').innerHTML=table(header,rows);
 breakdown=[[...header,...active.map(([j])=>'Filter '+names[j])],...rows.map(r=>[...r,...active.map(([j,v])=>labels[j][v])])];
}
function download(){
 const csv=breakdown.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 a.download='PayPulse-'+viewNames[tab].replace(' ','-')+'.csv';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function resources(){
 const html=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;');
 const example=(title,source,result='')=>'<details><summary>'+title+'</summary><pre>'+html(source)+'</pre>'+result+'</details>';
 $('sql').innerHTML=meta.queries.map(([title,sql,head,rows])=>example(title,sql,'<div class="scroll">'+table(head,rows)+'</div>')).join('');
 $('python').innerHTML=meta.python.map((s,i)=>example(i?'Encode dashboard records':'Validate the dataset',s)).join('');
 $('tests').innerHTML=meta.tests.map(([x,y,s,d,p])=>'<article><b>χ² ('+d+') = '+s.toFixed(3)+'</b><h3>'+x.replaceAll('_',' ')+' × '+y.replaceAll('_',' ')+'</h3><strong>p = '+p.toFixed(3)+'</strong></article>').join('');
 const repo=document.querySelector('.git').href;
 const files=[['Complete project · ZIP',repo+'/archive/refs/heads/main.zip'],['Python pipeline',repo+'/blob/main/build.py'],['SQL queries',repo+'/blob/main/questions.sql'],...['network_type','hour_of_day','transaction_type','sender_bank','sender_state','segments','tests'].map(f=>[f.replaceAll('_',' ')+' · CSV','reports/'+f+'.csv'])];
 $('files').innerHTML=files.map(([name,url])=>'<a '+(url.startsWith('reports')?'download ':'')+'href="'+url+'">'+name[0].toUpperCase()+name.slice(1)+'<span>'+(url.startsWith('reports')?'↓':'↗')+'</span></a>').join('');
}
function start(){
 resources();
 if(size!==250000){$('scope').textContent='Data incomplete. Reload this page with all project files available.';$('export').disabled=true;return}
 hero(aggregate([]).groups[1]);
 for(const j of filters){
  const label=document.createElement('label');label.textContent=names[j];
  const select=document.createElement('select');select.id='f'+j;
  select.add(new Option('All',''));
  labels[j].forEach((v,i)=>select.add(new Option(v,i)));
  select.onchange=render;label.append(select);$('filters').append(label);
 }
 viewNames.forEach((name,i)=>{
  const button=document.createElement('button');button.textContent=name;button.setAttribute('aria-pressed',i===0);
  button.onclick=()=>{tab=i;for(const b of $('tabs').children)b.setAttribute('aria-pressed',b===button);render()};
  $('tabs').append(button);
 });
 $('reset').onclick=()=>{filters.forEach(i=>$('f'+i).value='');render()};
 $('export').onclick=download;
 $('theme').onclick=()=>{$('theme').textContent=document.body.classList.toggle('dark')?'☀':'☾'};
 $('menu').onclick=()=>$('menu').setAttribute('aria-expanded',$('links').classList.toggle('open'));
 $('links').onclick=()=>{$('links').classList.remove('open');$('menu').setAttribute('aria-expanded','false')};
 const tip=document.createElement('div');tip.hidden=true;tip.id='tip';document.body.append(tip);
 function show(e){
  const item=e.target.closest('[data-tip]');if(!item){tip.hidden=true;return}
  tip.textContent=item.dataset.tip;tip.hidden=false;
  const r=item.getBoundingClientRect();
  tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-8,r.left))+'px';
  tip.style.top=Math.max(5,r.top-tip.offsetHeight-4)+'px';
 }
 for(const event of ['pointerover','focusin','click'])$('charts').addEventListener(event,show);
 for(const event of ['pointerleave','focusout'])$('charts').addEventListener(event,()=>tip.hidden=true);
 window.addEventListener('scroll',()=>tip.hidden=true);
 render();
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const counter=document.querySelector('#kpis strong'),startTime=performance.now();
  function animate(now){
   if(!counter.isConnected)return;
   const fraction=Math.min(1,Math.max(0,(now-startTime)/700));
   counter.textContent=fmt(Math.round(250000*(1-(1-fraction)**3)));
   if(fraction<1)requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
 }
}
