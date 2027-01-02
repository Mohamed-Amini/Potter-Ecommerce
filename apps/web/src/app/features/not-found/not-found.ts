import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { SiteFooter } from '../../shared/site-footer/site-footer';
import { SiteHeader } from '../../shared/site-header/site-header';

const COPY = {
  en: {
    title: 'This page is not in the studio.',
    body: "The address may be wrong, or the page may have moved. You can return to the home page or keep looking through the shop's other pages.",
    home: 'Go to Home',
    gallery: 'Gallery',
    info: 'Pickup & care',
    contact: 'Contact',
  },
  ru: {
    title: 'Такой страницы в мастерской нет.',
    body: 'Возможно, адрес указан с ошибкой или страница переехала. Вернитесь на главную или посмотрите другие разделы.',
    home: 'На главную',
    gallery: 'Галерея',
    info: 'Получение и уход',
    contact: 'Контакты',
  },
} as const;

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, SiteHeader, SiteFooter],
  templateUrl: './not-found.html',
  styleUrl: './not-found.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFound {
  private readonly language = inject(LanguageService);
  protected readonly lang = this.language.current;
  protected readonly copy = computed(() => COPY[this.lang()]);
}
