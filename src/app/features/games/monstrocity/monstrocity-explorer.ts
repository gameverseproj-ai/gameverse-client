import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The first twelve tiles hold portraits. The last row contains the pack,
// jacket canvas, leather and neutral cloth shared by every costume.
export function townMaterial(){
    const map=new T.TextureLoader().load('/assets/monstrocity/heroes/town.jpg');
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.84});
    material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            vec3 weave=texture2D(map,vMapUv).rgb;
            diffuseColor.rgb*=vMapUv.x<0. ? vec3(1.) : weave;
            totalEmissiveRadiance+=diffuseColor.rgb*.16;
        `);
    };
    return material;
}
type Style={skin:number;hair:number;coat:number;trim:number;pants:number;width:number;hat:string;accessory:string};
type Point=[number,number,number];
type Factory=(color:number)=>T.MeshStandardMaterial;
export function createExplorer(female:boolean,material:Factory){
    return buildPerson(female?0:1,material,{
        skin:0xd79c79,hair:female?0x5c3223:0x46291f,coat:0x758166,trim:0xdbc795,
        pants:0x645951,width:female?.209:.238,hat:female?'braid':'crop',accessory:'pack'
    });
}

export function buildPerson(id:number,material:Factory,style:Style){
    const root=new T.Group(), cloth=material(0xffffff);
    const {skin,hair,coat,trim,pants,width:w,hat,accessory}=style;
    const leather=0x965a37, brass=0xe8b86c, hero=id<2;
    const batches=new Map<T.Group,T.BufferGeometry[]>();
    function joint(parent:T.Group,name:string,x:number,y:number,z=0){
        const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
    }
    // Project artwork onto shaped surfaces in local coordinates. Pack all rigid
    // pieces sharing a joint into one indexed mesh, even across fabric changes.
    function add(parent:T.Group,g:T.BufferGeometry,x:number,y:number,z:number,color:number,tile=-1,project?:(x:number,y:number,z:number)=>number[]){
        const pos=g.getAttribute('position'),uv=g.getAttribute('uv'),colors=[];
        const tint=new T.Color(color);
        const locks=color===hair && tile===15;
        if(locks){
            // Use a narrow, continuous hair swatch along the strands, avoiding the forehead.
            tile=1;
            tint.multiplyScalar(4.7);
            project=(x,y,z)=>[.406+x*.53+z*.17,.128+y*.21-z*.042];
        }
        if(color===skin && tile<0){
            tint.multiplyScalar(.68);
        }
        if(tile===15)tint.multiplyScalar(4.4);
        if(tile===14)tint.multiplyScalar(1.88);
        for(let i=0;i<pos.count;i++){
            const [u,v]=project?project(pos.getX(i),pos.getY(i),pos.getZ(i)):[uv.getX(i),1-uv.getY(i)];
            const safe=(n:number)=>T.MathUtils.clamp(n,.018,.982);
            uv.setXY(i,tile<0?-1:(tile%4+safe(u))/4,1-(Math.floor(tile/4)+safe(v))/4);
            colors.push(tint.r,tint.g,tint.b);
        }
        g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        g.translate(x,y,z);
        if(!g.index)g.setIndex(Array.from({length:pos.count},(_,i)=>i));
        if(!batches.has(parent))batches.set(parent,[]);
        batches.get(parent)!.push(g);
    }
    function oval(p:T.Group,x:number,y:number,z:number,a:number,b:number,c:number,color:number,tile=-1,angle=0){
        add(p,new T.SphereGeometry(1,14,9).scale(a,b,c).rotateZ(angle),x,y,z,color,tile);
    }
    function box(p:T.Group,x:number,y:number,z:number,a:number,b:number,c:number,color:number,tile=-1){
        add(p,new RoundedBoxGeometry(a,b,c,2,Math.min(a,b,c,.12)*.27),x,y,z,color,tile);
    }
    function rope(p:T.Group,points:Point[],radius:number,color:number,tile=-1){
        const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
        add(p,new T.TubeGeometry(curve,10,radius,6,false),0,0,0,color,tile);
    }
    function shape(p:T.Group,rows:number[][],depth:number,color:number,tile=15){
        const g=new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),22);
        add(p,g.scale(1,1,depth),0,0,0,color,tile);
    }
    const torso=joint(root,'torso',0,.91);
    const fabric=hero?13:15, dye=hero?0xffffff:coat;
    shape(torso,[[0,-.11],[w,-.1],[w*.89,.08],[w*.8,.15],[w,.36],[w,.45],[.09,.535],[0,.54]],.64,dye,fabric);
    const pelvis=joint(root,'pelvis',0,.904);
    oval(pelvis,0,-.027,0,w*.91,.111,.137,pants,15);
    for(const side of [-1,1])oval(pelvis,side*.09,-.037,-.059,.105,.106,.1,pants,15);
    // Trapezius and upper sleeves overlap when the shoulder lifts.
    for(const side of [-1,1])oval(torso,side*w*.69,.433,0,w*.52,.082,.103,dye,fabric,-side*.24);
    oval(torso,0,.555,0,.076,.127,.078,skin);
    // Collar and scarf wrap from the shoulders over the chest.
    const bib=new T.SphereGeometry(1,24,14).scale(w*.94,.175,.103);
    add(torso,bib,0,.401,.091,0xffffff,id,(x,y)=>[.5+.365*x/w,.862-y*.86]);
    // A turned collar covers the neck seam, including the rear view.
    for(let j=0;j<3;j++){
        const fold=new T.TorusGeometry(.094+j*.009,.022,8,24).rotateX(Math.PI/2).scale(1,.94,.84);
        add(torso,fold,0,.568-j*.022,0,hero?0xc77c31:coat,15);
    }
    for(const s of [-1,1]){
        rope(torso,[[s*.085,.49,.136],[s*.066,.32,.153],[s*.046,.083,.134]],.012,hero?0xa3895f:trim,15);
        box(torso,s*w*.55,.129,.119,.105,.101,.029,dye,fabric);
        box(torso,s*w*.55,.166,.141,.11,.035,.018,dye,fabric);
        oval(torso,s*w*.55,.163,.155,.009,.009,.005,brass);
    }
    for(let i=0;i<3;i++)oval(torso,0,.111+i*.061,.139,.01,.01,.006,brass);
    shape(torso,[[w*.98,.008],[w*.96,.064]],.7,leather,14);
    box(torso,0,.035,.163,.073,.049,.018,brass);
    box(torso,0,.035,.175,.049,.029,.01,leather,14);
    if(hero){
        // Rounded satchel with a continuous painted flap across both pockets.
        const pack=new RoundedBoxGeometry(.36,.411,.184,4,.052);
        add(torso,pack,0,.225,-.203,0xffffff,12);
        for(const s of [-1,1]){
            rope(torso,[[s*.14,.29,-.208],[s*.16,.495,-.087],[s*.153,.49,.094],[s*.139,.34,.165],[s*.178,.08,.093]],.019,leather,14);
            box(torso,s*.142,.322,.173,.049,.043,.021,brass);
            box(torso,s*.142,.322,.186,.029,.024,.008,leather);
            box(torso,s*.186,.187,-.198,.079,.19,.12,leather,14);
            box(torso,s*.19,.255,-.202,.084,.055,.128,0xb1764b,14);
        }
        const roll=new T.CylinderGeometry(.066,.066,.443,24).rotateZ(Math.PI/2);
        add(torso,roll,0,.449,-.178,0x8c9a7a,15);
        for(const s of [-1,1])add(torso,new T.TorusGeometry(.066,.009,6,20).rotateY(Math.PI/2),s*.12,.449,-.178,leather,14);
    }else if(accessory==='satchel'){
        rope(torso,[[w,.443,-.02],[0,.257,.182],[-w,.016,.124]],.02,leather,14);
        box(torso,-w,-.031,.059,.17,.19,.099,0xffffff,12);
    }else if(accessory==='apron'){
        const apron=new T.PlaneGeometry(w*1.88,.332,20,10);
        const panel=apron.getAttribute('position');
        for(let i=0;i<panel.count;i++){
            const x=panel.getX(i),y=panel.getY(i);
            panel.setZ(i,.218-.11*(x/w)**2-.16*y+.052*Math.max(0,-y/.166)**2+.006*Math.cos(48*x));
        }
        apron.computeVertexNormals();
        add(torso,apron,0,.036,0,trim,15);
        box(torso,0,.03,.237,w*.74,.11,.024,coat,15);
    }else if(accessory==='vest'){
        for(const s of [-1,1])box(torso,s*w*.55,.181,.139,.132,.167,.052,trim,15);
    }else if(accessory==='scarf'||hat==='hood'){
        oval(torso,0,.421,-.119,w,.157,.094,coat,15);
    }

    const head=joint(torso,'head',0,.741,.034);
    // Shape the jaw and cheekbones and raise the nose bridge within the same
    // continuous mesh. Sample the portrait only on the forward hemisphere.
    const face=new T.SphereGeometry(1,48,36),pos=face.getAttribute('position');
    const eye=[110,108,111,101,95,99,88,90,96,105,102,100][id];
    const cx=[160,156,158,155,158,157,160,154,161,159,160,155][id];
    for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        const tip=Math.exp(-x*x*55-(y+.24)**2*22);
        const bridge=Math.exp(-x*x*92-y*y*10);
        pos.setXYZ(i,x*(1+Math.min(y,0)*.18)*.116,y*.16,
            z*.114+Math.max(0,z)*(.029*tip+.014*bridge+.018*Math.max(0,-y)));
    }
    face.computeVertexNormals();
    add(head,face,0,0,0,0xffffff,id,(x,y,z)=>[(cx+x*(392+90*T.MathUtils.smoothstep(z,0,.066)))/314,(eye+9-y*492)/314]);
    for(const s of [-1,1])oval(head,s*.113,-.012,.009,.017,.033,.023,skin);
    oval(head,0,.028,-.047,.128,.151,.106,hair,15);
    for(let j=-3;j<=3;j++){
        const a=j*.026;
        rope(head,[[a*.48,.134,.023],[a,.114,-.081],[a*.96,.04,-.126+Math.abs(a)*.37],[a*.79,-.079,-.096]],.025,hair,15);
    }
    for(const side of [-1,1]){
        oval(head,side*.094,.043,-.033,.035,.096,.081,hair,15,side*.14);
    }
    if(hat==='cap'||hat==='beanie'||hat==='brim'){
        const hue=id===3?0xc99248:coat;
        oval(head,0,.119,-.009,.143,.088,.144,hue,15);
        oval(head,0,.092,hat==='cap'?.109:0,hat==='brim'?.212:.145,hat==='beanie'?.033:.014,hat==='brim'?.201:.137,hue,15);
        oval(head,0,.116,-.004,.144,.017,.145,hat==='brim'?leather:trim,15);
    }else{
        oval(head,0,.121,-.017,.134,.066,.127,hair,15);
        for(let j=0;j<9;j++){
            const x=(j-4)*.026;
            const part=Math.sin(j*.85)*.02;
            oval(head,x,.141+part-Math.abs(x)*.31,.047,.031,.051,.061,hair,15,-.79+part*8);
        }
        for(const s of [-1,1]){
            oval(head,s*.111,.038,-.027,.029,hat==='bob'?.163:.075,.083,hair,15,s*.12);
            if(hat==='braid'||hat==='scarf'||hat==='bob'){
                rope(head,[[s*.071,.141,.066],[s*.121,.079,.051],[s*.127,.004,.042],[s*.118,-.063,.065]],.013,hair,15);
            }
        }
        if(hat==='bun')oval(head,0,.112,-.145,.075,.082,.074,hair,15);
        if(hat==='braid'){
            for(let j=0;j<10;j++){
                const t=j/9;
                oval(head,-.071-.101*t+.013*(j%2),-.007-j*.036,-.112-.052*Math.sin(t*3),.036-t*.014,.044,.034,hair,15,j%2?.52:-.52);
            }
            oval(head,-.154,-.299,-.134,.031,.014,.033,brass);
        }
    }
    for(const s of [-1,1]){
        const arm=joint(root,'limb',s*(w+.012),1.332);
        shape(arm,[[0,-.319],[.062,-.299],[.063,-.255],[.074,-.189],[.076,-.135],[.084,-.088],[.092,-.032],[.088,.013],[.072,.052],[.045,.072],[0,.079]],1,dye,fabric);
        const elbow=joint(arm,'elbow',0,-.279);
        shape(elbow,[[0,-.263],[.036,-.235],[.055,-.133],[.061,-.098],[.061,.012],[0,.036]],1,skin,-1);
        shape(elbow,[[.062,-.143],[.074,-.11],[.067,-.087],[.073,-.057],[.064,.01]],1,dye,fabric);
        shape(elbow,[[.065,-.139],[.068,-.114]],1,trim,15);
        const wrist=joint(elbow,'wrist',0,-.224);
        oval(wrist,0,-.039,0,.033,.061,.047,skin);
        for(let j=0;j<4;j++){
            const length=.037-Math.abs(1-j)*.005;
            oval(wrist,-s*.009,-.078,.029-j*.02,.014,length,.011,skin,-1,-s*.19);
            oval(wrist,-s*.021,-.068-length,.029-j*.02,.012,.02,.01,skin,-1,-s*.56);
        }
        oval(wrist,-s*.025,-.048,.038,.017,.038,.017,skin,-1,-s*.34);
        if(hero){
            shape(elbow,[[.044,-.234],[.047,-.188]],1,leather,14);
            box(elbow,s*.044,-.209,.001,.012,.029,.029,brass);
        }
        const leg=joint(root,'limb',s*.099,.904);
        shape(leg,[[0,-.452],[.071,-.428],[.079,-.389],[.074,-.356],[.097,-.192],[.107,-.06],[.092,.039],[0,.078]],1.08,pants);
        box(leg,s*.091,-.206,0,.034,.141,.111,pants,15);
        box(leg,s*.098,-.16,0,.037,.046,.129,pants,15);
        const knee=joint(leg,'knee',0,-.427);
        shape(knee,[[.066,-.216],[.075,-.17],[.088,-.133],[.082,-.096],[.069,-.051],[.074,-.003],[.069,.035],[0,.067]],1,pants);
        shape(knee,[[0,-.394],[.066,-.373],[.068,-.318],[.081,-.244],[.079,-.196],[.087,-.195],[.084,-.165]],1,leather,14);
        const ankle=joint(knee,'ankle',0,-.365);
        oval(ankle,0,-.023,.007,.072,.077,.085,leather,14);
        oval(ankle,0,-.04,.064,.073,.055,.109,leather,14);
        oval(ankle,0,-.059,.12,.079,.036,.076,leather,14);
        box(ankle,0,-.092,.052,.153,.032,.266,0x322722,14);
        oval(ankle,0,-.091,.135,.079,.016,.067,0x322722,14);
        box(ankle,0,-.105,-.029,.138,.013,.099,0x29201e,14);
        shape(knee,[[.08,-.299],[.079,-.269]],1,0x55342a,14);
        box(knee,s*.078,-.284,0,.011,.032,.037,brass);
        for(let j=0;j<4;j++)rope(knee,[[-.039,-.207-j*.035,.076],[0,-.222-j*.035,.081],[.039,-.208-j*.035,.076]],.004,trim);
    }
    for(const [pivot,parts] of batches){
        const mesh=new T.Mesh(mergeGeometries(parts),cloth);
        mesh.castShadow=mesh.receiveShadow=true;
        pivot.add(mesh);
        parts.forEach(part=>part.dispose());
    }
    if(id===0)root.scale.set(.94,.975,.94);
    if(id===1)root.scale.set(1.02,1.035,1);
    root.userData['build']=id;
    return root;
}
