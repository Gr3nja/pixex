const $=q=>document.querySelector(q),view=$('#view'),ctx=view.getContext('2d'),btn=$('#play'),time=$('#time'),note=$('#note'),bar=$('#bar'),blend=$('#blend'),prox=$('#prox'),save=$('#save');
const thumbs=[...document.querySelectorAll('.tile canvas')];
// サンプル画像（素材はお手本に必要な色を含むグラデーション）
{const g=thumbs[0].getContext('2d'),l=g.createLinearGradient(0,0,768,768);
[[0,'#0b1030'],[.3,'#1d2b53'],[.5,'#4b4a8e'],[.6,'#f08a3c'],[.75,'#ffc93c'],[1,'#fff0b0']].forEach(s=>l.addColorStop(...s));
g.fillStyle=l;g.fillRect(0,0,768,768);
const t=thumbs[1].getContext('2d');t.scale(3,3);t.fillStyle='#1d2b53';t.fillRect(0,0,256,256);
const dot=(x,y,r,c)=>{t.fillStyle=c;t.beginPath();t.arc(x,y,r,0,7);t.fill()};
dot(128,128,98,'#ffc93c');dot(94,104,15,'#201a30');dot(162,104,15,'#201a30');
t.strokeStyle='#201a30';t.lineWidth=14;t.lineCap='round';t.beginPath();t.arc(128,136,52,.4,2.74);t.stroke();t.setTransform(1,0,0,1,0,0)}

let job=0,raf=0,T=0,data=null;
function read(cv,N){const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(cv,0,0,N,N);return g.getImageData(0,0,N,N).data}
// 明るさを重視した色空間に変換（形がはっきり出る）
function feat(d){const f=new Float32Array(d.length/4*3);for(let i=0,j=0;i<d.length;i+=4,j+=3){const r=d[i],g=d[i+1],b=d[i+2],y=.299*r+.587*g+.114*b;f[j]=y*1.6;f[j+1]=(b-y)*.7;f[j+2]=(r-y)*.7}return f}

async function solve(){
  const id=++job;cancelAnimationFrame(raf);data=null;btn.disabled=time.disabled=save.disabled=true;note.textContent='計算中…';
  const N=+$('[name=res]:checked').value,M=N*N,A=read(thumbs[0],N),B=read(thumbs[1],N),a=feat(A),b=feat(B),w=(prox.value*128/N)**2;
  const cell=Math.max(2,Math.floor(768/N));view.width=view.height=N*cell;
  ctx.drawImage(thumbs[0],0,0,view.width,view.height);
  await new Promise(r=>setTimeout(r,30));if(id!==job)return;
  const cost=(s,p)=>{const i=s*3,j=p*3,y=a[i]-b[j],u=a[i+1]-b[j+1],v=a[i+2]-b[j+2],dx=s%N-p%N,dy=(s/N|0)-(p/N|0);return y*y+u*u+v*v+w*(dx*dx+dy*dy)};
  // まず明るさの順に対応させ、その後2つずつ交換して改善する
  const rank=f=>Array.from({length:M},(_,i)=>i).sort((i,j)=>f[i*3]-f[j*3]);
  const who=new Int32Array(M),c=new Float64Array(M);
  {const s=rank(a),t=rank(b);for(let i=0;i<M;i++)who[t[i]]=s[i]}
  for(let p=0;p<M;p++)c[p]=cost(who[p],p);
  const total=M*(N>256?250:400),chunk=100000;let last=0;
  for(let k=0;k<total;k+=chunk){
    if(performance.now()-last>60){bar.style.width=k/total*100+'%';note.textContent=`計算中 ${Math.round(k/total*100)}%`;
      await new Promise(requestAnimationFrame);if(id!==job)return;last=performance.now()}
    const R=Math.max(2,Math.round(N*Math.pow(2/N,k/total)));
    for(let n=0;n<chunk;n++){
      const p=Math.random()*M|0,x=p%N+(Math.random()*(2*R+1)|0)-R,y=(p/N|0)+(Math.random()*(2*R+1)|0)-R;
      if(x<0||y<0||x>=N||y>=N)continue;
      const q=y*N+x,cp=cost(who[q],p),cq=cost(who[p],q);
      if(cp+cq<c[p]+c[q]){const t=who[p];who[p]=who[q];who[q]=t;c[p]=cp;c[q]=cq}
    }
  }
  data={N,cell,A,B,who,delay:new Float32Array(M).map(()=>Math.random()*.35)};
  bar.style.width=0;note.textContent='';btn.disabled=time.disabled=save.disabled=false;
  draw(0);
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)draw(1);else animate(1);
}
function draw(t){
  T=t;time.value=t;
  if(!data)return;
  const {N,cell,A,B,who,delay}=data,S=N*cell,size=t>0&&t<1?cell+1:cell,max=S-size,k=+blend.value;
  const img=ctx.createImageData(S,S),buf=new Uint32Array(img.data.buffer);
  for(let p=0;p<N*N;p++){
    const s=who[p],sx=s%N,sy=s/N|0,dx=p%N-sx,dy=(p/N|0)-sy,u=Math.min(1,Math.max(0,(t-delay[p])/.65)),e=u*u*(3-2*u),bend=Math.sin(Math.PI*e)*.18;
    // 丸めは round（切り捨てだと誤差で1px ずれて線が出る）
    const x=Math.min(max,Math.max(0,Math.round((sx+dx*e-dy*bend)*cell))),y=Math.min(max,Math.max(0,Math.round((sy+dy*e+dx*bend)*cell)));
    const i=s*4,j=p*4,m=k*e;
    const col=(255<<24|(A[i+2]+(B[j+2]-A[i+2])*m)<<16|(A[i+1]+(B[j+1]-A[i+1])*m)<<8|(A[i]+(B[j]-A[i])*m))>>>0;
    for(let v=0;v<size;v++){const o=(y+v)*S+x;for(let h=0;h<size;h++)buf[o+h]=col}
  }
  ctx.putImageData(img,0,0);
}
function animate(dir){
  cancelAnimationFrame(raf);let last;
  const step=now=>{draw(Math.min(1,Math.max(0,T+dir*(now-(last??now))/5000)));last=now;if(dir>0?T<1:T>0)raf=requestAnimationFrame(step)};
  raf=requestAnimationFrame(step);
}
btn.onclick=()=>{if(T>=1)draw(0);animate(1)};
save.onclick=()=>view.toBlob(blob=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`pixel-rearrange-${view.width}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
time.oninput=()=>{cancelAnimationFrame(raf);draw(+time.value)};
blend.oninput=()=>{$('#blendv').textContent=Math.round(blend.value*100)+'%';draw(T)};
prox.onchange=solve;
document.querySelectorAll('[name=res]').forEach(r=>r.onchange=solve);
document.querySelectorAll('.tile input').forEach((el,i)=>el.onchange=async()=>{
  if(!el.files[0])return;
  try{
    const im=await createImageBitmap(el.files[0]),s=Math.min(im.width,im.height),g=thumbs[i].getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,768,768);g.imageSmoothingQuality='high';
    g.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,768,768);el.value='';solve();
  }catch{note.textContent='JPEGかPNGを選んでください'}
});
solve();
