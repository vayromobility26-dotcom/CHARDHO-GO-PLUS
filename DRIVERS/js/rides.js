const S={get:(k,d)=>{try{const v=localStorage.getItem('cg_'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem('cg_'+k,JSON.stringify(v))}catch(e){}}};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function toast(m){const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2600)}
function guard(){if(!S.get('session'))location.href='../login/index.html'}
function money(n){return '\u20b9'+Number(n).toLocaleString('en-IN')}
function notify(m){const l=S.get('notes',[]);l.unshift(m);S.set('notes',l.slice(0,20));paintNotes()}
function paintNotes(){const l=S.get('notes',['Welcome to CHARDHO GO+ Driver!','Complete KYC to start earning.']);const u=$('#nlist');if(u)u.innerHTML=l.map(x=>'<li>'+x+'</li>').join('');const c=$('#ncount');if(c)c.textContent=l.length}
function shell(){guard();paintNotes();
$('#bell').onclick=()=>$('#npanel').classList.toggle('show');
$('#sosBtn').onclick=()=>$('#sosModal').classList.add('show');
$('#sosClose').onclick=()=>$('#sosModal').classList.remove('show');
$('#sosSend').onclick=()=>{$('#sosModal').classList.remove('show');notify('SOS alert sent to support & emergency contact');toast('SOS sent. Help is on the way.')};
const sw=$('#online');if(sw){const paint=()=>{const on=S.get('online',false);sw.classList.toggle('on',on);$('#onlbl').textContent=on?'Online':'Offline';return on};paint();sw.onclick=()=>{const kyc=S.get('kyc','Pending');if(kyc!=='Verified'&&!S.get('online',false)){toast('KYC is '+kyc+' (demo allows going online)')}S.set('online',!S.get('online',false));paint();document.dispatchEvent(new Event('statuschange'))}}}
const HIST_SEED=[{id:'R1001',from:'Hindupur Bus Stand',to:'Lepakshi Temple',fare:420,date:'Today',rating:5,review:'Smooth ride, polite driver.'},{id:'R1000',from:'Dharmavaram',to:'Puttaparthi',fare:780,date:'Yesterday',rating:4,review:'On time.'}];
function history(){return S.get('history',HIST_SEED)}
document.addEventListener("DOMContentLoaded",()=>{shell();let tab='act';const steps=['Head to pickup','Verify customer OTP','Ride in progress','Complete'];
function act(){const a=S.get('active');if(!a)return '<div class="card"><p>No active ride. <a href="../dashboard/index.html" style="color:var(--brand);font-weight:600">Go online</a> to receive requests.</p></div>';
const bt=['Arrived at pickup','','Complete ride'],i=a.step;
let c='<div class="card"><div class="row"><h3>Ride '+a.id+'</h3><span class="badge">'+money(a.fare)+'</span></div><div class="route" style="color:var(--muted)">\ud83d\udccd '+a.from+'<br>\ud83c\udfc1 '+a.to+' \u00b7 '+a.km+' km</div><div class="stepper">'+[0,1,2,3].map(n=>'<i class="'+(n<=i?'on':'')+'"></i>').join('')+'</div><p><b>'+steps[i]+'</b></p><br>';
if(i===0)c+='<button class="btn full" id="go">Arrived at pickup</button>';
if(i===1)c+='<label>Ask customer for 4-digit OTP <small>(demo: '+a.otp+')</small><input id="otp" maxlength="4" inputmode="numeric"></label><button class="btn full" id="go">Verify &amp; start ride</button>';
if(i===2)c+='<button class="btn ok full" id="go">Complete ride</button>';
return c+'<br><button class="btn ghost full" id="cancel" style="margin-top:10px">Cancel ride</button></div>'}
function his(){return '<div class="card tbl">'+history().map(x=>'<div><span><b>'+x.from+' \u2192 '+x.to+'</b><br><small>'+x.id+' \u00b7 '+x.date+'</small></span><b>'+money(x.fare)+'</b></div>').join('')+'</div>'}
function rev(){const h=history();return '<div class="card"><h3>Average '+(h.reduce((a,b)=>a+b.rating,0)/(h.length||1)).toFixed(1)+' \u2605 from '+h.length+' rides</h3><div class="tbl">'+h.map(x=>'<div><span>'+'\u2605'.repeat(x.rating)+' '+x.review+'</span><small>'+x.date+'</small></div>').join('')+'</div></div>'}
function paint(){$('#v').innerHTML={act,his,rev}[tab]();const g=$('#go'),a=S.get('active');
if(g)g.onclick=()=>{if(a.step===1&&$('#otp').value!==a.otp){toast('Wrong OTP');return}
if(a.step===2){const h=history();h.unshift({id:a.id,from:a.from,to:a.to,fare:a.fare,date:'Today',rating:5,review:'Great ride!'});S.set('history',h);S.set('wallet',S.get('wallet',1250)+a.fare);S.set('active',null);notify('Ride '+a.id+' completed. '+money(a.fare)+' added to wallet');toast('Ride completed \u2713');paint();return}
a.step++;S.set('active',a);paint()};
const c=$('#cancel');if(c)c.onclick=()=>{S.set('active',null);notify('Ride cancelled');paint()}}
$$('.tabs button').forEach(b=>b.onclick=()=>{$$('.tabs button').forEach(x=>x.classList.remove('on'));b.classList.add('on');tab=b.dataset.t;paint()});paint();});