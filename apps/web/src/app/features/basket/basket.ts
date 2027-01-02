import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Product } from '@pottery/shared';
import { BasketService } from '../../core/basket.service';
import { CatalogApi } from '../../core/catalog-api.service';
import { formatPrice } from '../../core/format-price';
import { LanguageService } from '../../core/language.service';
import { SiteFooter } from '../../shared/site-footer/site-footer';
import { SiteHeader } from '../../shared/site-header/site-header';
import type { BasketRow } from './basket.type';

const COPY = {
  en: {
    title: 'Your basket',
    intro: 'A few pieces, ready for their next home.',
    loading: 'Checking your basket…',
    errorTitle: 'We could not check your basket.',
    errorBody: 'Check your connection and try again.',
    retry: 'Try again',
    remove: 'Remove',
    quantity: 'Quantity:',
    decrease: 'Decrease quantity of {name}',
    increase: 'Increase quantity of {name}',
    unavailable: 'Unavailable piece',
    unavailableNote: 'This piece is no longer in the catalog.',
    soldOut: 'Sold out.',
    stockNote: 'Only {count} left. Update the quantity to continue.',
    setStock: 'Set quantity to {count}',
    summary: 'Order summary',
    items: 'Items',
    pickup: 'City-centre pickup',
    free: 'Free',
    total: 'Total',
    checkout: 'Continue to checkout',
    keepBrowsing: 'Keep browsing',
    note: 'No account needed. Pickup is in central Krasnoyarsk.',
    resolve: 'Some items need your attention before checkout.',
    emptyTitle: 'Your basket is waiting.',
    emptySubtitle: 'Find a piece that feels like yours.',
    emptyCardTitle: 'Small batches. Everyday favourites.',
    emptyCardBody: 'Browse the current collection, then come back here to arrange pickup.',
    explore: 'Explore the shop',
  },
  ru: {
    title: 'Ваша корзина',
    intro: 'Работы, готовые стать частью вашего дома.',
    loading: 'Проверяем корзину…',
    errorTitle: 'Не удалось проверить корзину.',
    errorBody: 'Проверьте соединение и попробуйте ещё раз.',
    retry: 'Попробовать снова',
    remove: 'Убрать',
    quantity: 'Количество:',
    decrease: 'Уменьшить количество: {name}',
    increase: 'Увеличить количество: {name}',
    unavailable: 'Недоступное изделие',
    unavailableNote: 'Этого изделия больше нет в каталоге.',
    soldOut: 'Нет в наличии.',
    stockNote: 'Осталось только {count}. Обновите количество, чтобы продолжить.',
    setStock: 'Установить количество: {count}',
    summary: 'Ваш заказ',
    items: 'Товары',
    pickup: 'Получение в центре',
    free: 'Бесплатно',
    total: 'Итого',
    checkout: 'Оформить заказ',
    keepBrowsing: 'Продолжить выбор',
    note: 'Без регистрации. Получение в центре Красноярска.',
    resolve: 'Некоторые изделия требуют внимания перед оформлением заказа.',
    emptyTitle: 'Ваша корзина пока пуста.',
    emptySubtitle: 'Найдите работу, которая станет вашей.',
    emptyCardTitle: 'Небольшие партии. Любимые вещи.',
    emptyCardBody: 'Посмотрите коллекцию и возвращайтесь сюда, чтобы оформить получение.',
    explore: 'Посмотреть коллекцию',
  },
} as const;

@Component({
  selector: 'app-basket',
  imports: [RouterLink, SiteHeader, SiteFooter],
  templateUrl: './basket.html',
  styleUrl: './basket.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Basket {
  private readonly catalog = inject(CatalogApi);
  private readonly basket = inject(BasketService);
  private readonly language = inject(LanguageService);

  protected readonly lang = this.language.current;
  protected readonly copy = computed(() => COPY[this.lang()]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly products = signal<readonly Product[]>([]);
  protected readonly rows = computed<readonly BasketRow[]>(() => {
    const products = new Map<string, Product>(
      this.products().map((product): [string, Product] => [product.id, product]),
    );
    return this.basket.items().map((line) => {
      const product = products.get(line.productId) ?? null;
      return {
        productId: line.productId,
        quantity: line.quantity,
        product,
        lineTotalMinor: product ? product.priceMinor * line.quantity : null,
      };
    });
  });
  protected readonly subtotalMinor = computed(() =>
    this.rows().reduce((total, row) => total + (row.lineTotalMinor ?? 0), 0),
  );
  protected readonly totalLabel = computed(() =>
    this.rows().some((row) => row.lineTotalMinor !== null)
      ? formatPrice(this.subtotalMinor())
      : '—',
  );
  protected readonly hasIssues = computed(() =>
    this.rows().some((row) => !row.product || row.quantity > row.product.stockCount),
  );

  constructor() {
    if (this.basket.items().length === 0) {
      this.state.set('ready');
    } else {
      this.load();
    }
  }

  protected load(): void {
    this.state.set('loading');
    this.catalog.getProducts().subscribe({
      next: (products) => {
        this.products.set(products);
        this.state.set('ready');
      },
      error: () => {
        this.state.set('error');
      },
    });
  }

  protected price(priceMinor: number): string {
    return formatPrice(priceMinor);
  }

  protected increaseLabel(name: string): string {
    return this.copy().increase.replace('{name}', name);
  }

  protected decreaseLabel(name: string): string {
    return this.copy().decrease.replace('{name}', name);
  }

  protected stockNote(count: number): string {
    return this.copy().stockNote.replace('{count}', String(count));
  }

  protected setStockLabel(count: number): string {
    return this.copy().setStock.replace('{count}', String(count));
  }

  protected canIncrease(row: BasketRow): boolean {
    return row.product !== null && row.quantity < Math.min(row.product.stockCount, 99);
  }

  protected canDecrease(row: BasketRow): boolean {
    return row.product !== null && row.product.stockCount > 0 && row.quantity > 1;
  }

  protected increment(row: BasketRow): void {
    if (row.product) {
      this.basket.setQuantity(row.productId, row.quantity + 1, row.product.stockCount);
    }
  }

  protected decrement(row: BasketRow): void {
    if (row.product) {
      this.basket.setQuantity(row.productId, row.quantity - 1, row.product.stockCount);
    }
  }

  protected applyStockLimit(row: BasketRow): void {
    if (row.product && row.product.stockCount > 0) {
      const quantity = Math.min(row.product.stockCount, 99);
      this.basket.setQuantity(row.productId, quantity, row.product.stockCount);
    }
  }

  protected remove(productId: string): void {
    this.basket.remove(productId);
  }
}
