import { Sculpt, unit } from './monstrocity-sculpt';
import * as T from 'three';
import { buildMossback } from './monstrocity-mossback';
import { buildTwigwalker } from './monstrocity-twigwalker';

export type MonsterArt = 'mossback' | 'twigwalker';
// One stride, eight keys: right contact/down/passing/up, then left contact/down/passing/up.
// The stance foot stays down while the opposite leg swings forward. No yaw keys exist.
const DEPTH = [1, .7, .1, -.55, -1, -.65, .1, .8];
const LIFT = [0, 0, 0, 0, 0, .035, .095, .06];
function spline(keys: number[], phase: number) {
 const p=((phase%8)+8)%8,i=Math.floor(p),t=p-i;
 const a=keys[(i+7)%8],b=keys[i],c=keys[(i+1)%8],d=keys[(i+2)%8];
 return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
}
export function gaitPose(phase: number) {
 return {right:{depth:spline(DEPTH,phase),lift:Math.max(0,spline(LIFT,phase))},
  left:{depth:spline(DEPTH,phase+4),lift:Math.max(0,spline(LIFT,phase+4))},bob:.006*Math.cos(phase*Math.PI/2)};
}

/** Shared by the street encounter and the close combat camera. Local +Z faces the player. */
export class Guardian {
    readonly root = new T.Group();
    readonly body:T.Group;
    head!:T.Group;
    readonly legs:T.Group[] = [];
    readonly knees:T.Group[] = [];
    readonly arms:T.Group[] = [];
    readonly elbows:T.Group[] = [];
    readonly eyes:T.Group[] = [];

    private readonly sculpt:Sculpt;
    readonly ankles:T.Group[] = [];
    readonly hands:T.Group[] = [];
    readonly ears:T.Group[] = [];
    private readonly hipHeight:number;
    private readonly neckHeight:number;
    private readonly twist=new T.Quaternion();

    constructor(readonly art:MonsterArt) {
        const twig=art==='twigwalker';
        this.sculpt=new Sculpt(this.root,twig?1291:508,856);
        this.body=this.sculpt.joint(this.root,twig?1291:508,twig?421:449,0);
        this.hipHeight=this.body.position.y;
        if(twig) buildTwigwalker(this,this.sculpt);
        else buildMossback(this,this.sculpt);
        this.sculpt.finish();
        this.neckHeight=this.head.position.y;
        // Keep the pelvis independent of the shoulder swing.
        this.root.add(...this.legs);
    }

    pose(seconds:number, stride:number, recoil=0, arrival=true) {
        const twig=this.art==='twigwalker';
        const gait=gaitPose(stride);
        const phase=stride*Math.PI/4;
        const fall=arrival ? 1-T.MathUtils.smoothstep(seconds,0,.34) : 0;
        const land=arrival ? Math.exp(-(((seconds-.38)/.114)**2)) : 0;
        const breath=Math.sin(seconds*(twig?3.12:2.35));
        const shift=-Math.sin(phase);
        const sway=shift*(twig?.052:.085);
        const lift=.29*fall;
        const hipY=this.hipHeight-.102-.039*Math.cos(phase*2-.48)-.122*land-.062*recoil+lift;
        this.body.position.set(sway,hipY,0);
        this.body.rotation.set(.025+.017*breath-.155*recoil+.092*land,
            Math.cos(phase-.32)*(twig?.16:.113)+fall*.34,-shift*.043+recoil*.058);
        this.head.rotation.set(-.035+.022*breath-.19*recoil+.16*land,
            .061*Math.sin(seconds*1.53)-this.body.rotation.y*.83,.032*shift);
        this.head.position.y=this.neckHeight+.021*breath-.014*Math.cos(phase*2-.82);
        const blink=Math.max(0,1-Math.abs(seconds%3.71-3.5)/.105);
        this.sculpt.blink.value=blink;
        for(let i=0;i<2;i++) {
            const side=i===0?-1:1;
            const foot=i===0?gait.right:gait.left;
            const thigh=this.legs[i], knee=this.knees[i], ankle=this.ankles[i];
            const restX=side*(twig?41:95)*unit;
            thigh.position.set(restX+sway,hipY,side*Math.cos(phase)*.046);

            // Solve the two links against a level sole, including the lateral weight transfer.
            const upper=-knee.position.y, lower=-ankle.position.y;
            const rise=foot.lift*(twig?2.47:1.83);
            const dy=hipY-(this.hipHeight-upper-lower)-rise-lift;
            const dz=foot.depth*(twig?.375:.313)-thigh.position.z;
            const vertical=Math.hypot(dy,sway);
            const reach=Math.min(upper+lower,Math.hypot(vertical,dz));
            const bend=Math.acos(T.MathUtils.clamp((reach*reach-upper*upper-lower*lower)/(2*upper*lower),-1,1));
            const pitch=-Math.atan2(dz,vertical)-Math.atan2(lower*Math.sin(bend),upper+lower*Math.cos(bend));
            thigh.rotation.set(pitch,0,Math.atan2(-sway,dy),'ZXY');
            knee.rotation.x=bend;
            ankle.quaternion.copy(this.twist.multiplyQuaternions(thigh.quaternion,knee.quaternion)).invert();
            ankle.rotateX(-foot.depth*foot.lift*2.45);
            const cycle=phase+i*Math.PI;
            this.arms[i].rotation.set(.34*Math.cos(cycle-.26)-.065-.35*recoil+.037*breath,side*.066,
                side*(.02+.26*fall+.22*recoil+.036*Math.sin(cycle)));
            this.elbows[i].rotation.x=-.225+.106*Math.cos(cycle-.77)-.22*recoil;
            this.hands[i].rotation.set(.12*Math.cos(cycle-1.14),side*.095*breath,side*.086*Math.sin(cycle-.4));
            this.eyes[i].scale.y=1-.92*blink;
            if(twig)this.ears[i].rotation.set(.08*Math.cos(2*phase-.46)-.21*land,.1*breath,
                side*(.095*Math.sin(2*phase-.8)+.045*breath-.25*recoil));
        }
    }

    destroy() {
        this.root.traverse(node=>{ if(node instanceof T.Mesh)node.geometry.dispose(); });
        this.sculpt.dispose();
        this.root.removeFromParent();
    }
}

export class MonsterGaitRenderer {
    private readonly renderer:T.WebGLRenderer;
    private readonly scene=new T.Scene();
    private readonly camera=new T.PerspectiveCamera(29,1,.1,24);
    readonly actor:Guardian;
    private readonly chips=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial(),24);
    private readonly transform=new T.Object3D();
    private wasHit=false;
    private sinceHit=10;

    constructor(canvas:HTMLCanvasElement,art:MonsterArt){
        this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
        this.renderer.setSize(640,640,false);
        this.renderer.setClearColor(0,0);
        this.actor=new Guardian(art);
        this.scene.add(this.actor.root,this.chips,new T.HemisphereLight(0xd2e6ff,0xffdfba,1.38));
        const key=new T.DirectionalLight(0xffedcf,1.82);
        key.position.set(-4,5,5);
        const rim=new T.DirectionalLight(0xffc875,3.14);
        rim.position.set(4,3,-3);
        this.scene.add(key,rim);
        this.camera.position.set(0,1.67,8.45);
        this.camera.lookAt(0,1.765,0);
        for(let i=0;i<this.chips.count;i++) this.chips.setColorAt(i,new T.Color([0xd6af6a,0x879733,0x76442a,0xffdd83][i%4]));
    }

    draw(time:number,stride:number,hit:boolean,delta:number){
        if(hit&&!this.wasHit)this.sinceHit=0;
        this.wasHit=hit;
        const t=this.sinceHit;
        this.actor.pose(time,stride,Math.sin(Math.min(1,t/.36)*Math.PI)*Math.exp(-t*2));
        this.chips.visible=t<.65;
        if(this.chips.visible){
            for(let i=0;i<this.chips.count;i++){
                const a=i*2.4, speed=1.55+i%7*.39;
                this.transform.position.set(Math.cos(a)*t*speed,1.94+(1.6+Math.sin(a)*speed)*t-7*t*t,1+.6*Math.sin(i)*t);
                this.transform.rotation.set(i+t*13,a+t*10,a);
                this.transform.scale.set(.082,.043,.025).multiplyScalar(1-t/.65);
                this.transform.updateMatrix();
                this.chips.setMatrixAt(i,this.transform.matrix);
            }
            this.chips.instanceMatrix.needsUpdate=true;
        }
        this.sinceHit+=delta;
        this.renderer.render(this.scene,this.camera);
    }
    destroy(){
        this.actor.destroy();
        this.chips.dispose();this.chips.geometry.dispose();this.chips.material.dispose();
        this.renderer.dispose();
    }
}
