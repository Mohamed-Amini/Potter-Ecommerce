import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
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
    path: 'shop',
    title: 'Shop · Pottery',
    loadComponent: () => import('./features/shop/shop').then((module) => module.Shop),
  },
  {
    path: 'shop/:id',
    title: 'Product · Pottery',
    loadComponent: () =>
      import('./features/product-detail/product-detail').then((module) => module.ProductDetail),
  },
  {
    path: 'basket',
    title: 'Basket · Pottery',
    loadComponent: () => import('./features/basket/basket').then((module) => module.Basket),
  },
  {
    path: 'info',
    title: 'Pickup & care · Pottery',
    loadComponent: () => import('./features/info/info').then((module) => module.Info),
  },
  {
    path: 'contact',
    title: 'Contact · Pottery',
    loadComponent: () => import('./features/contact/contact').then((module) => module.Contact),
  },
  {
    path: 'styleguide',
    loadChildren: () =>
      import('./features/style-guide/style-guide.routes').then((module) => module.styleGuideRoutes),
  },
  {
    path: '**',
    title: 'Page not found · Pottery',
    loadComponent: () => import('./features/not-found/not-found').then((module) => module.NotFound),
  },
];
