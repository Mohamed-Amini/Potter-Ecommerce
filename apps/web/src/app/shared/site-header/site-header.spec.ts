import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SiteHeader } from './site-header';

describe('SiteHeader', () => {
  it('shows the navigation in both languages', async () => {
    await TestBed.configureTestingModule({
      imports: [SiteHeader],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SiteHeader);
    fixture.componentRef.setInput('lang', 'en');
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelectorAll('nav a').length).toBe(2);
    expect(page.querySelector('nav a')?.textContent).toContain('Pickup & care');
    expect(page.querySelector('.basket')?.textContent).toContain('Basket');

    fixture.componentRef.setInput('lang', 'ru');
    await fixture.whenStable();

    expect(page.querySelector('nav a')?.textContent).toContain('Получение и уход');
    expect(page.querySelector('.basket')?.textContent).toContain('Корзина');
  });
});
