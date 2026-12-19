import { MonstrocityEntryComponent } from './features/games/monstrocity/monstrocity-entry.component';
import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'worlds', pathMatch: 'full' },
  {
    path: 'world',
    loadChildren: () =>
      import('./features/world/world.routes').then((m) => m.WORLD_ROUTES),
  },
  { path: 'home', redirectTo: 'worlds', pathMatch: 'full' },
  {
    path: 'worlds',
    loadChildren: () =>
      import('./features/worlds/worlds.routes').then((m) => m.WORLDS_ROUTES),
  },
  { path: 'games/monstrocity', component: MonstrocityEntryComponent, pathMatch: 'full' },
  {
    path: 'games',
    loadChildren: () =>
      import('./features/games/games.routes').then((m) => m.GAMES_ROUTES),
  },
  {
    path: 'collections',
    loadChildren: () =>
      import('./features/collections/collections.routes').then((m) => m.COLLECTIONS_ROUTES),
  },
  {
    path: 'profile',
    loadChildren: () =>
      import('./features/profile/profile.routes').then((m) => m.PROFILE_ROUTES),
  },
  { path: '**', redirectTo: 'worlds' },
];
