import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'styleguide',
    loadChildren: () =>
      import('./features/style-guide/style-guide.routes').then((module) => module.styleGuideRoutes),
  },
];
