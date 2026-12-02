import { TestBed } from '@angular/core/testing';
import { Typography } from './typography';

describe('Typography', () => {
  it('switches the page language and puts it back when it closes', async () => {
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
    expect(document.documentElement.lang).toBe('en');
  });
});
