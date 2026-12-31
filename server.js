const http=require('http');
const targets=['https://adi-panjoko.my.id/','https://api.adi-panjoko.my.id/health'];
let cache=null,cacheTs=0,sent=0,day='';
async function checks(){
  if(cache&&Date.now()-cacheTs<60000)return cache;
  const out=[];
  for(const url of targets){
    const t=Date.now();
    try{
      const r=await fetch(url,{headers:{'user-agent':'panjoko-status-sg/1.0',range:'bytes=0-511'},signal:AbortSignal.timeout(10000)});
      await r.arrayBuffer();
      out.push({url,ok:r.status<500,status:r.status,ms:Date.now()-t});
    }catch(e){out.push({url,ok:false,error:e.name,ms:Date.now()-t});}
  }
  cache=out;cacheTs=Date.now();return out;
}
http.createServer(async(req,res)=>{
  const today=new Date().toISOString().slice(0,10);
  if(day!==today){day=today;sent=0;}
  let code=200,type='application/json',body='';
  const path=req.url.split('?')[0];
  if(path==='/health')body=JSON.stringify({ok:true,pos:'render-sin',ts:new Date().toISOString()});
  else if(path==='/cek')body=JSON.stringify({pos:'render-sin',results:await checks()});
  else if(path==='/'){
    type='text/html; charset=utf-8';
    const rows=(await checks()).map(r=>`<li>${r.ok?'HIDUP':'MATI'} - ${r.url} (${r.status||r.error}, ${r.ms} ms)</li>`).join('');
    body=`<!doctype html><meta charset=utf-8><title>Status Panjoko</title><body style="font-family:sans-serif;background:#0b1220;color:#e8eef7;padding:24px"><h1>Status Panjoko</h1><ul>${rows}</ul><p>Pos status Singapura. Hasil di-cache 60 detik.</p>`;
  }else{code=404;body='{"error":"not_found"}';}
  if(sent>100*1024*1024){code=429;type='application/json';body='{"error":"daily_cap"}';}
  sent+=Buffer.byteLength(body)+200;
  res.writeHead(code,{'content-type':type,'content-length':Buffer.byteLength(body),'cache-control':'public, max-age=60'});
  res.end(body);
}).listen(process.env.PORT||10000,'0.0.0.0');
