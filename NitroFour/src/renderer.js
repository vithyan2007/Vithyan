'use strict';
function createProgram(gl,vs,fs){
 const p=gl.createProgram(),shaders=[];
 for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);shaders.push(s);
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 for(const s of shaders)gl.deleteShader(s);
 const uniforms={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
  const name=gl.getActiveUniform(p,i).name;uniforms[name]=gl.getUniformLocation(p,name);
 }
 return {p,u:uniforms};
}
function signAtlas(){
 const c=document.createElement('canvas');c.width=1024;c.height=1024;
 const ctx=c.getContext('2d');
 const signs=[['NITRO FOUR','START GRID'],['WAREHOUSE DISTRICT','EAST DOCKS'],['MIDNIGHT DOCKS','HARBOUR EXPRESSWAY'],['UNDERPASS','CITY CENTRE'],['RED MESA','DESERT HIGHWAY'],['CANYON PASS','WESTBOUND'],['MESA COUNTY','SCENIC ROUTE'],['FINISH','NITRO FOUR']];
 for(let i=0;i<8;i++){
  const y=i*128;ctx.fillStyle=i===7?'#e9d9ba':i===0?'#1d242a':i<4?'#125152':'#75422a';ctx.fillRect(0,y,1024,128);
  ctx.strokeStyle=i===7?'#211f1e':'#c9d1c4';ctx.lineWidth=3;ctx.strokeRect(6,y+6,1012,116);
  ctx.fillStyle=i===7?'#201d1c':'#f9eee1';ctx.textAlign='center';ctx.font='bold 58px Arial';ctx.fillText(signs[i][0],512,y+65);
  ctx.font='bold 24px monospace';ctx.fillText(signs[i][1],512,y+102);
  if(i===0||i===7){for(let a=0;a<6;a++)for(let b=0;b<4;b++)if((a+b)%2===0){ctx.fillRect(23+a*22,y+20+b*22,22,22);ctx.fillRect(871+a*22,y+20+b*22,22,22);}}
 }
 return c;
}
class Visuals {
 constructor(canvas){
  this.canvas=canvas;
  const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('Chrome needs WebGL 2. Enable graphics acceleration in Chrome settings and reopen the game.');
  this.sky=createProgram(gl,skyVS,skyFS);this.scene=createProgram(gl,sceneVS,sceneFS);
  this.empty=gl.createVertexArray();this.meshes=[];this.camera=0;this.follow=null;
  const g=new Geometry();
  g.quad([-1,0,1],[1,0,1],[1,0,-1],[-1,0,-1],white,11);
  this.shadow=this.upload(g);
  const glow=new Geometry();glow.quad([-1,0,1],[1,0,1],[1,0,-1],[-1,0,-1],[1,.075,.035],12);
  this.redGlow=this.upload(glow);
  const beam=new Geometry();beam.quad([-.6,0,1],[.6,0,1],[2.4,0,-1],[-2.4,0,-1],[.62,.70,.76],12);this.beam=this.upload(beam);
  const flame=new Geometry();flame.tube([0,0,0],[0,0,.52],.063,.014,[.23,.68,1],6,12);flame.tube([0,0,0],[0,0,.27],.055,.021,[1,.67,.25],6,12);this.flame=this.upload(flame);
  const haze=new Geometry();haze.quad([-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0],[1,.78,.51],12);this.halo=this.upload(haze);
  this.signs=this.texture(signAtlas());
 }
 upload(g){
  const gl=this.gl,vao=gl.createVertexArray(),buf=gl.createBuffer(),arr=new Float32Array(g.data);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);
  let off=0;[3,3,3,2,1].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,48,off*4);off+=n;});gl.bindVertexArray(null);
  return {vao,buf,count:arr.length/12};
 }
 texture(img){
  const gl=this.gl,tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return tex;
 }
 async loadCars(){
  const load=key=>new Promise((ok,fail)=>{const im=new Image();im.onload=()=>ok(this.texture(im));im.onerror=()=>fail(Error('Missing car texture '+key));im.src=assets[key];});
  this.cars=await Promise.all(vehicles.map(async(v,i)=>{
   const {body,wheels}=buildVehicle(i),textures=await Promise.all(['car','face','back'].map(k=>load(k+i)));
   return {body:this.upload(body),wheels:wheels.map(w=>({...w,geo:this.upload(w.geo)})),textures};
  }));
 }
 setTrack(path,map){
  if(this.lastMap!==map){
   const gl=this.gl;
   for(const o of this.meshes){gl.deleteBuffer(o.mesh.buf);gl.deleteVertexArray(o.mesh.vao);}
   this.meshes=buildWorld(path,map).map(o=>({start:o.start,end:o.end,mesh:this.upload(o.g)}));
   this.lastMap=map;
  }
  this.path=path;this.follow=null;this.camera=0;
 }
 drawItem(o,m){
  const gl=this.gl;gl.uniformMatrix4fv(this.scene.u.model,false,m);gl.bindVertexArray(o.vao);gl.drawArrays(gl.TRIANGLES,0,o.count);
 }
 bindTexture(unit,texture){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);}
 draw(state,driver,map,time,dt,lookBack){
  const gl=this.gl,canvas=this.canvas;
  const dpr=Math.min(devicePixelRatio,1.55,1920/Math.max(1,canvas.clientWidth));
  const w=Math.max(2,Math.round(canvas.clientWidth*dpr)),h=Math.max(2,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const human=state[driver],path=this.path,p=path.at(human.d),speed=human.speed;
  const swing=clamp((-time-.2)/2.8,0,1),near=this.camera===1;
  const behind=lookBack?-6.2:near?5.0:6.55;
  const pos=path.point(human.d,human.x,0);
  const recul=behind+speed*.008+swing*1.1;
  let eye=path.point(human.d-recul,human.x*.94+swing*4.4+human.yaw*1.5,near?1.64:2.30+swing*.50);
  let aim=path.point(human.d+(lookBack?-1:5.2),human.x*.80,.75);
  let k=1-Math.exp(-Math.max(.001,dt)*11);
  if(this.follow&&this.lastBack===lookBack)eye=eye.map((v,i)=>lerp(this.follow[i],v,k));this.follow=eye.slice();this.lastBack=lookBack;
  const shake=human.hit*.033+(speed>10?.0024*speed/55:0);
  eye[0]+=Math.sin(time*58)*shake;eye[1]+=Math.sin(time*67)*shake;
  const fov=(52+speed*.105+human.boost*7)*Math.PI/180,cam=viewMatrix(eye,aim,w/h,fov);
  gl.viewport(0,0,w,h);gl.clearColor(.12,.15,.21,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(false);
  gl.useProgram(this.sky.p);let u=this.sky.u;
  gl.uniform3fv(u.camF,cam.f);gl.uniform3fv(u.camR,cam.r);gl.uniform3fv(u.camU,cam.u);gl.uniform2f(u.lens,w/h/cam.q,1/cam.q);
  gl.uniform1f(u.day,map);gl.uniform1f(u.clock,time);gl.bindVertexArray(this.empty);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.useProgram(this.scene.p);u=this.scene.u;
  gl.uniformMatrix4fv(u.vp,false,cam.vp);gl.uniform3fv(u.eye,eye);gl.uniform1f(u.day,map);gl.uniform1f(u.clock,time);gl.uniform1f(u.finish,path.length);
  gl.uniform1i(u.sheet,0);gl.uniform1i(u.signs,1);gl.uniform1i(u.faceTex,2);gl.uniform1i(u.backTex,3);
  this.bindTexture(1,this.signs);this.bindTexture(0,this.cars[driver].textures[0]);this.bindTexture(2,this.cars[driver].textures[1]);this.bindTexture(3,this.cars[driver].textures[2]);
  const identity=transform();
  for(const chunk of this.meshes){
   if(chunk.end<human.d-(lookBack?470:75)||chunk.start>human.d+(lookBack?70:470))continue;
   this.drawItem(chunk.mesh,identity);
  }
  const stretch=(m,x,y,z)=>{for(let k=0;k<3;k++){m[k]*=x;m[4+k]*=y;m[8+k]*=z;}return m;};
  const poses=state.map(c=>{
   const at=path.at(c.d),b=path.point(c.d,c.x,.018),slope=(path.at(c.d+2).y-path.at(c.d-2).y)*.25;
   return {b,h:-at.h-c.yaw,p:Math.atan(slope)};
  });
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  for(let i=0;i<4;i++){
   if(Math.abs(state[i].d-human.d)>320)continue;
   const {b,h,p}=poses[i],v=vehicles[i],m=transform(...b,h,p,0);
   this.drawItem(this.shadow,stretch(m.slice(),v.w*.76,1,v.len*.68));
   if(!map){
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
    for(const side of [-1,1]){
     this.drawItem(this.redGlow,multiply(m,stretch(transform(side*v.w*.32,.012,v.len*.57),.46,1,1.65)));
     this.drawItem(this.beam,multiply(m,stretch(transform(side*.6,.026,-6.1),1.2,1,4.85)));
    }
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   }
  }
  gl.depthMask(true);
  for(let i=0;i<4;i++){
   let c=state[i];if(Math.abs(c.d-human.d)>330)continue;
   const car=this.cars[i],v=vehicles[i],{b,h,p}=poses[i];
   const m=transform(...b,h,p+c.pitch,c.roll);
   gl.uniform3f(u.dims,v.w,v.h,v.len);gl.uniform1f(u.brake,c.braking?1:0);this.bindTexture(0,car.textures[0]);this.bindTexture(2,car.textures[1]);this.bindTexture(3,car.textures[2]);
   this.drawItem(car.body,m);
   for(const wheel of car.wheels){
    const wh=transform(wheel.x,v.wr,wheel.z,wheel.front?-c.steer*.32:0,-c.wheel,0);
    this.drawItem(wheel.geo,multiply(m,wh));
   }
   if(c.boost>.25)for(const side of [-1,1]){
    let fm=stretch(transform(side*v.w*.313,.315,v.len*.5),1,1,c.boost*(1.1+.33*Math.sin(time*67)));
    this.drawItem(this.flame,multiply(m,fm));
   }
  }
  if(!map){
   gl.depthMask(false);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
   for(let s=Math.max(-64,Math.floor((human.d-32)/32)*32);s<human.d+230;s+=32)for(let side of [-1,1]){
    const lp=path.point(s,side*(8.2+1.2-3.5),8.14),m=transform(...lp,-path.at(s).h);
    this.drawItem(this.halo,stretch(m,1.42,.84,1));
   }
   gl.depthMask(true);
  }
  gl.disable(gl.BLEND);gl.bindVertexArray(null);
 }
}
