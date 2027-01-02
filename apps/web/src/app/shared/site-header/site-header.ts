import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { Language } from '../language.type';
import { LanguageSwitch } from '../language-switch/language-switch';

const LABELS: Record<Language, { nav: string; care: string; contact: string; basket: string }> = {
  en: {
    nav: 'Primary navigation',
    care: 'Pickup & care',
    contact: 'Contact',
    basket: 'Basket',
  },
  ru: {
    nav: 'Основная навигация',
    care: 'Получение и уход',
    contact: 'Контакты',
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
    { path: '/info', label: this.labels().care },
    { path: '/contact', label: this.labels().contact },
  ]);
}
