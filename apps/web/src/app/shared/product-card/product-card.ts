import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Product } from '@pottery/shared';
import { formatPrice } from '../../core/format-price';
import type { Language } from '../language.type';

const COPY = {
  en: {
    add: 'Add to basket',
    soldOut: 'Sold out',
    available: 'available',
  },
  ru: {
    add: 'В корзину',
    soldOut: 'Нет в наличии',
    available: 'в наличии',
  },
} as const;

@Component({
  selector: 'app-product-card',
  imports: [RouterLink],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  readonly product = input.required<Product>();
  readonly lang = input.required<Language>();
  readonly add = output<Product>();

  protected readonly copy = computed(() => COPY[this.lang()]);
  protected readonly price = computed(() => formatPrice(this.product().priceMinor));
  protected readonly image = computed(() => this.product().images[0] ?? null);
  protected readonly soldOut = computed(() => this.product().stockCount === 0);
}
