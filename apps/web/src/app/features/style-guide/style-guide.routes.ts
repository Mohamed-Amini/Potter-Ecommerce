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
      {
        path: 'typography',
        title: 'Typography · Style guide',
        loadComponent: () => import('./typography/typography').then((module) => module.Typography),
      },
    ],
  },
];
