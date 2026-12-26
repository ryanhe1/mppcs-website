'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname, DATA = process.env.DATA_DIR || path.join(ROOT,'data');
fs.mkdirSync(DATA,{recursive:true});
const DB = path.join(DATA,'store.json');
const indexFile = path.join(ROOT,'public','index.html');
const assetNames = ['logo-light','logo-dark','hero-white','promo-purple'];
for (const file of [indexFile,...assetNames.map(n=>path.join(ROOT,'public','assets',n+'.webp'))]) { if (!fs.existsSync(file)) { console.error('Missing website file: '+file+' — upload the entire public folder to GitHub.'); process.exit(1); } }
const seed = JSON.parse(fs.readFileSync(path.join(ROOT,'seed.json'),'utf8'));
if (!fs.existsSync(DB)) fs.writeFileSync(DB,JSON.stringify({products: process.env.DEMO_PRODUCTS==='0'?[]:seed, inquiries:[]},null,2),{mode:0o600});
let password = process.env.ADMIN_PASSWORD;
if (!password) { const p = path.join(DATA,'admin-password'); if(!fs.existsSync(p)) fs.writeFileSync(p,crypto.randomBytes(16).toString('hex'),{mode:0o600}); password=fs.readFileSync(p,'utf8').trim(); console.log('Local admin password:',password); }
const sessions = new Map(), failures = new Map();
const read = () => JSON.parse(fs.readFileSync(DB,'utf8'));
const save = d => {const temp=DB+'.tmp';fs.writeFileSync(temp,JSON.stringify(d,null,2),{mode:0o600});fs.renameSync(temp,DB);};
const clean = (v,max=1000) => String(v??'').trim().slice(0,max);
function listing(raw){let u;try{u=new URL(raw)}catch{throw new Error('Paste a valid Facebook Marketplace item URL.')}if(u.protocol!=='https:'||u.username||u.password||!['facebook.com','www.facebook.com','m.facebook.com','web.facebook.com','fb.com','www.fb.com'].includes(u.hostname))throw new Error('Use an HTTPS Facebook Marketplace item URL.');const m=u.pathname.match(/^\/marketplace\/item\/(\d+)\/?$/);if(!m)throw new Error('Open the individual Marketplace listing and copy its full /marketplace/item/ link.');return {sourceId:m[1],sourceUrl:'https://www.facebook.com/marketplace/item/'+m[1]+'/'};}
function image(v){v=clean(v,5000000);if(!v)return '';if(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)&&v.length<=4500000)return v;try{const u=new URL(v);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}throw new Error('Use a JPG, PNG or WebP photo, or an HTTPS image URL.');}
function fields(b,old={}){const x={...old};for(const [k,n] of Object.entries({title:120,cpu:100,gpu:100,ram:100,storage:100,description:3000,category:50,condition:60,status:30}))if(k in b)x[k]=clean(b[k],n);if('price' in b){if(b.price===''||b.price===null)x.price=null;else{const p=Number(b.price);if(!Number.isFinite(p)||p<0||p>100000)throw new Error('Enter a valid CAD price.');x.price=Math.round(p*100)/100;}}if('image' in b)x.image=image(b.image);if(!x.title)throw new Error('Title is required.');if(!['Gaming','Workstation','Budget'].includes(x.category))x.category='Gaming';if(!['Available','Sold out','Draft'].includes(x.status))throw new Error('Invalid status.');return x;}
const json=(res,status,obj,extra={})=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...extra});res.end(JSON.stringify(obj));};
const body=async req=>{let chunks=[],n=0;for await(const c of req){n+=c.length;if(n>5500000)throw new Error('Upload too large.');chunks.push(c)}return JSON.parse(Buffer.concat(chunks).toString()||'{}');};
const token=req=>(req.headers.cookie||'').match(/(?:^|;\s*)mppcs_session=([^;]+)/)?.[1];
const admin=req=>{const t=token(req);return !!t&&(sessions.get(t)||0)>Date.now();};
const publicProduct=({sourceId,...p})=>p;
const secureCookie=process.env.SECURE_COOKIE==='1'?'; Secure':'';
const app=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','DENY');
  try{const url=new URL(req.url,'http://localhost'), p=url.pathname,m=req.method;
  if(p.startsWith('/api/')){
    if(!['GET','HEAD'].includes(m)&&req.headers.origin){const origin=new URL(req.headers.origin);if(origin.host!==req.headers.host)return json(res,403,{error:'Cross-site request blocked.'});}
    if(p==='/api/products'&&m==='GET')return json(res,200,read().products.filter(x=>x.status!=='Draft').map(publicProduct));
    if(p==='/api/session'&&m==='GET')return json(res,200,{admin:admin(req)});
    if(p==='/api/login'&&m==='POST'){const ip=req.socket.remoteAddress;const f=failures.get(ip)||{n:0,t:Date.now()};if(Date.now()-f.t>600000){f.n=0;f.t=Date.now()}if(f.n>=10)return json(res,429,{error:'Too many attempts. Try again in 10 minutes.'});const b=await body(req), a=crypto.createHash('sha256').update(String(b.password||'')).digest(), z=crypto.createHash('sha256').update(password).digest();if(!crypto.timingSafeEqual(a,z)){f.n++;failures.set(ip,f);return json(res,401,{error:'Incorrect password.'})}failures.delete(ip);const t=crypto.randomBytes(32).toString('hex');sessions.set(t,Date.now()+86400000);return json(res,200,{ok:true},{'Set-Cookie':`mppcs_session=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${secureCookie}`});}
    if(p==='/api/logout'&&m==='POST'){sessions.delete(token(req));return json(res,200,{ok:true},{'Set-Cookie':`mppcs_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureCookie}`});}
    if(p==='/api/inquiries'&&m==='POST'){const b=await body(req), name=clean(b.name,120),email=clean(b.email,200),message=clean(b.message,3000);if(!name||!/^\S+@\S+\.\S+$/.test(email)||!message)throw new Error('Enter your name, valid email and message.');if(b.website)return json(res,200,{ok:true});const d=read();const items=Array.isArray(b.items)?b.items.slice(0,20).map(i=>clean(i,100)).filter(i=>d.products.some(x=>x.id===i&&x.status==='Available')):[];d.inquiries.unshift({id:crypto.randomUUID(),name,email,message,items:items.map(id=>{const x=d.products.find(p=>p.id===id);return {id,title:x.title,price:x.price}}),createdAt:new Date().toISOString()});save(d);return json(res,201,{ok:true});}
    if(!p.startsWith('/api/admin/'))return json(res,404,{error:'Not found.'});if(!admin(req))return json(res,401,{error:'Sign in as admin.'});
    if(p==='/api/admin/products'&&m==='GET')return json(res,200,read().products);
    if(p==='/api/admin/inquiries'&&m==='GET')return json(res,200,read().inquiries);
    if(p==='/api/admin/import'&&m==='POST'){const b=await body(req), source=listing(b.url),d=read();let existing=d.products.find(x=>x.sourceId===source.sourceId);if(existing)return json(res,200,existing);const id='fb-'+source.sourceId;const x={id,...source,title:'Marketplace PC · '+source.sourceId.slice(-6),price:null,cpu:'',gpu:'',ram:'',storage:'',description:'Contact us for current specifications, pricing and availability, or view the original listing.',category:'Gaming',condition:'Confirm with seller',status:'Draft',image:'',demo:false};d.products.unshift(x);save(d);return json(res,201,x);}
    if(p==='/api/admin/products'&&m==='POST'){const b=await body(req),d=read(),x=fields(b,{id:'pc-'+crypto.randomUUID().slice(0,12),title:'New PC',price:null,cpu:'',gpu:'',ram:'',storage:'',description:'',category:'Gaming',condition:'Refurbished',status:'Draft',image:'',demo:false});d.products.unshift(x);save(d);return json(res,201,x);}
    const match=p.match(/^\/api\/admin\/products\/([a-zA-Z0-9-]+)$/);if(match&&['PUT','DELETE'].includes(m)){const d=read(),i=d.products.findIndex(x=>x.id===match[1]);if(i<0)return json(res,404,{error:'Product not found.'});if(m==='DELETE'){d.products.splice(i,1);save(d);return json(res,200,{ok:true})}const b=await body(req);d.products[i]=fields(b,d.products[i]);save(d);return json(res,200,d.products[i]);}
    return json(res,404,{error:'Not found.'});
  }
  if(m!=='GET'&&m!=='HEAD')return json(res,405,{error:'Method not allowed.'});
  if(/^\/assets\/(logo-light|logo-dark|hero-white|promo-purple)\.webp$/.test(p)){const file=path.join(ROOT,'public',p.slice(1));const content=fs.readFileSync(file);res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'public, max-age=3600','Content-Length':content.length});return res.end(m==='HEAD'?undefined:content);}
  if(p==='/favicon.ico'){res.writeHead(204);return res.end();}
  const content=fs.readFileSync(indexFile);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','Content-Length':content.length});return res.end(m==='HEAD'?undefined:content);
  }catch(e){if(res.headersSent){if(!res.writableEnded)res.destroy();return;}if(e.code && ['ENOENT','EACCES','EIO'].includes(e.code)){console.error('File error:',e.message);return json(res,500,{error:'Server file unavailable.'});}return json(res,400,{error:e instanceof SyntaxError?'Invalid request.':e.message||'Request failed.'});}
});
app.listen(PORT,()=>console.log(`MPPCs is running at http://localhost:${PORT}`));
