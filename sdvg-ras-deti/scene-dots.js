// Геометрия в координатах иллюстрации. Лица и руки остаются неподвижны.
(() => {
  const root = document.querySelector('.neurodev-hero_scene[data-scene]');
  if (!root) return;
  const canvas = root.querySelector('.neurodev-hero_dots');
  const c = canvas?.getContext('2d');
  if (!c) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2*Math.PI, loop = 7.6;
  const clamp = x => Math.min(1,Math.max(0,x));
  const smooth = x => clamp(x)**2*(3-2*clamp(x));
  const fract = x => x-Math.floor(x);
  const rand = n => fract(Math.sin(n*73.37+21)*54672.43);
  const style = getComputedStyle(root);
  const ink = ['light','rim','tint','shadow'].map(key => style.getPropertyValue('--bubble-' + key).trim());
  let mobile=false, scale=1, visible=false, frame=0, last=0, time=2.5;
  function dot(x,y,r,color,alpha){
    c.globalAlpha=clamp(alpha);c.fillStyle=ink[color];
    c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  // Блики скользят по плёнке. При касании нижняя кромка рвётся первой.
  function film(x,y,r,t,seed,alpha=1,pop=0,squeeze=0) {
    if(alpha<=0 || r<1)return;
    const s=mobile?1.35:1;
    const size=(seed===1?3.8:seed===4?3.4:3.1)*s*clamp(r/21);
    const total=Math.round(tau*(seed===1?90:seed===3?33:seed===4?43:seed===5?25:r)/((seed===1?3.8:3.25)*s*3.65));
    const phase=seed*.39+.13*Math.sin(t*tau/loop);
    const wobble=.013*Math.sin(t*tau*3/loop+seed)+squeeze;
    function bead(angle,dist,rad,tone,a,k){
      const jitter=rand(k+seed*83);
      const life=clamp((pop-.20*(1-Math.sin(angle)))*1.65);
      const drift=life*(.32+.68*jitter)*r;
      const xx=x+Math.cos(angle)*(dist*(1+wobble)+drift)+life*(jitter-.5)*24;
      const yy=y+Math.sin(angle)*(dist*(1-wobble)+drift*.66)+life*life*25;
      dot(xx,yy,rad*(1-.45*life),tone,alpha*a*(1-smooth(life*life))*(1-smooth((pop-.8)*5)));
    }
    for(let j=0;j<total;j++){
      const a=tau*j/total+phase;
      bead(a,r,size*(.8+.25*rand(j)),Math.cos(a-.3)>.45?2:1,.77+.21*Math.sin(a*2+t),j);
    }
    for(const [start,len,offset,tone] of [[3.61,.82,.85,0],[.15,1.05,.86,2],[.5,.55,.73,1]]){
      if(seed>4 && offset<.8)continue;
      const count=Math.max(2,Math.round(total*len/tau));
      for(let j=0;j<count;j++){
        const a=start+.18*Math.sin(t*tau/loop+seed)+len*j/count;
        bead(a,r*offset,size*(.7+.24*Math.sin(j/count*Math.PI)),tone,.96,j+43);
      }
    }
  }
  function draw(t) {
    c.clearRect(0,0,1862,845);
    const u=t%loop;
    // Плёнка на кольце растягивается, отделяется, чуть поднимается и касается пальца.
    if(u<4.96) {
      const grow=smooth(u/1.25), drift=smooth((u-1.04)/3.15);
      const r=7+grow*73+drift*12;
      const x=661+grow*82+drift*147;
      const y=406-15*grow-35*Math.sin(Math.PI*drift)+drift*7;
      film(x,y,r,u,1,smooth(u/.45),clamp((u-4.23)/.73),-.23*(1-grow));
    }
    // Струйка маленьких пузырей уходит вверх между профилями.
    for(const [start,r,a,b,h,id] of [[3.07,33,768,1065,85,3],[4.28,43,718,870,62,4],[5.49,25,714,728,108,5]]){
      const age=(t-start+loop)%loop;
      const v=age/6.9;
      if(v>=1)continue;
      const fill=smooth(age/.65);
      const x=664+fill*r+(a-664-r)*(1-(1-v)**3)+(b-a)*v*v+13*Math.sin(v*tau)*fill;
      const y=406-(406-h)*(1-(1-v)**1.35);
      film(x,y,r*fill,age,id,smooth(age/.32)*(1-smooth((v-.81)/.19)),0,-.15*(1-fill));
    }
    // Два дальних блика в просвете над руками.
    for(const [x,y,r,k] of [[1057,253,25,6],[638,110,15,7]]){
      const a=tau*u/loop+k;
      film(x+13*Math.sin(a),y+21*Math.cos(a),r,u,k,.56);
    }
    c.globalAlpha=1;
  }
  function resize(){
    const w=root.clientWidth;
    if(!w)return;
    mobile=w<400;
    scale=2*w/1862;
    canvas.width=Math.round(1862*scale);canvas.height=Math.round(845*scale);
    c.setTransform(scale,0,0,scale,0,0);
    draw(reduce.matches?2.65:time);
  }
  function animate(now){
    if(now-last>=1000/40){time+=Math.min(.06,(now-last)/1000);last=now;draw(time)}
    frame=requestAnimationFrame(animate);
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(reduce.matches){draw(2.65);return}
    if(visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(animate)}
  }
  resize(); new ResizeObserver(resize).observe(root);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(root);
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener('change',sync);
})();
