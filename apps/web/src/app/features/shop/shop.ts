import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import type { Category, Product } from '@pottery/shared';
import { forkJoin } from 'rxjs';
import { BasketService } from '../../core/basket.service';
import { CatalogApi } from '../../core/catalog-api.service';
import { LanguageService } from '../../core/language.service';
import { ProductCard } from '../../shared/product-card/product-card';
import { SiteFooter } from '../../shared/site-footer/site-footer';
import { SiteHeader } from '../../shared/site-header/site-header';

const COPY = {
  en: {
    title: 'Everything that survived the kiln.',
    intro:
      'Small batches, one of each shape. When a piece sells it may not come back in the same glaze.',
    all: 'All ceramics',
    filters: 'Filter by category',
    loading: 'Loading the kiln…',
    errorTitle: 'We could not load the shop.',
    errorBody: 'Check your connection and try again.',
    retry: 'Try again',
    emptyTitle: 'No pieces here right now.',
    emptyBody: 'Check back soon.',
    added: 'Added to basket.',
  },
  ru: {
    title: 'Всё, что пережило печь.',
    intro:
      'Небольшие партии — каждая форма особенная. Если изделие продано, оно может не вернуться в той же глазури.',
    all: 'Вся керамика',
    filters: 'Фильтр по категории',
    loading: 'Загружаем мастерскую…',
    errorTitle: 'Не удалось загрузить магазин.',
    errorBody: 'Проверьте соединение и попробуйте ещё раз.',
    retry: 'Попробовать снова',
    emptyTitle: 'Сейчас здесь нет изделий.',
    emptyBody: 'Загляните позже.',
    added: 'Добавлено в корзину.',
  },
} as const;

@Component({
  selector: 'app-shop',
  imports: [SiteHeader, SiteFooter, ProductCard],
  templateUrl: './shop.html',
  styleUrl: './shop.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shop {
  private readonly api = inject(CatalogApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly basket = inject(BasketService);
  private readonly language = inject(LanguageService);
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly lang = this.language.current;
  protected readonly copy = computed(() => COPY[this.lang()]);
  protected readonly products = signal<readonly Product[]>([]);
  protected readonly categories = signal<readonly Category[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly message = signal('');
  protected readonly activeCategory = computed(() => this.query().get('category'));
  protected readonly filteredProducts = computed(() => {
    const slug = this.activeCategory();
    if (slug === null) return this.products();
    const category = this.categories().find((item) => item.slug === slug);
    return category ? this.products().filter((item) => item.categoryId === category.id) : [];
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      products: this.api.getProducts(),
      categories: this.api.getCategories(),
    }).subscribe({
      next: ({ products, categories }) => {
        this.products.set(products);
        this.categories.set(categories);
        this.state.set('ready');
      },
      error: () => {
        this.state.set('error');
      },
    });
  }

  protected selectCategory(slug: string | null): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { category: slug },
      queryParamsHandling: 'merge',
    });
  }

  protected addToBasket(product: Product): void {
    this.basket.add(product.id, product.stockCount);
    this.message.set(this.copy().added);
  }
}
