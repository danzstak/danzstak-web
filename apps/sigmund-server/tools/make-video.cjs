// Makes the Seven Judges video on this laptop: Edge without a window draws and packs it. Only this folder and ../flyer are read; the result lands here.
const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), os = require("node:os"), { spawn } = require("node:child_process");
const here = __dirname, flyer = path.join(here, "..", "flyer"), files = { "/video.js": [path.join(here, "sigmund-video.js"), "text/javascript"], "/art.png": [path.join(flyer, "art.png"), "image/png"], "/logo.png": [path.join(flyer, "danzstak-logo.png"), "image/png"], "/anton.woff2": [path.join(flyer, "anton.woff2"), "font/woff2"] };
// node make-video.cjs <path of Edge> <seconds the band asked for>
const seconds = Number(process.argv[3]); if (!Number.isInteger(seconds) || seconds < 5 || seconds > 90) { console.log("How long, in seconds (5 to 90)?"); process.exit(1); }
const page = `<!doctype html><script src="/video.js"></script><script>const SECONDS=${seconds};(async()=>{const t0=Date.now(),tell=(p,b)=>fetch(p,{method:"POST",body:b});try{
const face=new FontFace("Anton","url(/anton.woff2)");await face.load();document.fonts.add(face);
const pic=async u=>createImageBitmap(await(await fetch(u)).blob()),art=await pic("/art.png"),logo=await pic("/logo.png"),k=art.width/2184,part=(x,y,w,h,...clear)=>{const c=new OffscreenCanvas(Math.round(w*k),Math.round(h*k)),g=c.getContext("2d");g.drawImage(art,-x*k,-y*k);for(const[a,b,d,e]of clear)g.clearRect((a-x)*k,(b-y)*k,d*k,e*k);return c;},mark=part(0,0,2184,560,[870,462,490,98]),scene=part(320,470,1600,1200,[320,470,520,90],[1370,470,550,100]);
const all={facts:{title:"Seven Judges",when:"February 2027",label:"Sleeping Dragon Records"},look:{ground:"#000000",ink:"#f4eee2",accent:"#ff5a1f"},art:{mark,scene,logo},face:"Anton",seconds:SECONDS};
const c=new OffscreenCanvas(1080,1920),g=c.getContext("2d");for(const s of [2,4,9].map(n=>n*SECONDS/10)){danzstakVideo.draw(g,s,all);await tell("/still"+Math.round(s*10/SECONDS),await c.convertToBlob({type:"image/jpeg",quality:.9}));}
const got=await danzstakVideo.make(all);await tell("/video",got.bytes);await tell("/done","OK "+got.codec+" "+got.bytes.length+" bytes in "+(Date.now()-t0)+" ms");}catch(e){await tell("/done","FAILED "+e.name+" "+e.message);}})()</script>`;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sigmund-video-")); let edge;
const server = http.createServer((req, res) => {
  if (req.method === "POST") { const parts = []; req.on("data", d => parts.push(d)); req.on("end", () => { const body = Buffer.concat(parts); res.end(); if (req.url === "/video") fs.writeFileSync(path.join(here, "seven-judges.mp4"), body); else if (/^\/still\d$/.test(req.url)) fs.writeFileSync(path.join(here, req.url.slice(1) + ".jpg"), body); else { console.log(String(body)); end(); } }); return; }
  if (files[req.url]) { res.writeHead(200, { "Content-Type": files[req.url][1] }); fs.createReadStream(files[req.url][0]).pipe(res); return; }
  res.writeHead(200, { "Content-Type": "text/html" }); res.end(page);
});
const end = () => { edge.on("exit", () => { try { fs.rmSync(temp, { recursive: true, force: true }); } catch {} process.exit(); }); edge.kill(); setTimeout(() => process.exit(), 3000); };
server.listen(0, "127.0.0.1", () => { edge = spawn(process.argv[2], ["--headless=new", "--no-first-run", `--user-data-dir=${temp}`, ...process.argv.slice(4), `http://127.0.0.1:${server.address().port}/`], { stdio: "ignore" }); setTimeout(() => { console.log("TOO SLOW"); end(); }, 100000); });
