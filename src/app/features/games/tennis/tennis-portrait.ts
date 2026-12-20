import * as T from 'three';
import { Athlete } from './tennis-athlete';
import { Look } from './tennis-wardrobe';

// One temporary renderer for all ten thumbnails and the fitted outfit.
export class PortraitStudio {
  private renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  private scene=new T.Scene();
  private camera=new T.OrthographicCamera(-1,1,1,-1,.1,20);
  constructor(){
    const key=new T.DirectionalLight(0xffead4,2.4);
    key.position.set(3,5,4);
    const rim=new T.DirectionalLight(0x8cefff,3.4);
    rim.position.set(-3,3,-3);
    this.scene.add(key,rim,new T.HemisphereLight(0xfff7ff,0xdac0e9,1.8));
  }
  draw(look:Look,icon=false):string{
    const model=new Athlete(look);
    model.root.position.set(icon?0:.12,0,0);
    if(icon)model.hideRacket();
    this.scene.add(model.root);
    model.root.rotation.y=icon?.16:.33;
    this.renderer.setSize(icon?144:480,icon?144:480,false);
    const y=icon?1.68:1.16;
    this.camera.zoom=icon?1.38:.78;
    this.camera.position.set(0,y+.68,6);
    this.camera.lookAt(0,y,0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene,this.camera);
    model.dispose();
    return this.renderer.domElement.toDataURL();
  }
  destroy(){
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
