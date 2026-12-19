import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Author in the coordinates of the original 1774 × 887 character sheet.
// Each section describes a closed 3D volume at a particular height.
type Section = [y:number, left:number, right:number, depth:number, centerZ?:number];
type Point = [number,number,number];
type Surface = 'stone'|'moss'|'bark'|'leaf';
const tiles = {stone:[0,1], moss:[1,1], bark:[0,0], leaf:[1,0]};
export const unit = 1/235;

export class Sculpt {
    private readonly origins=new Map<T.Group,Point>();
    private readonly batches=new Map<T.Group,T.BufferGeometry[]>();
    private readonly paint:T.Texture;
    private readonly grain:T.Texture;
    readonly blink = {value:0};
    readonly skin:T.MeshStandardMaterial;

    constructor(root:T.Group, center:number, floor:number){
        this.origins.set(root,[center,floor,0]);
        const load=(path:string)=>{
            const tex=new T.TextureLoader().load(path);
            tex.colorSpace=T.SRGBColorSpace;
            tex.anisotropy=4;
            return tex;
        };
        this.paint=load('/assets/monstrocity/monster-rig.png');
        this.grain=load('/assets/monstrocity/guardian-surfaces.jpg');
        this.skin=new T.MeshStandardMaterial({map:this.paint,bumpMap:this.paint,roughness:.77});
        this.skin.onBeforeCompile=shader=>{
            shader.uniforms['blinkAmount']=this.blink;
            shader.uniforms['surfaces']={value:this.grain};
            shader.vertexShader='attribute vec3 detail; varying vec3 patchUV;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npatchUV=detail;');
            shader.fragmentShader='uniform sampler2D surfaces; uniform float blinkAmount; varying vec3 patchUV;\n'+shader.fragmentShader;
            shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
                // Close the painted socket along with the moving eyeball.
                vec2 paintedUV=vMapUv;
                if(blinkAmount>0.0){
                    vec2 sheet=vec2(vMapUv.x,1.0-vMapUv.y)*vec2(1774.,887.);
                    vec2 center=sheet.x<900.?vec2(518.,118.):vec2(1291.,197.);
                    vec2 delta=abs(sheet-center)-vec2(32.,0.);
                    float lid=1.-smoothstep(.56,1.,length(delta/vec2(22.,23.)));
                    paintedUV.y-=blinkAmount*lid*clamp((sheet.y-center.y)*7.,-15.,15.)/887.;
                }
                vec4 pigment=texture2D(map,paintedUV);
                vec3 base=texture2D(surfaces,patchUV.xy).rgb;
                float cover=smoothstep(.07,.68,patchUV.z)*smoothstep(.48,.98,pigment.a);
                vec3 albedo=mix(base*.79,pigment.rgb,cover);
                // Let moss creep over the upper edges of exposed granite.
                if(patchUV.x<.5 && patchUV.y>.5 && patchUV.z==0.0){
                    vec3 moss=texture2D(surfaces,patchUV.xy+vec2(.5,0.)).rgb;
                    float height=patchUV.y+.19*moss.g-.08*base.r;
                    albedo=mix(base*(patchUV.y-.12),moss*.83,smoothstep(.79,.87,height));
                }
                diffuseColor.rgb*=albedo*.82;
                totalEmissiveRadiance+=albedo*.37;
            `).replace('#include <normal_fragment_maps>',`
                float relief=dot(sqrt(albedo),vec3(.28,.57,.15));
                normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(relief),dFdy(relief))*.46,faceDirection);
            `);
        };
    }

    joint(parent:T.Group,x:number,y:number,z:number){
        const [px,py,pz]=this.origins.get(parent)!;
        const g=new T.Group();
        g.position.set((x-px)*unit,(py-y)*unit,(z-pz)*unit);
        this.origins.set(g,[x,y,z]);
        parent.add(g);
        return g;
    }

    private add(parent:T.Group, geo:T.BufferGeometry){
        if(!this.batches.has(parent)) this.batches.set(parent,[]);
        this.batches.get(parent)!.push(geo);
    }

    section(parent:T.Group, surface:Surface, rows:Section[], painted=true, radius=1){
        const [x0,y0,z0]=this.origins.get(parent)!;
        const [u,v]=tiles[surface];
        const positions:number[]=[], uv:number[]=[], detail:number[]=[], indices:number[]=[];
        const n=32;
        rows.forEach(([y,left,right,d,z=0],j)=>{
            for(let i=0;i<=n;i++){
                const t=i/n, a=(t-.5)*Math.PI*2;
                const sx=Math.sin(a), front=Math.cos(a);
                const x=(left+right)/2+sx*(right-left)/2;
                const ripple=.03*Math.sin(.11*x+.07*y)*Math.sin(5*a+y*.027);
                const depth=z+d*(front*(1+ripple));
                positions.push((x-x0)*unit,(y0-y)*unit,(depth-z0)*unit);
                uv.push(x/1774,1-y/887);
                detail.push((u+.025+.95*t)*.5,(v+.975-.95*j/(rows.length-1))*.5,painted?front*radius:0);
                if(j && i){
                    const k=j*(n+1)+i;
                    indices.push(k-n-2,k-1,k,k-n-2,k,k-n-1);
                }
            }
        });
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        geo.setAttribute('detail',new T.Float32BufferAttribute(detail,3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        this.add(parent,geo);
    }

    oval(parent:T.Group,surface:Surface,x:number,y:number,z:number,w:number,h:number,d:number,painted=true){
        const rows:Section[]=[];
        for(let i=0;i<=12;i++){
            const a=i*Math.PI/12, span=Math.sin(a);
            rows.push([y-h*Math.cos(a),x-w*span,x+w*span,d*span,z]);
        }
        this.section(parent,surface,rows,painted);
    }

    cord(parent:T.Group,surface:Surface,r:number,points:Point[]){
        const [x,y,z]=this.origins.get(parent)!;
        const [u,v]=tiles[surface];
        const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[0]-x,y-p[1],p[2]-z).multiplyScalar(unit)));
        const geo=new T.TubeGeometry(curve,14,r*unit,8,false);
        const uv=geo.getAttribute('uv'), data:number[]=[];
        for(let i=0;i<uv.count;i++) data.push((u+.05+.9*uv.getY(i))*.5,(v+.05+.9*uv.getX(i))*.5,0);
        geo.setAttribute('detail',new T.Float32BufferAttribute(data,3));
        this.add(parent,geo);
    }

    finish(){
        for(const [joint,parts] of this.batches){
            const mesh=new T.Mesh(mergeGeometries(parts),this.skin);
            mesh.castShadow=mesh.receiveShadow=true;
            joint.add(mesh);
            parts.forEach(p=>p.dispose());
        }
        this.batches.clear();
        this.origins.clear();
    }
    dispose(){
        this.paint.dispose();
        this.grain.dispose();
        this.skin.dispose();
    }
}

export interface Anatomy {
    body:T.Group;head:T.Group;
    arms:T.Group[]; elbows:T.Group[]; hands:T.Group[];
    legs:T.Group[]; knees:T.Group[]; ankles:T.Group[];
    eyes:T.Group[]; ears:T.Group[];
}
