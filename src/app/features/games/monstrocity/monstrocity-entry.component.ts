import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { MonstrocityComponent } from './monstrocity.component';

// Activate the route before requesting Three.js and the simulation. A failed
// import can then offer a fresh document even after a deployment rotates chunks.
@Component({
  standalone: true,
  imports: [MonstrocityComponent, RouterLink, TranslatePipe],
  template: `
    @defer (on immediate) {
      <app-monstrocity />
    } @placeholder {
      <section>
        <a routerLink="/worlds">← {{ 'Worlds' | t }}</a>
        <h1>Monstrocity</h1>
        <p role="status">{{ 'Preparing the courtyard…' | t }}</p>
      </section>
    } @error {
      <section>
        <a routerLink="/worlds">← {{ 'Worlds' | t }}</a>
        <h1>Monstrocity</h1>
        <p role="alert">{{ 'Monstrocity could not load. Reload to try again.' | t }}</p>
        <button (click)="reload()">{{ 'Retry' | t }}</button>
      </section>
    }
  `,
  styles: [`
    section { position:fixed; inset:0; z-index:100; padding:8vw; display:flex; flex-direction:column;
      align-items:flex-start; justify-content:center; background:linear-gradient(90deg,#13231fed,#13231f55),
      url('/assets/monstrocity/cover.png') center/cover #13231f; color:#fff0cf; }
    h1 { font:normal clamp(32px,6vw,72px) Georgia,serif; margin:0; }
    a { position:absolute; top:6%; color:inherit; }
    button { border:0; border-radius:12px; background:#dfc695; padding:12px 24px; cursor:pointer; }
  `],
})
export class MonstrocityEntryComponent {
  reload() { window.location.reload(); }
}
