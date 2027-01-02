import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { SiteFooter } from '../../shared/site-footer/site-footer';
import { SiteHeader } from '../../shared/site-header/site-header';

const COPY = {
  en: {
    title: "Let's talk pottery.",
    intro: "Questions about a piece, your order, or something made just for you? We're here.",
    unavailable: 'The message form is not connected yet.',
    unavailableHelp: 'In the meantime, read how ordering and pickup work.',
    infoTitle: 'Krasnoyarsk, made by hand.',
    infoBody:
      'Pickup is in the city centre. Your meeting point and time are confirmed with your order.',
    infoLink: 'Ordering, pickup & care',
  },
  ru: {
    title: 'Поговорим о керамике.',
    intro: 'Хотите узнать о работе, уточнить заказ или заказать что-то особенное? Напишите нам.',
    unavailable: 'Форма сообщения пока не подключена.',
    unavailableHelp: 'А пока прочитайте, как устроены заказ и получение.',
    infoTitle: 'Красноярск. Ручная работа.',
    infoBody: 'Получение — в центре города. Место и время встречи подтверждаются вместе с заказом.',
    infoLink: 'Заказ, получение и уход',
  },
} as const;

@Component({
  selector: 'app-contact',
  imports: [RouterLink, SiteHeader, SiteFooter],
  templateUrl: './contact.html',
  styleUrl: './contact.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Contact {
  private readonly language = inject(LanguageService);
  protected readonly lang = this.language.current;
  protected readonly copy = computed(() => COPY[this.lang()]);
}
