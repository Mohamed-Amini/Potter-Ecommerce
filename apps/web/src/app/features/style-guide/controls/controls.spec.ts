import { TestBed } from '@angular/core/testing';
import { Controls } from './controls';

describe('Controls', () => {
  it('marks only the chosen filter chip as pressed', async () => {
    const fixture = TestBed.createComponent(Controls);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const chips = page.querySelectorAll<HTMLButtonElement>('.chip');
    chips[2]?.click();
    await fixture.whenStable();
    const pressed = page.querySelectorAll('.chip[aria-pressed="true"]');
    expect(pressed.length).toBe(1);
    expect(pressed[0]?.textContent).toContain('plates');
  });
});
