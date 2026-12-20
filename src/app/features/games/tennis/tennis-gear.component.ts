import { Component, afterNextRender, computed, input, output, signal } from '@angular/core';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TennisRacket, RacketId, TennisProfile } from './tennis.api';
import { ATHLETES, DEFAULT_LOOK, DEMO_OFFERS, Look, Offer, quote, Selection, Slot, SLOTS, STYLES, validLook } from './tennis-wardrobe';
import { PortraitStudio } from './tennis-portrait';

@Component({
  selector: 'app-tennis-gear',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './tennis-gear.component.html',
  styleUrl: './tennis-gear.component.scss',
})
export class TennisGearComponent {
  readonly profile = input<TennisProfile | null>(null);
  readonly mock = input(false);
  readonly busy = input(false);
  readonly equip = output<RacketId>();
  readonly rackets = input<TennisRacket[]>([]);
  readonly offers = input<Offer[]>();
  readonly sessionLook = input<Look>();
  readonly dress = output<Selection>();
  readonly athletes=ATHLETES;
  readonly slots=SLOTS;
  readonly labels={kit:'Outfit',head:'Headwear',shoes:'Shoes'};
  readonly wardrobe=signal(true);
  readonly icons=signal<string[]>([]);
  readonly current=computed(()=>{
    const value=this.sessionLook() ?? this.profile()?.look;
    return validLook(value)?value:DEFAULT_LOOK;
  });
  private readonly draft=signal<Look|null>(null);
  readonly look=computed(()=>this.draft() ?? this.current());
  readonly name=computed(()=>ATHLETES.find(a=>a.id===this.look().athlete)!.name);
  private readonly studio=signal<PortraitStudio|null>(null);
  readonly preview=computed(()=>this.studio()?.draw(this.look()));
  private readonly catalog=computed(()=>this.offers() ?? DEMO_OFFERS.filter(o=>!o.price));
  private readonly owned=computed(()=>this.profile()?.ownedCosmetics ?? []);
  readonly price=computed(()=>quote(this.look(),this.catalog(),this.owned()));
  readonly changed=computed(()=>this.current().athlete!==this.look().athlete ||
    SLOTS.some(slot=>this.current()[slot]!==this.look()[slot]));

  constructor(){
    afterNextRender(()=>{
      try {
        const studio=new PortraitStudio();
        this.studio.set(studio);
        this.icons.set(ATHLETES.map(a=>studio.draw({...DEFAULT_LOOK,athlete:a.id},true)));
      } catch {
        this.studio()?.destroy();
        this.studio.set(null);
      }
    });
  }
  options(slot:Slot){
    return Object.entries(STYLES[slot]).flatMap(([id,color])=>{
      const price=this.owned().includes(id)?0:this.catalog().find(o=>o.id===id)?.price;
      if(price===undefined || !Number.isSafeInteger(price) || price<0)return [];
      return [{id,price,color:'#'+color.toString(16).padStart(6,'0')}];
    });
  }
  choose(slot:keyof Look,id:string){
    this.draft.set({...this.look(),[slot]:id});
  }
  apply(){
    const expectedPrice=this.price();
    if(expectedPrice===null || !this.changed() || this.busy() || !this.profile() ||
      expectedPrice>this.profile()!.coins)return;
    this.dress.emit({look:this.look(),expectedPrice});
  }
  ngOnDestroy(){this.studio()?.destroy();}
}
