import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Language } from '../language.type';

const COPY = {
  en: {
    tagline: 'Handmade ceramics for everyday rituals.',
    explore: 'Explore',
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
    explore: 'Смотреть',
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
  readonly lang = input.required<Language>();
  protected readonly copy = computed(() => COPY[this.lang()]);
  protected readonly year = new Date().getFullYear();
}
