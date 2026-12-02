import { TestBed } from '@angular/core/testing';
import { Typography } from './typography';

describe('Typography', () => {
  it('switches the page language and puts back the one it found when it closes', async () => {
    document.documentElement.lang = 'en-GB';
    const fixture = TestBed.createComponent(Typography);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const russian = page.querySelector<HTMLButtonElement>('.page__row button:nth-child(2)');
    expect(russian).not.toBeNull();
    russian?.click();
    await fixture.whenStable();
    expect(document.documentElement.lang).toBe('ru');
    expect(page.textContent).toContain('Всё, что пережило печь');
    fixture.destroy();
    expect(document.documentElement.lang).toBe('en-GB');
  });
});
