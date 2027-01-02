import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import type { Category, Product } from '@pottery/shared';
import { BehaviorSubject, of, throwError } from 'rxjs';
import type { Observable } from 'rxjs';
import { BasketService } from '../../core/basket.service';
import { CatalogApi } from '../../core/catalog-api.service';
import { Shop } from './shop';

const MUGS: Category = {
  id: '22222222-2222-4222-8222-222222222222' as Category['id'],
  slug: 'mugs',
  name: 'Mugs',
};
const VASES: Category = {
  id: '44444444-4444-4444-8444-444444444444' as Category['id'],
  slug: 'vases',
  name: 'Vases',
};
const MUG: Product = {
  id: '11111111-1111-4111-8111-111111111111' as Product['id'],
  categoryId: MUGS.id,
  slug: 'test-mug',
  name: 'Test mug',
  description: 'A test product',
  material: 'Stoneware',
  sizeLabel: '300 ml',
  priceMinor: 160000,
  currency: 'RUB',
  stockCount: 2,
  images: ['https://example.com/test-mug.jpg'],
};
const VASE: Product = {
  ...MUG,
  id: '33333333-3333-4333-8333-333333333333' as Product['id'],
  categoryId: VASES.id,
  slug: 'test-vase',
  name: 'Test vase',
  priceMinor: 620000,
};

class CatalogStub {
  failProducts = false;
  failCategories = false;

  getProducts(): Observable<Product[]> {
    return this.failProducts ? throwError(() => new Error('offline')) : of([MUG, VASE]);
  }

  getCategories(): Observable<Category[]> {
    return this.failCategories ? throwError(() => new Error('offline')) : of([MUGS, VASES]);
  }

  getProduct(): Observable<Product> {
    return of(MUG);
  }
}

describe('Shop', () => {
  let catalog: CatalogStub;

  beforeEach(async () => {
    catalog = new CatalogStub();
    await TestBed.configureTestingModule({
      imports: [Shop],
      providers: [
        provideRouter([]),
        { provide: CatalogApi, useValue: catalog },
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: new BehaviorSubject(convertToParamMap({})) },
        },
      ],
    }).compileComponents();
  });

  it('loads products, shows category filters and adds a product to the basket', async () => {
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelectorAll('app-product-card').length).toBe(2);
    expect(page.textContent).toContain('Everything that survived the kiln.');
    expect(page.textContent).toContain('Mugs');

    const addButton = page.querySelector<HTMLButtonElement>('.product-card__add');
    if (!addButton) throw new Error('Add button is missing');
    addButton.click();
    await fixture.whenStable();
    expect(TestBed.inject(BasketService).count()).toBe(1);
  });

  it('filters products by the category slug in the URL', async () => {
    const query = TestBed.inject(ActivatedRoute).queryParamMap as BehaviorSubject<
      ReturnType<typeof convertToParamMap>
    >;
    query.next(convertToParamMap({ category: 'vases' }));
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelectorAll('app-product-card').length).toBe(1);
    expect(page.querySelector('h3')?.textContent).toContain('Test vase');
  });

  it('shows the empty state when the filtered category has no products', async () => {
    const query = TestBed.inject(ActivatedRoute).queryParamMap as BehaviorSubject<
      ReturnType<typeof convertToParamMap>
    >;
    query.next(convertToParamMap({ category: 'does-not-exist' }));
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No pieces here right now.',
    );
  });

  it('shows an error and retries the catalog request', async () => {
    catalog.failProducts = true;
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('[role="alert"]')?.textContent).toContain(
      'We could not load the shop.',
    );

    catalog.failProducts = false;
    const retryButton = page.querySelector<HTMLButtonElement>('.shop-page__retry');
    if (!retryButton) throw new Error('Retry button is missing');
    retryButton.click();
    await fixture.whenStable();
    expect(page.querySelectorAll('app-product-card').length).toBe(2);
  });
});
