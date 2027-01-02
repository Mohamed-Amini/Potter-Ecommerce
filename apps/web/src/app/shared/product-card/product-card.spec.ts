import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Product } from '@pottery/shared';
import { ProductCard } from './product-card';

const PRODUCT: Product = {
  id: '11111111-1111-4111-8111-111111111111' as Product['id'],
  categoryId: '22222222-2222-4222-8222-222222222222' as Product['categoryId'],
  slug: 'test-mug',
  name: 'Test mug',
  description: 'A test product',
  material: 'Stoneware',
  sizeLabel: '300 ml',
  priceMinor: 240000,
  currency: 'RUB',
  stockCount: 3,
  images: ['https://example.com/test-mug.jpg'],
};

describe('ProductCard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductCard],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('shows the product and emits when added to the basket', async () => {
    const fixture = TestBed.createComponent(ProductCard);
    fixture.componentRef.setInput('product', PRODUCT);
    fixture.componentRef.setInput('lang', 'en');
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    let added: Product | undefined;
    fixture.componentInstance.add.subscribe((product) => {
      added = product;
    });

    expect(page.querySelector('h3')?.textContent).toContain('Test mug');
    expect(page.querySelector('.product-card__price')?.textContent).toMatch(/2\s*400/);
    expect(page.querySelector('.product-card__stock')?.textContent).toContain('3 available');

    const addButton = page.querySelector<HTMLButtonElement>('.product-card__add');
    if (!addButton) throw new Error('Add button is missing');
    addButton.click();
    expect(added).toEqual(PRODUCT);
  });

  it('disables adding a sold-out product and shows the RU state', async () => {
    const fixture = TestBed.createComponent(ProductCard);
    fixture.componentRef.setInput('product', { ...PRODUCT, stockCount: 0 });
    fixture.componentRef.setInput('lang', 'ru');
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const button = page.querySelector<HTMLButtonElement>('.product-card__add');
    if (!button) throw new Error('Add button is missing');

    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Нет в наличии');
    expect(page.querySelector('.product-card__stock')?.textContent).toContain('Нет в наличии');
  });
});
