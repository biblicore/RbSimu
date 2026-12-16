const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{WebSocketServer}=require('ws');
const page=fs.readFileSync(path.join(__dirname,'public/index.html')),rooms={};
const web=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});r.end(page)});
const send=(w,m)=>w&&w.readyState===1&&w.send(JSON.stringify(m));
const lobby=R=>R.p.forEach(p=>send(p.ws,{t:'lobby',code:R.code,me:p.id,players:R.p.map(x=>({id:x.id,name:x.name,ready:x.ready,leagues:x.leagues,on:!!x.ws}))}));
new WebSocketServer({server:web,maxPayload:16e6}).on('connection',ws=>{let R,P;ws.alive=true;ws.on('pong',()=>ws.alive=true);
 ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}if(!m)return;
  if(m.t==='create'||m.t==='join'){if(R)return;const name=String(m.name||'').replace(/[<>&"'`\\]/g,'').trim().slice(0,16)||'Jugador';
   let r=rooms[String(m.code||'').toUpperCase()];
   if(m.t==='create'){const code=crypto.randomBytes(3).toString('hex').toUpperCase();r=rooms[code]={code,p:[],s:null}}
   if(!r)return send(ws,{t:'error',msg:'Sala no encontrada'});
   let p=r.p.find(x=>x.key===m.key);
   if(!p){if(r.p.some(x=>x.name===name))return send(ws,{t:'error',msg:'Ese nombre ya está en la sala'});p={id:r.p.length,key:String(m.key),name,ready:false,leagues:[]};r.p.push(p)}
   R=r;P=p;p.ws=ws;lobby(R);if(R.s&&P.id)send(ws,{t:'state',s:R.s});if(R.q&&P.id)send(ws,R.q);return}
  if(!R)return;const host=P.id===0;
  if((m.t==='q'||m.t==='res')&&host){R.q=m.t==='q'?m:null;R.p.slice(1).forEach(p=>send(p.ws,m))}
  if(m.t==='vote'&&!host)send(R.p[0].ws,{...m,from:P.name});
  if(m.t==='ready'){P.ready=!P.ready;lobby(R)}
  if(m.t==='deal'&&host&&Array.isArray(m.keys)){const k=[...m.keys];for(let i=k.length-1;i>0;i--){const j=crypto.randomInt(i+1);[k[i],k[j]]=[k[j],k[i]]}
   R.p.forEach(p=>{p.leagues=[];p.ready=false});k.forEach((x,i)=>R.p[i%R.p.length].leagues.push(x));lobby(R)}
  if(m.t==='state'&&host){R.s=m.s;R.p.slice(1).forEach(p=>send(p.ws,{t:'state',s:m.s}))}
  if(m.t==='pick'&&!host&&P.leagues.includes(m.k))send(R.p[0].ws,m);
 });
 ws.on('close',()=>{if(P&&P.ws===ws){P.ws=null;lobby(R)}})});
setInterval(()=>Object.values(rooms).forEach(R=>{R.p.forEach(p=>{const w=p.ws;if(!w)return;if(!w.alive)return w.terminate();w.alive=false;w.ping()});
 if(R.p.some(p=>p.ws))R.idle=0;else if(++R.idle>720)delete rooms[R.code]}),30000);
web.listen(process.env.PORT||3000);
