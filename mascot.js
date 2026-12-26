(() => {
  const panel=document.querySelector('.scene');
  const view=panel.querySelector('.scene-view');
  const canvas=view.querySelector('canvas'),ball=view.querySelector('.fallback-ball');
  const track=panel.querySelector('.film-progress span');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const pi=Math.PI;
  const duration=5.28, R=.565, width=15.45, height=7.92, center=5.295;
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>(t=clamp(t),t*t*(3-2*t));
  const mix=(a,b,t)=>a+(b-a)*t;
  // Each landing includes the contact height, launch delay, and how far the next leap rises.
  const path=[
    [-1.34,R,0,.29,2.38,-1],
    [.46,4.04+R,1.11,1.44,1.39,0],
    [3.917,4.075+R,2.14,2.46,1.05,1],
    [6.35,2.916+R,3.10,3.38,.79,2],
    [8.11,2.916+R,3.90,4.17,.98,2],
    [10.051,3.604,4.91,duration,0,3]
  ];
  function pose(t) {
    let n=0;
    while(n<path.length-1 && t>=path[n+1][2])n++;
    const [x0,y0,arrive,leave,h,key]=path[n];
    const next=path[n+1];
    let x=x0,y=y0,squash=1,angle=0,pressure=0;
    if(next && t>leave){
      const k=(t-leave)/(next[2]-leave);
      x=mix(x0,next[0],k);
      y=mix(y0-.19,next[1],k)+4*h*k*(1-k);
      squash=1+.168*Math.sin(pi*2*k)-.32*(1-k)**14+.092*k**7;
      angle=-.31*Math.sin(pi*2*k);
    }else{
      const k=clamp((t-arrive)/(leave-arrive));
      const hit=n===0?0:Math.sin(pi*Math.pow(clamp(k*1.38),.62))**2;
      const push=next?ease((k-.55)/.45):0;
      pressure=hit*.155;
      squash=1-.31*hit-.32*push+.091*(1-k)**14;
      y+=R*(squash-1)-pressure;
      if(!n)x-=.40*(1-ease(k));
      if(!next)y+=.106*Math.sin(pi*clamp((k-.48)/.52));
    }
    const size=1-.169*ease((t-4.37)/.54);
    const face=curious&&t===duration?1:1-ease((t-4.68)/.49);
    const blink=Math.min(1,.07+Math.abs(t-1.28)*21,.064+Math.abs(t-4.01)*21);
    return {x,y,squash,angle,pressure,key,size,face,blink,t};
  }
  
  let curious=false;
  function stage(){
    const T=window.THREE;
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.setClearColor(0,0);
    renderer.outputColorSpace=T.SRGBColorSpace;
    const scene=new T.Scene();
    const camera=new T.OrthographicCamera(-width/2,width/2,height/2,-height/2,.01,90);
    camera.position.set(center-1.44,6.12,26);
    camera.lookAt(center,3.13,.14);
    camera.updateMatrixWorld();
    const mat=(color,roughness=.55,metalness=.04)=>new T.MeshStandardMaterial({color,roughness,metalness,envMapIntensity:metalness>.45?.87:.5});
    const basic=color=>new T.MeshBasicMaterial({color});
    function mesh(geo,material,parent=scene,x=0,y=0,z=0) {
      const obj=new T.Mesh(geo,material);
      obj.position.set(x,y,z);
      parent.add(obj);
      return obj;
    }
    const light=(color,intensity,x,y,z)=>{
      const sun=new T.DirectionalLight(color,intensity);
      sun.position.set(x,y,z);
      scene.add(sun);
    };
    scene.add(new T.HemisphereLight(0xfffcf8,0x8992ac,.96));
    light(0xfffaf4,1.83,-6,9,-4);
    light(0xdce9ff,.84,6,6,5);
    light(0xfafcff,.16,-1,3,7);
    function texture(w,h,paint) {
      const c=document.createElement('canvas');
      c.width=w;c.height=h;
      paint(c.getContext('2d'),w,h);
      const tex=new T.CanvasTexture(c);
      tex.colorSpace=T.SRGBColorSpace;
      tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      return tex;
    }
    // A soft studio, with two long windows reflected in the aluminium.
    const environment=texture(512,256,(c,w,h)=>{
      c.fillStyle='#565865'; c.fillRect(0,0,w,h);
      for(const [x,y,a,b,color] of [[0,0,512,90,'#e4e5e9'],[0,95,512,43,'#161820'],[0,145,512,109,'#a4a7b3'],[32,45,95,85,'#ffffff'],[146,52,21,79,'#ffffff'],[215,35,102,93,'#fff'],[390,0,43,199,'#f9fcff']]){
        c.fillStyle=color;c.fillRect(x,y,a,b);
      }
    });
    environment.mapping=T.EquirectangularReflectionMapping;
    const envGenerator=new T.PMREMGenerator(renderer);
    scene.environment=envGenerator.fromEquirectangular(environment).texture;
    environment.dispose();envGenerator.dispose();
    const plane=(parent,w,d,y,material,x=0,z=0)=>{
      const m=mesh(new T.PlaneGeometry(w,d),material,parent,x,y,z);
      m.rotation.x=-pi/2;
      return m;
    };
    function shadow(parent,w,d,y,softness,opacity,x=0,z=0,round=.08) {
      const tex=texture(256,256,(c)=>{
        const m=softness*2.35;
        c.fillStyle='#0c1527';
        c.filter='blur('+softness+'px)';
        c.beginPath();c.roundRect(m,m,256-2*m,256-2*m,round*(256-2*m));c.fill();
      });
      const scale=256/(256-4.7*softness);
      return plane(parent,w*scale,d*scale,y,new T.MeshBasicMaterial({map:tex,transparent:true,opacity,depthWrite:false}),x,z);
    }

    const ink=new T.MeshPhysicalMaterial({
      color:0x101216,metalness:.49,roughness:.31,clearcoat:.37,clearcoatRoughness:.35,envMapIntensity:.35
    });
    const types=[];
    function solid(shape,x,span) {
      const group=new T.Group();
      group.position.x=x;
      const geom=new T.ExtrudeGeometry(shape,{depth:.665,bevelSegments:8,bevelSize:.054,bevelThickness:.063,steps:1,curveSegments:26});
      const obj=mesh(geom,ink,group,0,.052,-.30);
      scene.add(group);
      shadow(scene,span+.25,2.52,-.043,26,.17,x+span/2+.24,-.39,.4);
      shadow(scene,span+.1,.9,-.041,12,.38,x+span/2,0,.3);
      types.push(group);
      return obj;
    }
    const k=new T.Shape();
    const p=[[.05,0],[.82,0],[.82,1.26],[1.22,1.74],[2.24,0],[3.17,0],[1.775,2.396],[3.08,3.935],[2.19,3.935],[.82,2.24],[.82,3.935],[.05,3.935]];
    p.forEach(([x,y],j)=>{
      const move=([u,v])=>[x+(u-x)*.052/Math.hypot(x-u,y-v),y+(v-y)*.052/Math.hypot(x-u,y-v)];
      const a=move(p[(j+p.length-1)%p.length]);
      if(j)k.lineTo(...a);else k.moveTo(...a);
      k.quadraticCurveTo(x,y,...move(p[(j+1)%p.length]));
    });
    k.closePath();
    solid(k,0,3.11);
    const stem=new T.Shape();
    stem.moveTo(0,0);stem.lineTo(.714,0);stem.lineTo(.714,2.68);stem.lineTo(0,2.68);stem.closePath();
    solid(stem,3.56,.714);
    const dot=mesh(new T.SphereGeometry(.456,64,40),ink,types[1],.357,3.604,.075);
    const m=new T.Shape();
    m.moveTo(0,0);
    m.lineTo(0,2.68);m.lineTo(.69,2.68);m.lineTo(.69,2.373);
    m.bezierCurveTo(.876,2.655,1.123,2.805,1.5,2.805);
    m.bezierCurveTo(1.91,2.805,2.18,2.657,2.332,2.316);
    m.bezierCurveTo(2.534,2.615,2.824,2.805,3.237,2.805);
    m.bezierCurveTo(3.92,2.805,4.234,2.395,4.234,1.61);
    m.lineTo(4.234,0);m.lineTo(3.535,0);m.lineTo(3.535,1.59);
    m.bezierCurveTo(3.535,1.965,3.388,2.158,3.035,2.158);
    m.bezierCurveTo(2.71,2.158,2.46,1.909,2.46,1.522);
    m.lineTo(2.46,0);m.lineTo(1.766,0);m.lineTo(1.766,1.59);
    m.bezierCurveTo(1.766,1.965,1.619,2.158,1.287,2.158);
    m.bezierCurveTo(.943,2.158,.694,1.909,.694,1.522);
    m.lineTo(.694,0);m.closePath();
    solid(m,4.875,4.234);
    solid(stem,9.694,.714);
    const actor=new T.Group();scene.add(actor);
    mesh(new T.SphereGeometry(R,64,40),new T.MeshPhysicalMaterial({
      color:0x0062f9,metalness:.17,roughness:.24,clearcoat:.92,clearcoatRoughness:.21,envMapIntensity:.72
    }),actor);
    const eyes=new T.Group();actor.add(eyes);
    const pupil=basic(0x05132f),glint=basic(0xf4f8ff);
    pupil.transparent=glint.transparent=true;
    for(const x of [-.139,.139]){
      mesh(new T.SphereGeometry(1,20,16),pupil,eyes,x,.035,.548).scale.set(.057,.104,.025);
      mesh(new T.SphereGeometry(.017,12,8),glint,eyes,x-.012,.079,.572);
    }
    const arc=new T.QuadraticBezierCurve3(new T.Vector3(-.055,-.095,.558),new T.Vector3(0,-.146,.557),new T.Vector3(.055,-.095,.558));
    mesh(new T.TubeGeometry(arc,16,.012,8,false),pupil,eyes);
    const shade=shadow(scene,1.2,1.45,-.04,21,.29,0,0,.49);
    const contact=shadow(scene,.96,.78,0,14,.62,0,0,.45);
    const ready=types.map(group=>group.position.x);
    function draw(p,bare=false) {
      const {x,y,squash,angle,key,pressure,size,face,blink,t}=p;
      types.forEach((g,i)=>{
        const impulse=key===i?pressure:0;
        g.scale.y=1-impulse/(i===0||i===1?4.05:2.91);
        g.scale.x=1+impulse*.12;
        g.position.x=ready[i]-impulse*.10;
        g.rotation.z=(i===key?-.007:0)*impulse;
      });
      actor.visible=shade.visible=!bare;
      actor.position.set(x,y,.10);
      actor.quaternion.copy(camera.quaternion);actor.rotateZ(angle);
      actor.scale.set(size/Math.sqrt(squash),size*squash,size/Math.sqrt(squash));
      eyes.rotation.set(-.018,.23*(1-ease((t-4)/.63)),-angle*.54);
      eyes.scale.y=blink;
      pupil.opacity=glint.opacity=face;
      eyes.visible=face>.001;
      shade.position.x=x;shade.material.opacity=.38/(1+.38*y);
      const cap=x<2.5?4.042:x<5?4.065:x<9.3?2.915:2.786;
      const gap=Math.max(0,y-size*R-cap);
      const plate=[[.43,.9],[3.917,.55],[6.38,1.1],[8.08,1.1],[10.05,.8]].find(([a,w])=>Math.abs(x-a)<w*.5);
      contact.visible=!bare&&!!plate&&x<9.45;
      contact.position.set(x,cap-pressure+.019,.09);
      contact.material.opacity=.54/(1+gap*5);
      renderer.render(scene,camera);
    }
    function resize(){
      const w=Math.min(1960,Math.round(view.clientWidth*Math.max(1.5,Math.min(2,window.devicePixelRatio))));
      renderer.setSize(w,Math.round(w*height/width),false);
    }
    return {draw,resize};
  }
  const start=1.27;
  let seconds=start, gpu;
  function draw(){
    const p=pose(seconds);
    if(gpu)gpu.draw(p);
    else {
      ball.style.left=(.5+(p.x-center)/width)*100+'%';
      ball.style.top=(.5-(p.y-3.13)*.994/height)*100+'%';
      ball.style.transform='translate(-50%,-50%) rotate('+p.angle+'rad) scale('+p.size/Math.sqrt(p.squash)+','+p.size*p.squash+')';
      ball.style.setProperty('--face',p.face);
    }
    track.style.transform='scaleX('+clamp((seconds-start)/(duration-start))+')';
  }
  try{gpu=stage();panel.dataset.renderer='webgl'}catch(e){panel.dataset.renderer='flat';console.warn(e.message)}
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();gpu=undefined;panel.dataset.renderer='flat';draw();
  });
  view.addEventListener('pointermove',ev=>{
    if(ev.pointerType==='touch'||seconds<duration)return;
    const rect=view.getBoundingClientRect();
    const focus=Math.hypot((ev.clientX-rect.left)/rect.width-.807,((ev.clientY-rect.top)/rect.height-.438)*height/width)<.087;
    if(focus!==curious){curious=focus;draw()}
  });
  view.addEventListener('pointerleave',()=>{if(curious){curious=false;draw()}});
  const rail=document.querySelector('.jump-track');
  const hero=rail.querySelector('.hero');
  // Track the stationary wrapper. Sticky child offsets vary across browser engines.
  const stops=[start,2.30,3.24,4.03,duration];
  let target=start, raf=0, last;
  function paint(now){
    const dt=last===undefined?16:Math.min(65,now-last);
    last=now;
    const delta=target-seconds;
    const step=dt*.001*Math.max(1.95,Math.abs(delta)*4.3);
    seconds=Math.abs(delta)<=step?target:seconds+Math.sign(delta)*step;
    draw();
    raf=seconds===target?0:requestAnimationFrame(paint);
    if(!raf)last=undefined;
  }
  function sync(snap=false){
    const distance=rail.offsetHeight-hero.offsetHeight;
    const top=parseFloat(getComputedStyle(hero).top)||0;
    const travel=top-rail.getBoundingClientRect().top;
    const progress=distance>0?clamp(travel/distance):0;
    // The first short wheel gesture starts a complete leap. Keep some room for the last landing.
    const index=travel<4?0:Math.min(4,1+Math.floor(progress*4.55));
    const next=motion.matches?mix(start,duration,clamp(progress/.89)):stops[index];
    if(next===target&&!snap)return;
    target=next;
    if(target<duration)curious=false;
    if(snap||motion.matches||travel>distance+hero.offsetHeight*.35){
      cancelAnimationFrame(raf);raf=0;last=undefined;seconds=target;draw();
    }else if(!raf)raf=requestAnimationFrame(paint);
  }
  window.addEventListener('scroll',()=>sync(),{passive:true});
  window.addEventListener('pageshow',()=>sync(true));
  motion.addEventListener('change',()=>sync(true));
  new ResizeObserver(()=>{gpu?.resize();sync(true)}).observe(view);
  gpu?.resize();sync(true);
  if(new URLSearchParams(location.search).has('stage-asset')&&gpu)window.renderKimiStageAsset=t=>{
    gpu.draw(pose(typeof t==='number'?t:duration),typeof t!=='number');
    return canvas.toDataURL('image/png');
  };
})();



