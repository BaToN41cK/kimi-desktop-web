(() => {
  const panel=document.querySelector('.pad');
  const view=panel.querySelector('.pad-view');
  const canvas=view.querySelector('canvas');
  const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
  const pi=Math.PI;
  let hovered,pressed,gpu;
  const width=11.46, height=9.218;
  const keys=[
    ['chat',-2.7,0,1.69,1.69,'messages-square','Чат'],
    ['tools',-.9,0,1.69,1.69,'scan-line','Инструменты'],
    ['voice',-.9,-1.8,1.69,1.69,'mic','Голос'],
    ['projects',-2.7,1.8,1.69,1.69,'folder','Проекты'],
    ['memory',-.9,1.8,1.69,1.69,'book-marked','Память'],
    ['main',1.8,-.9,3.49,3.49,'K','Kimi Desktop'],
    ['enter',1.8,1.8,3.49,1.69,'corner-down-left','Открыть демо'],
    ['dial',-2.7,-1.8,1.69,1.69,'','Модели']
  ];
  const modeFor = k => ({dial:'models',main:'chat',enter:'chat'}[k]||k);
  function stage() {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.setClearColor(0,0);
    renderer.outputColorSpace=T.SRGBColorSpace;
    const scene=new T.Scene();
    const camera=new T.OrthographicCamera(-width/2,width/2,height/2,-height/2,.01,90);
    camera.position.set(-5.65,14.4,11);
    camera.lookAt(0,.72,0);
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
    // Ring profiles let the moulded keys and lower chamfer share a continuous bevel.
    function profile(w,d,r,rings) {
      const pos=[], faces=[],n=12, count=4*(n+1);
      rings.forEach(([inset,h,round],i)=>{
        const x=w/2-inset,z=d/2-inset,cr=round||r;
        for(let q=0;q<4;q++) for(let j=0;j<=n;j++){
          const a=(q+j/n)*pi/2;
          pos.push((q===0||q===3?1:-1)*(x-cr)+cr*Math.cos(a),h,(q<2?1:-1)*(z-cr)+cr*Math.sin(a));
        }
        if(i>0) for(let j=0;j<count;j++){
          const a=(i-1)*count+j,b=(i-1)*count+(j+1)%count;
          faces.push(a,a+count,b,b,a+count,b+count);
        }
      });
      const top=(rings.length-1)*count,center=pos.length/3;
      pos.push(0,rings[rings.length-1][1],0);
      for(let j=0;j<count;j++)faces.push(center,top+(j+1)%count,top+j);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setIndex(faces);geo.computeVertexNormals();
      return geo;
    }
    function slab(parent,w,d,r,low,high,bevel,material,x=0,z=0){
      const b=bevel;
      return mesh(profile(w,d,r,[[b,low],[.29*b,low+.29*b],[0,low+b],[0,high-b],[.29*b,high-.29*b],[b,high],[b+.016,high]]),material,parent,x,0,z);
    }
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
    const pad = new T.Group();scene.add(pad);
    shadow(pad,7.63,5.78,.001,21,.19,.28,.48);
    shadow(pad,7.65,5.81,.004,9,.24,.1,.18);
    shadow(pad,7.6,5.76,.006,3,.29,.03,.044);
    const aluminium=mat(0xc8cad1,.34,.61);
    const bright=mat(0xe4e4e8,.30,.66);
    const base=mat(0x92969f,.5,.5);
    const dark=mat(0x101217,.69,.05);
    const black=mat(0x1c1e22,.64,.04);
    const ivory=mat(0xdcdad7,.47,.035);
    const cobalt=mat(0x064cfb,.43,.105);
    slab(pad,7.74,5.94,.45,.04,.22,.07,base);
    slab(pad,7.73,5.93,.44,.20,.25,.016,dark);
    slab(pad,7.79,5.99,.46,.239,.687,.084,aluminium);
    slab(pad,7.72,5.92,.414,.647,.695,.023,bright);
    slab(pad,7.39,5.59,.292,.681,.708,.012,base);
    slab(pad,7.36,5.56,.281,.703,.728,.01,black);
    const keyGroups={},pickable=[];
    function cylinder(parent,r,h,material,x,y,z,segments=72){
      return mesh(new T.CylinderGeometry(r,r,h,segments),material,parent,x,y,z);
    }
    function legend(group,w,d,icon,id) {
      const large=id==='main', enter=id==='enter', edge=large?2.45:.73;
      const map=texture(512,512,c=>{
        c.fillStyle=c.strokeStyle=large||enter?'#fafbfd':'#383b43';
        if(large){
          c.scale(512/100,512/100);
          c.beginPath();
          c.moveTo(15,9);c.lineTo(32,9);c.lineTo(32,46);c.lineTo(64,9);c.lineTo(85,9);
          c.lineTo(51,48);c.lineTo(87,91);c.lineTo(64,91);c.lineTo(36,57);c.lineTo(32,61);
          c.lineTo(32,91);c.lineTo(15,91);c.closePath();c.fill();
        }else{
          c.scale(512/24,512/24);
          c.lineWidth=1.7;c.lineJoin=c.lineCap='round';
          const name=icon.split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join('');
          const node=window.lucide.icons[name][2];
          for (const [kind,a] of node) {
            c.beginPath();
            if(kind==='path')c.stroke(new Path2D(a.d));
            if(kind==='rect'){c.roundRect(+a.x,+a.y,+a.width,+a.height,+(a.rx||0));c.stroke();}
            if(kind==='line'){c.moveTo(+a.x1,+a.y1);c.lineTo(+a.x2,+a.y2);c.stroke();}
            if(kind==='polyline'){const pts=a.points.split(/[ ,]+/).map(Number);for(let i=0;i<pts.length;i+=2){i?c.lineTo(pts[i],pts[i+1]):c.moveTo(pts[i],pts[i+1])}c.stroke();}
            if(kind==='circle'){c.arc(+a.cx,+a.cy,+a.r,0,pi*2);c.stroke();}
          }
        }
      });
      const ink=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
      plane(group,edge,edge,1.174,ink,large?-.083:enter?.99:0,large?.065:0);
      if(enter) {
        const word=texture(512,160,c=>{c.font='bold 112px Arial';c.fillStyle='#fff';c.fillText('Enter',8,122);});
        plane(group,1.5,.469,1.174,new T.MeshBasicMaterial({map:word,transparent:true,depthWrite:false}),-.57,0);
      }
    }
    for (const [id,x,z,w,d,icon] of keys) {
      const g=new T.Group();g.position.set(x,0,z);pad.add(g);keyGroups[id]=g;
      let hit;
      if(id==='dial'){
        slab(pad,1.75,1.75,.18,.71,.815,.047,aluminium,x,z);
        cylinder(g,.745,.03,black,0,.826,0);
        const knurl=mat(0xb3b6be,.26,.78);
        hit=cylinder(g,.685,.473,knurl,0,1.066,0,96);
        const grooves=new T.InstancedMesh(new T.CylinderGeometry(.016,.016,.425,5),bright,88);
        for(let j=0;j<88;j++){
          const a=j*2*pi/88;
          grooves.setMatrixAt(j,new T.Matrix4().makeTranslation(.686*Math.cos(a),1.06,.686*Math.sin(a)));
        }
        g.add(grooves);
        cylinder(g,.684,.033,bright,0,1.303,0,96);
        cylinder(g,.643,.021,aluminium,0,1.326,0,96);
        const spun=texture(512,512,c=>{
          const shine=c.createConicGradient(.4,256,256);
          ['#999ba2','#eeeef0','#bbbcc0','#fafafe','#9da0ab','#fafaff','#ccccd3','#999ba2'].forEach((col,i)=>shine.addColorStop(i/7,col));
          c.fillStyle=shine;c.beginPath();c.arc(256,256,255,0,pi*2);c.fill();
          c.strokeStyle='#363e4e21';c.lineWidth=1;
          for(let i=4;i<255;i+=3){c.beginPath();c.arc(256,256,i,0,pi*2);c.stroke();}
        });
        plane(g,1.25,1.25,1.337,new T.MeshBasicMaterial({map:spun,transparent:true,depthWrite:false}));
        cylinder(g,.066,.01,dark,0,1.339,-.49);
        cylinder(g,.044,.014,basic(0x1966ff),0,1.345,-.49);
      }else{
        const surf=id==='enter'?cobalt:id==='main'?dark:ivory;
        const r=id==='main'?.298:.195;
        hit=mesh(profile(w,d,r,[[.02,.726],[0,.764],[.058,1.027],[.069,1.079],[.089,1.12],[.126,1.15],[.169,1.167],[.207,1.17],[.225,1.17]]),surf,g);
        const col=[];
        const v=hit.geometry.getAttribute('position');
        for(let i=0;i<v.count;i++){
          const h=v.getY(i);
          const shade=.36+.64*ease((h-.7)/.447);
          col.push(shade,shade,shade);
        }
        hit.geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));
        surf.vertexColors=true;
        legend(g,w,d,icon,id);
      }
      hit.userData.key=id;pickable.push(hit);
    }
    const ray=new T.Raycaster(), cursor=new T.Vector2();
    function pick(e) {
      const box=canvas.getBoundingClientRect();
      cursor.set((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2);
      ray.setFromCamera(cursor,camera);
      return ray.intersectObjects(pickable,false)[0]?.object.userData.key;
    }

    const dot=mesh(new T.SphereGeometry(.333,48,30),new T.MeshPhysicalMaterial({
      color:0x096cff,metalness:.18,roughness:.24,clearcoat:.73,clearcoatRoughness:.22,envMapIntensity:.91
    }),keyGroups.main,.98,1.44,-.94);
    shadow(keyGroups.main,.67,.67,1.18,12,.57,1.02,-.88,.5);
    function draw(){
      for(const [id,g] of Object.entries(keyGroups))g.position.y=(hovered===id?.052:0)-(pressed===id?.18:0);
      keyGroups.dial.rotation.y=hovered==='dial'?-.43:-.72;
      renderer.render(scene,camera);
    }
    function resize(){
      const w=Math.min(1700,Math.round(view.clientWidth*Math.min(2,Math.max(1.48,window.devicePixelRatio||1))));
      renderer.setSize(w,Math.round(w*height/width),false);
    }
    return {draw,resize,pick};
  }

  function draw(){gpu?.draw()}
  function init(){
    if(panel.dataset.renderer)return;
    try{gpu=stage();panel.dataset.renderer='webgl'}catch(e){panel.dataset.renderer='flat'}
    canvas.addEventListener('webglcontextlost',()=>{gpu=undefined;panel.dataset.renderer='flat'});
    new ResizeObserver(()=>{gpu?.resize();draw()}).observe(view);
    gpu?.resize();draw();
  }
  new IntersectionObserver(([e])=>{if(e.isIntersecting)init()},{rootMargin:'350px'}).observe(panel);
  if(location.search.includes('stage-asset')){
    init();
    window.padAsset=()=>{draw();return canvas.toDataURL('image/png')};
  }
  let active;
  function pick(e){
    if(gpu)return gpu.pick(e);
    const rect=view.getBoundingClientRect();
    const u=((e.clientX-rect.left)/rect.width-.5)*width;
    const v=(.5-(e.clientY-rect.top)/rect.height)*height-.3;
    const x=.889*u+.457*v/.759,z=.457*u-.889*v/.759;
    return keys.find(([,cx,cz,w,d])=>Math.abs(x-cx)<w*.5&&Math.abs(z-cz)<d*.5)?.[0];
  }
  view.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    const key=pick(e);
    if(hovered===key)return;
    hovered=key;
    view.style.cursor=key?'pointer':'';
    view.title=keys.find(k=>k[0]===key)?.[6]||'';
    draw();
  });
  view.addEventListener('pointerdown',e=>{pressed=active=pick(e);draw()});
  view.addEventListener('pointerup',()=>{pressed=null;draw()});
  view.addEventListener('click',e=>{
    const key=pick(e);
    if(key&&active===key)document.querySelector('.key-links [data-demo="'+modeFor(key)+'"]').click();
    active=null;
  });
  for (const type of ['pointerleave','pointercancel']) view.addEventListener(type,()=>{pressed=hovered=active=null;draw()});
})();
