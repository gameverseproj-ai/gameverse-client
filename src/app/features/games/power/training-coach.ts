import * as T from 'three';
import { TrainingRig, v } from './training-rig';

type Point=[number,number,number];
type Ring=[height:number,width:number,depth:number,z?:number];
type Surface=T.MeshStandardMaterial;
const down=v(0,-1,0);
const material=(color:number,roughness=.72)=>new T.MeshStandardMaterial({color,roughness});

// Parts are authored in metres, with the proximal joint at the origin and
// the distal joint on -Y. The exercise solver supplies rotations, never scale.
export class TrainingCoach {
 readonly root=new T.Group();
 private readonly torso=new T.Group();
 private readonly head=new T.Group();
 private readonly sides:ReturnType<TrainingCoach['side']>[]=[];
 private readonly skin=material(0xc68459);
 private readonly face=material(0xd59065);
 private readonly jersey=material(0xade423);
 private readonly lime=material(0xa5e31d);
 private readonly navy=material(0x13334b);
 private readonly trim=material(0x073345);
 private readonly white=material(0xf4f8fa);
 private readonly red=material(0xed3824,.35);
 private readonly hair=material(0x301b18);
 private readonly sole=material(0x111c30);
 private readonly atlas:T.Texture;
 private disposed=false;

 constructor(onReady:()=>void){
  this.atlas=new T.TextureLoader().load('/assets/power/coach.jpg',texture=>{
   if(this.disposed)return;
   texture.colorSpace=T.SRGBColorSpace;
   texture.anisotropy=4;
   for(const m of [this.face,this.skin,this.jersey,this.navy]){
    m.userData['baseColor']=m.color.clone();
    m.map=texture;m.color.setHex(0xffffff);m.needsUpdate=true;
   }
   onReady();
  });
  this.root.add(this.torso);
  this.torso.add(this.head);
  this.head.position.set(0,.729,.012);
  this.form(this.torso,this.jersey,[
   [.067,.178,.119],[.096,.182,.121],[.111,.174,.118],[.143,.181,.122],
   [.205,.17,.113],[.294,.187,.125],[.378,.213,.139,.008],[.436,.233,.148,.009],
   [.494,.246,.135],[.528,.222,.123],[.556,.169,.108],[.567,.095,.083],[.57,0,0]
  ],(x,y,z)=>[z>0?.5+1.69*x:.365+x*.26,.978-(y-.067)*1.68]);
  this.oval(this.torso,this.navy,[0,.016,0],[.198,.119,.139]);
  this.form(this.torso,this.trim,[[.049,.185,.126],[.087,.182,.126]]);
  this.form(this.torso,this.skin,[[.514,.096,.085],[.563,.072,.067],[.616,.071,.074],[.676,.082,.078],[.693,0,0]]);
  this.form(this.torso,this.trim,[[.545,.108,.095],[.563,.096,.087],[.574,.08,.076]]);
  this.buildHead();
  for(const sign of [-1,1])this.sides.push(this.side(sign));
 }

 private mesh(parent:T.Group,g:T.BufferGeometry,m:Surface,project?:(x:number,y:number,z:number)=>number[]){
  const uv=g.getAttribute('uv'),p=g.getAttribute('position');
  if(m===this.face||m===this.skin||m===this.navy||m===this.jersey){
   const tileX=m===this.jersey||m===this.skin?1:0,tileY=m===this.navy||m===this.skin?1:0;
   for(let i=0;i<uv.count;i++){
    const [u,v]=project?project(p.getX(i),p.getY(i),p.getZ(i)):[uv.getX(i),1-uv.getY(i)];
    uv.setXY(i,(tileX+T.MathUtils.clamp(u,.022,.978))/2,1-(tileY+T.MathUtils.clamp(v,.022,.978))/2);
   }
  }
  const mesh=new T.Mesh(g,m);mesh.castShadow=true;parent.add(mesh);return mesh;
 }

 private oval(parent:T.Group,m:Surface,at:Point,size:Point){
  const o=this.mesh(parent,new T.SphereGeometry(1,14,10),m);
  o.position.set(...at);o.scale.set(...size);return o;
 }

 private form(parent:T.Group,m:Surface,rings:Ring[],project?:(x:number,y:number,z:number)=>number[]){
  const g=new T.LatheGeometry(rings.map(([y,r])=>new T.Vector2(r,y)),24);
  const p=g.getAttribute('position');
  for(let i=0;i<p.count;i++){
   const [,w,d,z=0]=rings[i%rings.length];
   p.setZ(i,z+(w?p.getZ(i)*d/w:0));
  }
  g.computeVertexNormals();
  return this.mesh(parent,g,m,project);
 }

 private line(parent:T.Group,m:Surface,points:Point[],radius:number){
  const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)));
  this.mesh(parent,new T.TubeGeometry(curve,9,radius,6,false),m);
 }

 private buildHead(){
  const g=new T.SphereGeometry(1,48,36),p=g.getAttribute('position');
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const nose=.019*Math.exp(-53*x*x-25*(y+.16)**2)+.009*Math.exp(-90*x*x-10*y*y);
   const jaw=.023*Math.max(0,-y)*Math.exp(-2*x*x);
   p.setXYZ(i,.111*x*(1+.18*Math.min(0,y)),.147*y,.111*z+Math.max(z,0)*(nose+jaw));
  }
  g.computeVertexNormals();
  this.mesh(this.head,g,this.face,(x,y,z)=>[.51+x*(1.82+.55*T.MathUtils.smoothstep(z,.015,.082)),.438-2.62*y]);
  this.oval(this.head,this.hair,[0,.042,-.051],[.117,.124,.087]);
  this.oval(this.head,this.hair,[0,.113,-.009],[.124,.063,.109]);
  for(const s of [-1,1]){
   this.oval(this.head,this.skin,[s*.108,-.016,.001],[.018,.034,.023]);
   this.oval(this.head,this.hair,[s*.096,.054,-.013],[.026,.066,.081]).rotation.z=s*.19;
  }
  for(let i=-4;i<=4;i++){
   const x=i*.024,h=.137+.013*Math.cos(i*.97)-.035*Math.abs(i/4);
   this.oval(this.head,this.hair,[x,h,.052],[.036,.043,.069]).rotation.z=-.61;
   this.line(this.head,this.hair,[[x-.018,h-.015,.108],[x,h+.028,.098],[x+.014,h+.027,.056]],.009);
  }
 }

 private side(sign:number){
  const group=()=>{const g=new T.Group();this.root.add(g);return g;};
  const thigh=group(),shin=group(),upper=group(),forearm=group(),foot=group(),hand=group(),glove=group(),palm=group();
  this.form(thigh,this.skin,[[-.508,0,0],[-.489,.052,.054],[-.451,.069,.071],[-.4,.065,.062],
   [-.328,.081,.076],[-.246,.092,.091],[-.176,.092,.098],[-.11,.077,.08]]);
  this.form(thigh,this.navy,[[-.234,.097,.104],[-.214,.105,.111],[-.168,.104,.11],[-.097,.114,.116],
   [-.02,.107,.114],[.035,.1,.104],[.078,.071,.079],[.103,0,0]]);
  this.form(thigh,this.trim,[[-.241,.101,.107],[-.222,.104,.109]]);
  this.line(thigh,this.lime,[[sign*.103,0,0],[sign*.114,-.09,.012],[sign*.105,-.225,.025]],.007);
  this.form(shin,this.skin,[[-.47,.038,.043],[-.398,.038,.043],[-.308,.044,.049],[-.216,.059,.067],
   [-.148,.072,.081],[-.095,.071,.074],[-.044,.062,.062],[0,.064,.066],[.044,.044,.046],[.059,0,0]]);
  this.form(shin,this.white,[[-.48,.047,.045],[-.398,.045,.049],[-.303,.051,.056]]);
  this.form(shin,this.trim,[[-.327,.052,.056],[-.313,.053,.057]]);
  this.form(shin,this.lime,[[-.349,.051,.056],[-.339,.052,.057]]);
  this.form(upper,this.skin,[[-.344,0,0],[-.319,.045,.046],[-.28,.048,.049],[-.236,.058,.06],
   [-.177,.066,.071],[-.109,.063,.062],[-.065,.052,.057]]);
  this.form(upper,this.lime,[[-.157,.075,.08],[-.136,.077,.082],[-.076,.088,.091],[-.007,.089,.095],
   [.036,.079,.082],[.067,.058,.063],[.083,0,0]]);
  this.form(upper,this.trim,[[-.162,.077,.082],[-.14,.08,.084]]);
  this.form(forearm,this.skin,[[-.303,.034,.033],[-.241,.036,.038],[-.155,.046,.047],
   [-.086,.056,.054],[-.042,.055,.052],[0,.047,.048],[.036,.032,.035],[.046,0,0]]);
  this.form(forearm,this.trim,[[-.279,.039,.039],[-.222,.042,.044]]);
  this.form(forearm,this.lime,[[-.242,.042,.043],[-.232,.044,.045]]);
  this.oval(hand,this.skin,[0,-.025,0],[.038,.055,.046]);
  for(let i=0;i<4;i++)this.oval(hand,this.skin,[-sign*.012,-.059,.03-.019*i],[.021,.032-.003*Math.abs(1-i),.013]).rotation.z=-sign*.48;
  this.oval(hand,this.skin,[-sign*.028,-.024,.034],[.017,.036,.019]).rotation.z=-sign*.38;
  // Flat palm with a sloping base joining the wrist and extended fingers.
  this.oval(palm,this.skin,[0,.035,.018],[.043,.034,.061]).rotation.x=.52;
  this.oval(palm,this.skin,[0,.056,-.004],[.035,.042,.039]);
  for(let j=0;j<4;j++)this.oval(palm,this.skin,[sign*(j-1.5)*.021,.014,.088],[.011,.013,.047-.006*Math.abs(j-1)]).rotation.y=sign*(j-1.5)*.076;
  this.oval(palm,this.skin,[-sign*.043,.015,.036],[.016,.014,.04]).rotation.y=-sign*.66;
  this.oval(glove,this.red,[0,-.044,0],[.078,.095,.081]);
  this.oval(glove,this.red,[-sign*.055,-.034,.04],[.036,.058,.038]);
  this.form(glove,this.trim,[[-.016,.066,.064],[.047,.057,.058]]);
  this.form(glove,this.white,[[.028,.062,.062],[.037,.061,.061]]);
  this.form(foot,this.white,[[-.087,.064,.137,.067],[-.063,.073,.141,.066],
   [-.044,.069,.132,.059],[-.025,.064,.095,.025],[.019,.057,.059,-.002],[.031,.046,.051,-.003]]);
  this.form(foot,this.sole,[[-.109,0,0,.063],[-.106,.067,.136,.066],[-.093,.071,.143,.066]]);
  this.form(foot,this.lime,[[-.094,.071,.143,.066],[-.079,.074,.145,.066],[-.071,.072,.142,.066]]);
  for(const s of [-1,1])this.line(foot,this.trim,[[s*.058,-.023,-.016],[s*.071,-.057,.031],[s*.065,-.055,.122]],.009);
  for(let j=0;j<3;j++)this.line(foot,this.trim,[[-.039,-.004-j*.012,.052+j*.03],[0,.012-j*.013,.067+j*.03],[.039,-.004-j*.012,.052+j*.03]],.004);
  return {thigh,shin,upper,forearm,hand,foot,palm,glove};
 }

 pose(r:TrainingRig){
  this.torso.position.copy(r.hip);this.torso.quaternion.copy(r.rotation);
  this.head.rotation.set(-.74*T.MathUtils.clamp(r.pitch,0,.78),-.6*r.yaw,-.36*r.roll);
  const align=(g:T.Group,a:T.Vector3,b:T.Vector3)=>{
   g.position.copy(a);g.quaternion.setFromUnitVectors(down,b.clone().sub(a).normalize());
  };
  this.sides.forEach(({thigh,shin,upper,forearm,foot,hand,palm,glove},i)=>{
   align(thigh,r.hips[i],r.knees[i]);align(shin,r.knees[i],r.ankles[i]);
   align(upper,r.shoulders[i],r.elbows[i]);align(forearm,r.elbows[i],r.wrists[i]);
   foot.position.copy(r.ankles[i]);foot.rotation.x=r.footPitch[i];
   const sin=Math.sin(foot.rotation.x),cos=Math.cos(foot.rotation.x);
   const mat=r.prop==='mat'?.011:0;
   const clearance=Math.max(.106*cos+.066*sin+.136*Math.abs(sin),.079*cos+.066*sin+.145*Math.abs(sin));
   // In a plank the rig tracks the toe support. Move the heel back along the
   // shin, keeping the shoe collar seated on the ankle.
   const offset=Math.max(0,mat+clearance-foot.position.y);
   foot.position.y+=offset;
   if(sin>.4)foot.position.z-=offset*.68;
   hand.visible=r.prop!=='gloves';glove.visible=!hand.visible;
   const grip=hand.visible?hand:glove;
   grip.position.copy(r.wrists[i]);grip.quaternion.copy(forearm.quaternion);
   palm.visible=r.prop==='mat'&&grip.position.y<=.148&&r.pitch>.1;
   if(palm.visible){
    hand.visible=false;
    palm.position.copy(r.wrists[i]);
    palm.position.y=mat+Math.max(0,palm.position.y-.102);
    palm.rotation.y=i===0?-.12:.12;
   }
   if(['dumbbells','bench-weights','bar','kettlebell'].includes(r.prop))grip.translateY(.033);
  });
 }

 dispose(){this.disposed=true;this.atlas.dispose();}
}
