import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BasketService } from '../../core/basket.service';
import { SiteHeader } from './site-header';

describe('SiteHeader', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows the navigation in both languages', async () => {
    await TestBed.configureTestingModule({
      imports: [SiteHeader],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SiteHeader);
    fixture.componentRef.setInput('lang', 'en');
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelectorAll('nav a').length).toBe(3);
    expect(page.querySelector('nav a')?.textContent).toContain('Shop');
    expect(page.querySelector('.basket')?.textContent).toContain('Basket');
    expect(page.querySelector('.basket')?.getAttribute('href')).toBe('/basket');

    fixture.componentRef.setInput('lang', 'ru');
    await fixture.whenStable();

    expect(page.querySelector('nav a')?.textContent).toContain('Магазин');
    expect(page.querySelector('.basket')?.textContent).toContain('Корзина');
  });

  it('links the basket and shows the total item count', async () => {
    await TestBed.configureTestingModule({
      imports: [SiteHeader],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(SiteHeader);
    fixture.componentRef.setInput('lang', 'en');
    const basket = TestBed.inject(BasketService);
    basket.add('mug', 3);
    basket.add('mug', 3);
    basket.add('vase', 1);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('.basket__count')?.textContent).toContain('3');
    expect(page.querySelector('.basket')?.getAttribute('aria-label')).toContain('items: 3');
  });
});
