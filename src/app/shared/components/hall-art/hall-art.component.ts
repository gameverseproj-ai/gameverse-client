import { Component, Input } from '@angular/core';

/** Decorative hall souvenir. All labels and interactions remain in the game UI. */
@Component({
  selector: 'app-hall-art',
  standalone: true,
  templateUrl: './hall-art.component.html',
  styleUrl: './hall-art.component.scss',
})
export class HallArtComponent {
  get artSource() { return '/assets/arcade-art/' + ({snake:'snake-garden',temple:'temple',tetris:'factory',power:'gym'}[this.theme]) + '-v2.jpg'; }
  @Input({required:true}) theme: 'snake' | 'temple' | 'tetris' | 'power' = 'snake';
}
