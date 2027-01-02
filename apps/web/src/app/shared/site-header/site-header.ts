import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { BasketService } from '../../core/basket.service';
import type { Language } from '../language.type';
import { LanguageSwitch } from '../language-switch/language-switch';

const LABELS: Record<
  Language,
  {
    nav: string;
    shop: string;
    care: string;
    contact: string;
    basket: string;
    basketCount: string;
  }
> = {
  en: {
    nav: 'Primary navigation',
    shop: 'Shop',
    care: 'Pickup & care',
    contact: 'Contact',
    basket: 'Basket',
    basketCount: 'Basket, items: {count}',
  },
  ru: {
    nav: 'Основная навигация',
    shop: 'Магазин',
    care: 'Получение и уход',
    contact: 'Контакты',
    basket: 'Корзина',
    basketCount: 'Корзина, товаров: {count}',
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
  protected readonly basket = inject(BasketService);
  readonly lang = input.required<Language>();
  protected readonly labels = computed(() => LABELS[this.lang()]);
  protected readonly basketLabel = computed(() => {
    const count = this.basket.count();
    return count > 0 ? this.labels().basketCount.replace('{count}', String(count)) : null;
  });
  protected readonly links = computed(() => [
    { path: '/shop', label: this.labels().shop },
    { path: '/info', label: this.labels().care },
    { path: '/contact', label: this.labels().contact },
  ]);
}
