import type { Routes } from '@angular/router';
import { StyleGuide } from './style-guide';

export const styleGuideRoutes: Routes = [
  {
    path: '',
    component: StyleGuide,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'colours' },
      {
        path: 'colours',
        title: 'Colours · Style guide',
        loadComponent: () => import('./colours/colours').then((module) => module.Colours),
      },
    ],
  },
];
