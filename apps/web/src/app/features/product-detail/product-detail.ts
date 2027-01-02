import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { Product } from '@pottery/shared';
import type { HttpErrorResponse } from '@angular/common/http';
import { BasketService } from '../../core/basket.service';
import { CatalogApi } from '../../core/catalog-api.service';
import { formatPrice } from '../../core/format-price';
import { LanguageService } from '../../core/language.service';
import { SiteFooter } from '../../shared/site-footer/site-footer';
import { SiteHeader } from '../../shared/site-header/site-header';

const COPY = {
  en: {
    shop: 'Shop',
    loading: 'Loading this piece…',
    notFound: 'We could not find this piece.',
    notFoundHelp:
      'It may be sold or no longer in the catalog. Browse the shop for pieces that are available now.',
    errorTitle: 'We could not load this piece.',
    errorBody: 'Check your connection and try again.',
    retry: 'Try again',
    back: 'Back to the shop',
    add: 'Add to basket',
    soldOut: 'Sold out',
    available: 'available',
    pickupTitle: 'Free city-centre pickup',
    pickupBody:
      'Pickup is in central Krasnoyarsk. Your meeting point and time are confirmed with your order.',
    careTitle: 'Care',
    careBody: 'Wash with a soft sponge. Avoid sudden temperature changes.',
    question: 'Questions about this piece?',
    added: 'Added to basket.',
  },
  ru: {
    shop: 'Магазин',
    loading: 'Загружаем изделие…',
    notFound: 'Не удалось найти это изделие.',
    notFoundHelp:
      'Возможно, оно продано или больше не представлено в каталоге. Посмотрите доступные изделия в магазине.',
    errorTitle: 'Не удалось загрузить изделие.',
    errorBody: 'Проверьте соединение и попробуйте ещё раз.',
    retry: 'Попробовать снова',
    back: 'Вернуться в магазин',
    add: 'В корзину',
    soldOut: 'Нет в наличии',
    available: 'в наличии',
    pickupTitle: 'Бесплатное получение в центре Красноярска',
    pickupBody:
      'Получение — в центре Красноярска. Место и время встречи подтверждаются вместе с заказом.',
    careTitle: 'Уход',
    careBody: 'Мойте мягкой губкой. Избегайте резких перепадов температуры.',
    question: 'Есть вопрос об этом изделии?',
    added: 'Добавлено в корзину.',
  },
} as const;

@Component({
  selector: 'app-product-detail',
  imports: [RouterLink, SiteHeader, SiteFooter],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductDetail {
  private readonly api = inject(CatalogApi);
  private readonly route = inject(ActivatedRoute);
  private readonly basket = inject(BasketService);
  private readonly language = inject(LanguageService);
  private readonly id = toSignal(this.route.paramMap, { requireSync: true });

  protected readonly lang = this.language.current;
  protected readonly copy = computed(() => COPY[this.lang()]);
  protected readonly product = signal<Product | null>(null);
  protected readonly state = signal<'loading' | 'ready' | 'not-found' | 'error'>('loading');
  protected readonly message = signal('');

  constructor() {
    effect(() => {
      const id = this.id().get('id');
      if (id) this.load(id);
    });
  }

  protected retry(): void {
    const id = this.id().get('id');
    if (id) this.load(id);
  }

  protected addToBasket(product: Product): void {
    this.basket.add(product.id, product.stockCount);
    this.message.set(this.copy().added);
  }

  protected price(product: Product): string {
    return formatPrice(product.priceMinor);
  }

  protected primaryImage(product: Product): string | null {
    return product.images[0] ?? null;
  }

  private load(id: string): void {
    this.state.set('loading');
    this.api.getProduct(id).subscribe({
      next: (product) => {
        this.product.set(product);
        this.state.set('ready');
      },
      error: (error: HttpErrorResponse) => {
        this.state.set(error.status === 404 ? 'not-found' : 'error');
      },
    });
  }
}
