import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { Language } from '../language.type';
import { LanguageSwitch } from '../language-switch/language-switch';

const LABELS: Record<
  Language,
  { nav: string; shop: string; care: string; contact: string; orders: string; basket: string }
> = {
  en: {
    nav: 'Primary navigation',
    shop: 'Shop',
    care: 'Pickup & care',
    contact: 'Contact',
    orders: 'My orders',
    basket: 'Basket',
  },
  ru: {
    nav: 'Основная навигация',
    shop: 'Магазин',
    care: 'Получение и уход',
    contact: 'Контакты',
    orders: 'Мои заказы',
    basket: 'Корзина',
  },
};

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, LanguageSwitch],
  templateUrl: './site-header.html',
  styleUrl: './site-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeader {
  readonly lang = input.required<Language>();
  protected readonly labels = computed(() => LABELS[this.lang()]);
  protected readonly links = computed(() => [
    { path: '/shop', label: this.labels().shop },
    { path: '/info', label: this.labels().care },
    { path: '/contact', label: this.labels().contact },
    { path: '/orders', label: this.labels().orders },
  ]);
}
