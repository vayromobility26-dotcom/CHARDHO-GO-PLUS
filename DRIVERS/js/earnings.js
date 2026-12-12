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
document.addEventListener("DOMContentLoaded",()=>{shell();const paint=()=>{$('#bal').textContent=money(S.get('wallet',1250));const h=history();
$('#tx').innerHTML=(S.get('tx',[]).map(t=>'<div><span>'+t.n+'</span><b style="color:var(--bad)">-'+money(t.a)+'</b></div>').join(''))+h.map(x=>'<div><span>Ride '+x.id+' \u00b7 '+x.date+'</span><b style="color:var(--ok)">+'+money(x.fare)+'</b></div>').join('')};
const wk=[820,1100,640,1380,950,1620,Math.max(300,history().reduce((a,b)=>a+b.fare,0))],dn=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],m=Math.max(...wk);
$('#bars').innerHTML=wk.map((v,i)=>'<div style="height:'+(v/m*100)+'%" title="'+money(v)+'"><span>'+dn[i]+'</span></div>').join('');
$('#wd').onclick=()=>{const a=Number(prompt('Amount to withdraw (\u20b9)'));const b=S.get('wallet',1250);if(!a||a<100||a>b){toast('Enter an amount between \u20b9100 and '+money(b));return}S.set('wallet',b-a);const t=S.get('tx',[]);t.unshift({n:'Withdrawal to bank',a});S.set('tx',t);notify('Withdrawal of '+money(a)+' initiated');paint();toast('Withdrawal requested')};paint();});s