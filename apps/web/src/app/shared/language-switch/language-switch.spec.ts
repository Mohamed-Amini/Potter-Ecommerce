import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LanguageSwitch } from './language-switch';

describe('LanguageSwitch', () => {
  it('switches to Russian and back', async () => {
    await TestBed.configureTestingModule({
      imports: [LanguageSwitch],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(LanguageSwitch);
    fixture.componentRef.setInput('lang', 'en');
    await fixture.whenStable();

    const page = fixture.nativeElement as HTMLElement;
    const anchor = page.querySelector<HTMLAnchorElement>('a');
    expect(anchor).not.toBeNull();
    expect(anchor?.getAttribute('aria-label')).toBe('Переключить на русский');
    expect(anchor?.getAttribute('href')).toContain('lang=ru');

    fixture.componentRef.setInput('lang', 'ru');
    await fixture.whenStable();

    expect(anchor?.getAttribute('aria-label')).toBe('Switch to English');
    expect(anchor?.getAttribute('href')).toContain('lang=en');
  });
});
