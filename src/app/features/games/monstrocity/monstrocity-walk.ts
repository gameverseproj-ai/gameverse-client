import * as T from 'three';

const {clamp, smoothstep, lerp}=T.MathUtils;
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const response=(rate:number,dt:number)=>1-Math.exp(-rate*dt);
const joint=(group:T.Group,name:string)=>group.getObjectByName(name) as T.Group;

class Leg {
    readonly knee:T.Group;
    readonly ankle:T.Group;
    readonly elbow:T.Group;
    readonly wrist:T.Group;
    readonly shoulder:T.Vector3;
    // Contact is stored in the ground plane, independently of the torso yaw.
    x=0; z=0; yaw=0;
    fromX=0; fromZ=0; fromYaw=0;
    dx=0; dz=0; height=0; pitch=0;
    constructor(readonly side:number,readonly thigh:T.Group,readonly arm:T.Group){
        this.knee=joint(thigh,'knee');
        this.ankle=joint(thigh,'ankle');
        this.elbow=joint(arm,'elbow');
        this.wrist=joint(arm,'wrist');
        this.shoulder=arm.position.clone();
        this.shoulder.y-=.91;
    }
    begin(){
        this.fromX=this.x;this.fromZ=this.z;this.fromYaw=this.yaw;
    }
    solve(hipY:number,yaw:number){
        const a=-this.knee.position.y,b=-this.ankle.position.y;
        const dy=hipY-this.height;
        const vertical=Math.hypot(dy,this.dx);
        const bend=Math.acos(clamp((vertical*vertical+this.dz*this.dz-a*a-b*b)/(2*a*b),-1,1));
        const pitch=-Math.atan2(this.dz,vertical)-Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend));
        this.thigh.position.y=hipY;
        this.thigh.rotation.set(pitch,0,Math.atan2(this.dx,dy),'ZXY');
        this.knee.rotation.x=bend;
        this.ankle.quaternion.multiplyQuaternions(this.thigh.quaternion,this.knee.quaternion).invert();
        this.ankle.rotateY(angle(this.yaw-yaw)+this.side*.075);
        this.ankle.rotateX(this.pitch);
    }
}

/** Advance with actual horizontal displacement, never a route's nominal clock.
 * The local ground origin also allows the same rig to walk on a preview treadmill. */
export class PersonWalk {
    private readonly legs:Leg[];
    private readonly torso:T.Group;
    private readonly pelvis:T.Group;
    private readonly head:T.Group;
    private x=0; private z=0;
    private elapsed=0;
    private turn=0;
    private speed=0;
    private reach=0;
    private focus:number;
    private swing=0;
    private progress=1;
    private duration=.33;
    private readonly timing:number;

    constructor(private readonly root:T.Group){
        const limbs=root.children.filter(c=>c.name==='limb') as T.Group[];
        this.legs=[new Leg(-1,limbs[1],limbs[0]),new Leg(1,limbs[3],limbs[2])];
        this.torso=joint(root,'torso');
        this.pelvis=joint(root,'pelvis');
        this.head=joint(root,'head');
        this.focus=root.rotation.y;
        const id=root.userData['build']??0;
        this.timing=1+.064*Math.sin(id*3.7);
        this.swing=id%2;
        this.elapsed=id*1.37;
        for(const leg of this.legs){
            leg.yaw=this.focus;
            leg.x=.095*leg.side*Math.cos(this.focus)*root.scale.x;
            leg.z=-.095*leg.side*Math.sin(this.focus)*root.scale.x;
        }
    }

    update(dt:number,dx:number,dz:number,face?:number,search=false){
        if(dt<=0)return;
        // Subdivide a long frame so a heel strike cannot be skipped.
        const n=Math.ceil(Math.min(dt,.15)*60);
        for(let i=0;i<n;i++)this.step(Math.min(dt,.15)/n,dx/n,dz/n,face,search);
    }

    private step(dt:number,dx:number,dz:number,face:number|undefined,search:boolean){
        const root=this.root;
        this.elapsed+=dt;
        const distance=Math.hypot(dx,dz);
        const velocity=Math.min(4.2,distance/dt);
        if(face!==undefined)this.focus=face;
        else if(velocity>.055)this.focus=Math.atan2(dx,dz);
        const error=angle(this.focus-root.rotation.y);
        const rotation=clamp(error*response(10,dt),-6.5*dt,6.5*dt);
        root.rotation.y+=rotation;
        const yaw=root.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
        this.turn=lerp(this.turn,clamp(error,-1,1),response(13,dt));
        this.speed=lerp(this.speed,velocity,response(14,dt));
        this.reach=lerp(this.reach,search?1:0,response(9,dt));
        const pace=smoothstep(this.speed,0,1.4),run=smoothstep(this.speed,1.6,3.7);
        const stride=clamp(.36+.13*this.speed,.38,.725)*root.scale.y*this.timing;
        this.x+=dx;this.z+=dz;
        const moving=velocity>.08;
        const width=(.095-.029*pace+.018*Math.abs(this.turn))*root.scale.x;
        if(this.progress>=1){
            const next=this.legs[1-this.swing];
            const offset=Math.hypot(next.x-this.x-next.side*width*c,next.z-this.z+next.side*width*s);
            if(moving||Math.abs(error)>.07||offset>.035||Math.abs(angle(next.yaw-yaw))>.12){
                this.swing=1-this.swing;
                next.begin();
                this.progress=0;
                const starting=this.speed<velocity*.42;
                this.duration=clamp(stride/Math.max(this.speed,velocity,.1),.154,starting?.27:moving?.46:Math.abs(error)>.8?.166:.22);
            }
        }
        if(this.progress<1){
            const foot=this.legs[this.swing];
            this.duration=Math.min(this.duration,stride/Math.max(velocity,.1));
            const plant=this.legs[1-this.swing];
            const behind=(this.x-plant.x)*s+(this.z-plant.z)*c;
            // Shorten the remaining swing if a burst of speed would drag the planted foot.
            const room=.366*root.scale.z-behind;
            const transfer=moving?(1-this.progress)*distance/Math.max(distance,room+distance):0;
            this.progress=Math.min(1,this.progress+Math.max(dt/this.duration,transfer));
            const t=smoothstep(this.progress,0,1);
            // Predict the landing point so the boot decelerates before contact.
            const ahead=moving?(Math.min(stride*.49,this.speed*this.duration*.49)
                +velocity*this.duration*(1-this.progress))/distance:0;
            const aim=yaw+clamp(error,-.48,.48)*.6;
            foot.x=lerp(foot.fromX,this.x+foot.side*width*Math.cos(aim)+dx*ahead,t);
            foot.z=lerp(foot.fromZ,this.z-foot.side*width*Math.sin(aim)+dz*ahead,t);
            foot.yaw=foot.fromYaw+angle(aim-foot.fromYaw)*t;
        }
        const p=this.progress;
        const rise=Math.sin(p*Math.PI);
        const support=this.legs[1-this.swing].side;
        const sway=support*rise*(.021+.017*pace-.018*run);
        const swing=support*Math.cos(p*Math.PI)*pace;
        const twist=-swing*.105;
        let hipY=.899-.064*pace+.048*rise*pace-.024*run-.079*this.reach;
        for(const leg of this.legs){
            const active=leg===this.legs[this.swing];
            const x=leg.x-this.x,z=leg.z-this.z;
            const hip=leg.thigh.position;
            hip.x=sway+leg.side*.099;
            hip.z=-leg.side*.099*Math.sin(twist);
            leg.dx=(x*c-z*s)/root.scale.x-hip.x;
            leg.dz=(x*s+z*c)/root.scale.z-hip.z;
            // Limit reach during sharp reversals or network corrections.
            const radial=Math.hypot(leg.dx,leg.dz);
            if(radial>.403){leg.dx*=.403/radial;leg.dz*=.403/radial;}
            leg.pitch=active?rise*(.08+.46*pace)*Math.cos(p*Math.PI):0;
            leg.height=.112+(active?rise*(.055+.069*pace+.054*run):0);
            const length=-leg.knee.position.y-leg.ankle.position.y-.003;
            hipY=Math.min(hipY,leg.height+Math.sqrt(length*length-leg.dx**2-leg.dz**2));
        }
        const breath=Math.sin(this.elapsed*2.24*this.timing);
        this.pelvis.position.set(sway,hipY,0);
        this.pelvis.rotation.set(0,twist,-sway*.75);
        this.torso.position.set(sway,hipY+.006+.005*breath,0);
        this.torso.rotation.set(.036*pace+.106*run+.26*this.reach+.009*breath,
            .148*swing+.31*this.turn,-sway*.62-this.turn*.096*pace);
        this.head.rotation.set(-.7*this.torso.rotation.x+.28*this.reach+.016*breath,
            -.72*this.torso.rotation.y+.65*this.turn+.086*Math.sin(this.elapsed*1.14)*(1-pace),
            -.66*this.torso.rotation.z);
        for(const leg of this.legs){
            leg.solve(hipY,yaw);
            const side=leg.side;
            const arc=side*swing;
            const arm=leg.arm;
            arm.position.copy(leg.shoulder).applyQuaternion(this.torso.quaternion).add(this.torso.position);
            arm.rotation.set(lerp(.136+arc*(.34+.16*run)+.19*run,-.74+.09*Math.sin(this.elapsed*6+side),this.reach),
                .23*this.turn-side*.055,side*(.114+.042*run+.015*breath));
            leg.elbow.rotation.x=-.255-.24*pace-.53*run+.141*arc-.33*this.reach;
            leg.wrist.rotation.set(.083*arc-.045*breath,side*.16,side*.065);
        }
    }
}
