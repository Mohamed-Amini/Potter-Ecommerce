import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'styleguide' },
  {
    path: 'home',
    title: 'Pottery',
    loadComponent: () => import('./features/studio/studio').then((module) => module.Studio),
  },
  {
    path: 'about',
    title: 'About · Pottery',
    loadComponent: () => import('./features/studio/studio').then((module) => module.Studio),
  },
  {
    path: 'gallery',
    title: 'Gallery · Pottery',
    loadComponent: () => import('./features/studio/studio').then((module) => module.Studio),
  },
  {
    path: 'styleguide',
    loadChildren: () =>
      import('./features/style-guide/style-guide.routes').then((module) => module.styleGuideRoutes),
  },
  { path: '**', redirectTo: 'styleguide' },
];
