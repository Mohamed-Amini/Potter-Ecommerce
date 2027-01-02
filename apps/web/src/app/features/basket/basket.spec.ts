import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Category, Product } from '@pottery/shared';
import { of, throwError } from 'rxjs';
import type { Observable } from 'rxjs';
import { BasketService } from '../../core/basket.service';
import { CatalogApi } from '../../core/catalog-api.service';
import { Basket } from './basket';

const CATEGORY: Category = {
  id: '22222222-2222-4222-8222-222222222222' as Category['id'],
  slug: 'mugs',
  name: 'Mugs',
};
const MUG: Product = {
  id: '11111111-1111-4111-8111-111111111111' as Product['id'],
  categoryId: CATEGORY.id,
  slug: 'test-mug',
  name: 'Test mug',
  description: 'A test product',
  material: 'Stoneware',
  sizeLabel: '300 ml',
  priceMinor: 160000,
  currency: 'RUB',
  stockCount: 5,
  images: ['https://example.com/test-mug.jpg'],
};
const VASE: Product = {
  ...MUG,
  id: '33333333-3333-4333-8333-333333333333' as Product['id'],
  slug: 'test-vase',
  name: 'Test vase',
  priceMinor: 620000,
  stockCount: 4,
};

class CatalogStub {
  products: Product[] = [MUG, VASE];
  fail = false;
  productCalls = 0;

  getProducts(): Observable<Product[]> {
    this.productCalls += 1;
    return this.fail ? throwError(() => new Error('offline')) : of(this.products);
  }

  getCategories(): Observable<Category[]> {
    return of([CATEGORY]);
  }

  getProduct(): Observable<Product> {
    return of(MUG);
  }
}

const text = (element: Element | null): string =>
  (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
const money = (value: string | null | undefined): string => (value ?? '').replace(/\s/g, '');

describe('Basket', () => {
  let catalog: CatalogStub;
  let basket: BasketService;

  beforeEach(async () => {
    localStorage.clear();
    catalog = new CatalogStub();
    await TestBed.configureTestingModule({
      imports: [Basket],
      providers: [provideRouter([]), { provide: CatalogApi, useValue: catalog }],
    }).compileComponents();
    basket = TestBed.inject(BasketService);
  });

  it('shows the empty state without checking the catalog', async () => {
    const fixture = TestBed.createComponent(Basket);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('h1')?.textContent).toContain('Your basket is waiting.');
    expect(text(page)).toContain('Small batches. Everyday favourites.');
    expect(page.querySelector('.basket-empty__explore')?.getAttribute('href')).toBe('/shop');
    expect(catalog.productCalls).toBe(0);
  });

  it('shows current prices, totals, and an accurate header count', async () => {
    basket.add(MUG.id, MUG.stockCount);
    basket.add(MUG.id, MUG.stockCount);
    basket.add(VASE.id, VASE.stockCount);
    const fixture = TestBed.createComponent(Basket);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('h1')?.textContent).toContain('Your basket');
    expect(page.querySelectorAll('.basket-line').length).toBe(2);
    expect(text(page.querySelector('.basket-summary__lines'))).toContain('Test mug × 2');
    expect(money(page.querySelector('.basket-summary__total dd')?.textContent)).toBe('9400₽');
    expect(page.querySelector('.basket__count')?.textContent).toContain('3');
  });

  it('updates a quantity and recalculates the total', async () => {
    basket.add(MUG.id, MUG.stockCount);
    basket.add(MUG.id, MUG.stockCount);
    basket.add(VASE.id, VASE.stockCount);
    const fixture = TestBed.createComponent(Basket);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const plus = page.querySelectorAll<HTMLButtonElement>('.basket-line .stepper button')[1];
    if (!plus) throw new Error('Increase button is missing');

    plus.click();
    await fixture.whenStable();

    expect(page.querySelector('.basket-line output')?.textContent).toContain('3');
    expect(money(page.querySelector('.basket-summary__total dd')?.textContent)).toBe('11000₽');
    expect(basket.items()[0]?.quantity).toBe(3);
  });

  it('removes lines and returns to the empty state', async () => {
    basket.add(MUG.id, MUG.stockCount);
    const fixture = TestBed.createComponent(Basket);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const remove = page.querySelector<HTMLButtonElement>('.basket-line__remove');
    if (!remove) throw new Error('Remove button is missing');

    remove.click();
    await fixture.whenStable();

    expect(page.querySelector('h1')?.textContent).toContain('Your basket is waiting.');
    expect(basket.items()).toEqual([]);
  });

  it('identifies a stock decrease and offers a quantity update', async () => {
    basket.setQuantity(MUG.id, 4, MUG.stockCount);
    catalog.products = [{ ...MUG, stockCount: 2 }];
    const fixture = TestBed.createComponent(Basket);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(text(page)).toContain('Only 2 left. Update the quantity to continue.');
    expect(text(page.querySelector('.basket-summary__warning'))).toContain(
      'Some items need your attention before checkout.',
    );
    const adjust = page.querySelector<HTMLButtonElement>('.basket-line__adjust');
    if (!adjust) throw new Error('Stock adjust button is missing');
    adjust.click();
    await fixture.whenStable();

    expect(page.querySelector('.basket-line output')?.textContent).toContain('2');
    expect(text(page)).not.toContain('Only 2 left.');
    expect(basket.items()[0]?.quantity).toBe(2);
    expect(money(page.querySelector('.basket-summary__total dd')?.textContent)).toBe('3200₽');
  });

  it('keeps a missing product identifiable and lets the customer remove it', async () => {
    basket.add('missing-product', 5);
    const fixture = TestBed.createComponent(Basket);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(text(page)).toContain('Unavailable piece');
    expect(text(page)).toContain('This piece is no longer in the catalog.');
    expect(text(page)).toContain('Some items need your attention before checkout.');
    expect(money(page.querySelector('.basket-summary__total dd')?.textContent)).toBe('—');
    const remove = page.querySelector<HTMLButtonElement>('.basket-line__remove');
    if (!remove) throw new Error('Remove button is missing');
    remove.click();
    await fixture.whenStable();

    expect(basket.items()).toEqual([]);
    expect(page.querySelector('h1')?.textContent).toContain('Your basket is waiting.');
  });

  it('shows an error and retries the availability check', async () => {
    basket.add(MUG.id, MUG.stockCount);
    catalog.fail = true;
    const fixture = TestBed.createComponent(Basket);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(text(page.querySelector('[role="alert"]'))).toContain('We could not check your basket.');
    expect(basket.items().length).toBe(1);

    catalog.fail = false;
    const retry = page.querySelector<HTMLButtonElement>('.basket-page__retry');
    if (!retry) throw new Error('Retry button is missing');
    retry.click();
    await fixture.whenStable();

    expect(page.querySelectorAll('.basket-line').length).toBe(1);
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });
});
