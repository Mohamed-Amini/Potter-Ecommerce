import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type { Category } from '@pottery/shared';
import { catchError, of } from 'rxjs';
import { CatalogApi } from '../../core/catalog-api.service';
import type { Language } from '../language.type';

const COPY = {
  en: {
    tagline: 'Handmade ceramics for everyday rituals.',
    explore: 'Explore',
    allCeramics: 'All ceramics',
    gallery: 'Gallery',
    studio: 'The studio',
    about: 'About us',
    customOrders: 'Custom orders',
    contact: 'Contact',
    rights: 'All rights reserved.',
    backToTop: 'Back to top ↑',
  },
  ru: {
    tagline: 'Керамика ручной работы на каждый день.',
    explore: 'Магазин',
    allCeramics: 'Вся керамика',
    gallery: 'Галерея',
    studio: 'Мастерская',
    about: 'О мастерской',
    customOrders: 'На заказ',
    contact: 'Контакты',
    rights: 'Все права защищены.',
    backToTop: 'Наверх ↑',
  },
} as const;

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  private readonly catalog = inject(CatalogApi);
  readonly lang = input.required<Language>();
  protected readonly copy = computed(() => COPY[this.lang()]);
  protected readonly year = new Date().getFullYear();
  protected readonly categories = toSignal(
    this.catalog.getCategories().pipe(catchError(() => of([]))),
    { initialValue: [] as Category[] },
  );
}
