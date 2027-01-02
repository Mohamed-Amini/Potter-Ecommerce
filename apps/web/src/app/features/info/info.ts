import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { SiteFooter } from '../../shared/site-footer/site-footer';
import { SiteHeader } from '../../shared/site-header/site-header';

interface InfoSection {
  readonly title: string;
  readonly steps?: readonly string[];
  readonly paragraphs?: readonly string[];
  readonly faqs?: readonly { readonly question: string; readonly answer: string }[];
}

interface InfoCopy {
  readonly title: string;
  readonly intro: string;
  readonly sections: readonly InfoSection[];
  readonly contact: string;
}

const COPY: Record<'en' | 'ru', InfoCopy> = {
  en: {
    title: 'Ordering, pickup and care',
    intro:
      'Everything you need to know before you order: handmade pottery, local pickup, and a simple way to stay in touch.',
    sections: [
      {
        title: 'How to order',
        steps: [
          'Choose your pieces and add them to the basket.',
          'Enter your name, email and phone. Telegram and a note are optional.',
          'Tell us your preferred pickup time. Alina confirms the time with you.',
          'Send your request. Alina will contact you to arrange payment and pickup.',
        ],
      },
      {
        title: 'Payment',
        paragraphs: [
          'After you send your request, Alina will contact you to arrange payment. No payment is taken on this website.',
        ],
      },
      {
        title: 'Pickup',
        paragraphs: [
          "Pickup is free in central Krasnoyarsk. Tell us a preferred time at checkout; Alina will confirm it with you. We'll email the meeting point once payment is arranged.",
          'All times are Krasnoyarsk time. Delivery to other cities is not available yet.',
        ],
      },
      {
        title: 'If something is wrong',
        paragraphs: [
          "Write to us with your order number and a photo of the issue. We'll look into it and help with the next step.",
        ],
      },
      {
        title: 'Care',
        paragraphs: [
          'Wash gently with a soft sponge and avoid sudden temperature changes. Follow the individual care notes on each piece.',
        ],
      },
      {
        title: 'Questions people ask',
        faqs: [
          { question: 'Can I change my order?', answer: 'Contact us before preparation begins.' },
          {
            question: 'Do you ship to other cities?',
            answer: 'Not yet — pickup is in central Krasnoyarsk.',
          },
          {
            question: 'What if a piece sells out?',
            answer: 'Handmade batches vary; ask about a similar piece.',
          },
          { question: 'Do I need an account?', answer: 'No. Checkout is a guest order request.' },
        ],
      },
    ],
    contact: 'Contact the studio',
  },
  ru: {
    title: 'Заказ, получение и уход',
    intro:
      'Всё, что нужно знать перед заказом: керамика ручной работы, получение в центре и удобная связь.',
    sections: [
      {
        title: 'Как заказать',
        steps: [
          'Выберите изделия и добавьте их в корзину.',
          'Укажите имя, email и телефон. Telegram и примечание — по желанию.',
          'Укажите желаемое время получения. Алина подтвердит его.',
          'Отправьте заявку. Алина свяжется с вами, чтобы согласовать оплату и получение.',
        ],
      },
      {
        title: 'Оплата',
        paragraphs: [
          'После заявки Алина свяжется с вами, чтобы согласовать оплату. На сайте оплата пока не взимается.',
        ],
      },
      {
        title: 'Получение',
        paragraphs: [
          'Получение бесплатно в центре Красноярска. Укажите желаемое время при оформлении; Алина подтвердит его. Адрес и время встречи мы пришлём после согласования оплаты.',
          'Всё время — красноярское. Доставки в другие города пока нет.',
        ],
      },
      {
        title: 'Если что-то не так',
        paragraphs: [
          'Напишите нам номер заказа и приложите фото проблемы. Мы разберёмся и поможем.',
        ],
      },
      {
        title: 'Уход',
        paragraphs: [
          'Мойте мягкой губкой и избегайте резких перепадов температуры. Рекомендации для конкретной работы указаны на её странице.',
        ],
      },
      {
        title: 'Частые вопросы',
        faqs: [
          { question: 'Можно изменить заказ?', answer: 'Напишите нам до начала подготовки.' },
          {
            question: 'Есть доставка в другие города?',
            answer: 'Пока нет — получение в центре Красноярска.',
          },
          {
            question: 'Что делать, если работу купили?',
            answer: 'Партии отличаются; спросите о похожей работе.',
          },
          { question: 'Нужен аккаунт?', answer: 'Нет. Заказ оформляется без регистрации.' },
        ],
      },
    ],
    contact: 'Связаться с мастерской',
  },
};

@Component({
  selector: 'app-info',
  imports: [RouterLink, SiteHeader, SiteFooter],
  templateUrl: './info.html',
  styleUrl: './info.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Info {
  private readonly language = inject(LanguageService);
  protected readonly lang = this.language.current;
  protected readonly copy = computed(() => COPY[this.lang()]);
}
