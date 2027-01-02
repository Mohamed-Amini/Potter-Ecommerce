import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import type { Category, Product } from '@pottery/shared';
import { BehaviorSubject, of, throwError } from 'rxjs';
import type { Observable } from 'rxjs';
import { BasketService } from '../../core/basket.service';
import { CatalogApi } from '../../core/catalog-api.service';
import { ProductDetail } from './product-detail';

const CATEGORY: Category = {
  id: '22222222-2222-4222-8222-222222222222' as Category['id'],
  slug: 'mugs',
  name: 'Mugs',
};
const PRODUCT: Product = {
  id: '11111111-1111-4111-8111-111111111111' as Product['id'],
  categoryId: CATEGORY.id,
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

class CatalogStub {
  product = PRODUCT;
  error: HttpErrorResponse | null = null;

  getProducts(): Observable<Product[]> {
    return of([this.product]);
  }

  getCategories(): Observable<Category[]> {
    return of([CATEGORY]);
  }

  getProduct(): Observable<Product> {
    return this.error ? throwError(() => this.error) : of(this.product);
  }
}

describe('ProductDetail', () => {
  let catalog: CatalogStub;

  beforeEach(async () => {
    catalog = new CatalogStub();
    await TestBed.configureTestingModule({
      imports: [ProductDetail],
      providers: [
        provideRouter([]),
        { provide: CatalogApi, useValue: catalog },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: new BehaviorSubject(convertToParamMap({ id: PRODUCT.id })) },
        },
      ],
    }).compileComponents();
  });

  it('shows the product and adds it to the basket', async () => {
    const fixture = TestBed.createComponent(ProductDetail);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('h1')?.textContent).toContain('Test mug');
    expect(page.querySelector('.product__price')?.textContent).toMatch(/1\s*600/);
    expect(page.querySelector('.product__stock')?.textContent).toContain('2 available');
    expect(page.querySelector('img')?.getAttribute('src')).toBe(PRODUCT.images[0]);

    const addButton = page.querySelector<HTMLButtonElement>('.product__add');
    if (!addButton) throw new Error('Add button is missing');
    addButton.click();
    await fixture.whenStable();
    expect(TestBed.inject(BasketService).count()).toBe(1);
  });

  it('disables the add button for a sold-out product', async () => {
    catalog.product = { ...PRODUCT, stockCount: 0 };
    const fixture = TestBed.createComponent(ProductDetail);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.product__add',
    );
    if (!button) throw new Error('Add button is missing');

    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Sold out');
  });

  it('shows the missing-product state for a 404', async () => {
    catalog.error = new HttpErrorResponse({ status: 404 });
    const fixture = TestBed.createComponent(ProductDetail);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'We could not find this piece.',
    );
  });

  it('shows an error and retries loading the product', async () => {
    catalog.error = new HttpErrorResponse({ status: 500 });
    const fixture = TestBed.createComponent(ProductDetail);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('[role="alert"]')?.textContent).toContain(
      'We could not load this piece.',
    );

    catalog.error = null;
    const retryButton = page.querySelector<HTMLButtonElement>('.product-page__back');
    if (!retryButton) throw new Error('Retry button is missing');
    retryButton.click();
    await fixture.whenStable();
    expect(page.querySelector('h1')?.textContent).toContain('Test mug');
  });
});
