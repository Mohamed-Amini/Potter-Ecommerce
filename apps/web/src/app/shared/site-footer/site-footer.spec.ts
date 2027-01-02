import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SiteFooter } from './site-footer';

describe('SiteFooter', () => {
  it('shows the current studio links in both languages', async () => {
    await TestBed.configureTestingModule({
      imports: [SiteFooter],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SiteFooter);
    fixture.componentRef.setInput('lang', 'en');
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('a[href="/gallery"]')?.textContent).toContain('Gallery');
    expect(page.textContent).toContain('Contact');

    fixture.componentRef.setInput('lang', 'ru');
    await fixture.whenStable();

    expect(page.querySelector('a[href="/gallery"]')?.textContent).toContain('Галерея');
    expect(page.textContent).toContain('Контакты');
  });
});
