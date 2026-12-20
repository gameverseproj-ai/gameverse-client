import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ATHLETES, Look, STYLES } from './tennis-wardrobe';
import type { TennisSport } from './tennis.api';

// Bake each moving part once, with vertex colours instead of one draw per detail.
function part(parent:T.Group, material:T.Material, x=0,y=0,z=0) {
  const joint=new T.Group();
  joint.position.set(x,y,z);
  parent.add(joint);
  const pieces:T.BufferGeometry[]=[];
  function oval(color:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0){
    const g=new T.SphereGeometry(1,14,10);
    g.scale(w,h,d).rotateZ(tilt).translate(x,y,z);
    const rgb=new T.Color(color);
    const data=new Float32Array(g.attributes['position'].count*3);
    for(let i=0;i<data.length;i+=3)rgb.toArray(data,i);
    g.setAttribute('color',new T.BufferAttribute(data,3));
    pieces.push(g);
  }
  function finish(){
    const geometry=mergeGeometries(pieces);
    joint.add(new T.Mesh(geometry,material));
    pieces.forEach(g=>g.dispose());
    return joint;
  }
  return {joint,oval,finish};
}

export class Athlete {
  readonly root=new T.Group();
  private readonly torso:T.Group;
  private readonly legs:T.Group[]=[];
  private readonly hands:T.Group[]=[];
  private readonly bat=new T.Group();
  private readonly rim=new T.Mesh(new T.TorusGeometry(.32,.038,8,28),new T.MeshStandardMaterial({color:0xfffbea}));
  private readonly strings=new T.Mesh(new T.CircleGeometry(.31,24),new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide}));
  private lastX=0;
  private lastZ=0;
  private lastTime=0;
  private stride=0;
  private speed=0;
  constructor(readonly look:Look){
    const {skin,hair,style}=ATHLETES.find(a=>a.id===look.athlete)!;
    const kit=STYLES.kit[look.kit], shoes=STYLES.shoes[look.shoes];
    const ink=0x17182f, white=0xfff8eb, trim=look.kit==='midnight'?0xffca44:white;
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.69});
    const body=part(this.root,mat,0,.67);
    const o=body.oval;
    o(ink,0,.025,0,.31,.17,.206);
    o(kit,0,.32,0,.33,.37,.222);
    o(trim,0,.1,0,.306,.045,.21);
    o(trim,0,.59,0,.202,.08,.176);
    o(skin,0,.65,0,.148,.14,.14);
    for(const side of [-1,1]){
      o(trim,side*.207,.37,.16,.022,.21,.022,-side*.36);
      o(trim,side*.085,.4,-.211,.027,.119,.018,-.34);
    }
    if(look.kit==='midnight'||look.kit==='plum'){
      for(const side of [-1,1])for(const y of [.19,.24])
        o(trim,0,y,side*.194,.227,.018,.019,side*.22);
    }
    o(trim,-.106,.405,.217,.048,.048,.015);
    o(kit,-.106,.405,.231,.025,.025,.009);
    // Cheeks, ears, eyes with catchlights and an arched smile.
    o(skin,0,1.005,0,.435,.45,.413);
    o(skin,0,.89,.127,.384,.303,.313);
    for(const s of [-1,1]){
      o(skin,s*.414,.946,0,.084,.112,.075);
      o(0xc86249,s*.446,.946,.05,.036,.057,.02);
      o(white,s*.157,.965,.394,.089,.113,.042);
      o(ink,s*.153,.964,.42,.066,.094,.032);
      o(white,s*.153-.017,1.003,.451,.021,.026,.011);
      o(hair,s*.159,1.108,.391,.09,.024,.019,-s*.1);
      o(0xe77a61,s*.26,.867,.354,.047,.022,.014);
    }
    o(skin,0,.878,.437,.038,.031,.032);
    o(0x65293a,0,.795,.413,.079,.035,.017);
    o(skin,0,.816,.417,.08,.026,.018);
    const fluff=(x:number,y:number,z:number,r:number)=>o(hair,x,y,z,r,r,r);
    o(hair,0,1.208,-.06,.464,.328,.466);
    o(hair,0,1.034,-.207,.448,.428,.302);
    for(const s of [-1,1])o(hair,s*.382,1.123,.121,.071,.18,.116,s*.25);
    if(style==='pony'||style==='braid'){
      o(kit,0,1.31,-.466,.145,.143,.12);
      for(let i=0;i<5;i++)fluff(.04*i,1.36-i*.14,-.578-i*.04,(style==='pony'?.197:.125)-.012*i);
    }
    if(style==='puffs'||style==='buns')for(const s of [-1,1]){
      fluff(.414*s,1.345,-.19,.207);
      if(style==='puffs')for(let i=0;i<8;i++)fluff(.426*s+.154*Math.cos(i*.79),1.36+.152*Math.sin(i*.79),-.19,.111);
    }
    if(style==='bob')for(const s of [-1,1])o(hair,s*.397,.953,-.06,.103,.316,.263,s*.12);
    if(look.head!=='cap' && (style==='coils'||style==='waves'))for(let i=0;i<14;i++)fluff(.373*Math.sin(i*.45),1.337+.042*Math.sin(i*4),.341*Math.cos(i*.45),style==='waves'?.126:.151);
    if(look.head!=='cap' && style==='crest')for(let i=0;i<5;i++)o(hair,0,1.485-i*.024,.29-i*.175,.123,.23,.14,-.22);
    if(look.head==='bare' && (style==='sweep'||style==='bob'||style==='pony'||style==='waves'))
      o(hair,-.126,1.307,.312,.32,.136,.125,.38);
    if(style==='crop')for(const s of [-1,1])o(hair,.26*s,.787,.305,.096,.12,.04,-s*.6);
    if(look.head!=='bare'){
      const c=STYLES.head[look.head];
      if(look.head==='cap')o(c,0,1.31,-.025,.515,.31,.519);
      const band=new T.Mesh(new T.CylinderGeometry(.488,.476,.138,32),new T.MeshStandardMaterial({color:c}));
      band.position.set(0,1.234,-.016);
      body.joint.add(band);
      o(look.head==='band'?kit:trim,0,1.234,.467,.05,.047,.012);
      if(look.head!=='band')o(c,0,1.208,.4,.471,.044,.338);
    }
    this.torso=body.finish();
    for(const s of [-1,1]){
      const leg=part(this.root,mat,s*.165,.7);
      leg.oval(skin,s*.046,-.287,0,.1,.274,.111,s*.15);
      leg.oval(ink,s*.022,-.1,0,.148,.153,.175);
      leg.oval(white,s*.078,-.446,0,.105,.123,.113);
      leg.oval(kit,s*.078,-.402,0,.107,.026,.114);
      leg.oval(shoes,s*.084,-.533,.044,.145,.102,.214);
      leg.oval(white,s*.084,-.596,.045,.15,.046,.22);
      leg.oval(kit,s*.084,-.523,.227,.085,.024,.024);
      this.legs.push(leg.finish());
      const arm=part(this.torso,mat,s*.294,.508,0);
      arm.oval(kit,s*.046,-.065,0,.135,.158,.144,s*.34);
      arm.oval(trim,s*.09,-.152,.01,.121,.052,.136,s*.37);
      arm.oval(skin,s*.155,-.26,.031,.09,.188,.091,s*.49);
      arm.oval(trim,s*.246,-.373,.089,.104,.065,.098,s*.52);
      arm.oval(skin,s*.302,-.44,.121,.113,.116,.114);
      this.hands.push(arm.finish());
    }
    this.hands[0].add(this.bat);
    this.bat.position.set(-.302,-.44,.121);
    this.bat.rotation.z=.84;
    const grip=new T.Mesh(new T.CylinderGeometry(.04,.046,.44,10),new T.MeshStandardMaterial({color:ink}));
    grip.position.y=.137;
    this.bat.add(grip,this.rim,this.strings);
    this.setSport('tennis');
    const shadow=new T.Mesh(new T.CircleGeometry(.53,24),new T.MeshBasicMaterial({color:0x151d40,transparent:true,opacity:.27,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;
    shadow.position.y=.013;
    shadow.scale.y=.65;
    this.root.add(shadow);
    this.pose(0,0,0,0);
  }
  hideRacket(){this.bat.visible=false;}
  setSport(sport:TennisSport){
    const paddle=sport==='ping-pong';
    this.rim.scale.set(paddle?.8:sport==='badminton'?.78:1,paddle?.9:sport==='squash'?1.45:1.2,1);
    this.strings.scale.copy(this.rim.scale);
    this.rim.position.y=this.strings.position.y=.33+.32*this.rim.scale.y;
    this.strings.material.wireframe=!paddle;
    this.strings.material.opacity=paddle?1:.48;
    this.strings.material.color.setHex(paddle?0xff4255:0xc4eeff);
  }
  pose(x:number,z:number,time:number,swing:number){
    const dt=Math.max(.001,Math.min(.08,time-this.lastTime));
    const distance=Math.hypot(x-this.lastX,z-this.lastZ);
    const speed=distance>1?0:Math.min(1,distance/dt*.23);
    this.speed+=(speed-this.speed)*(1-Math.exp(-dt*14));
    this.stride+=dt*14*this.speed;
    this.lastTime=time;this.lastX=x;this.lastZ=z;
    this.root.position.set(x,.14,z);
    const step=Math.sin(this.stride)*this.speed;
    this.torso.position.y=.67+.017*Math.sin(time*3)+Math.abs(step)*.065;
    this.torso.rotation.y=.15*step-.61*swing;
    this.torso.rotation.x=.05+.11*this.speed;
    this.legs[0].rotation.x=.63*step;
    this.legs[1].rotation.x=-.63*step;
    this.hands[0].rotation.x=-.29-.33*step-1.08*swing;
    this.hands[0].rotation.z=-.31*swing;
    this.hands[1].rotation.x=-.24+.44*step;
    this.bat.rotation.x=.28+swing*.6;
  }
  dispose(){
    this.root.removeFromParent();
    const materials=new Set<T.Material>();
    this.root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();materials.add(o.material);}});
    materials.forEach(m=>m.dispose());
  }
}
