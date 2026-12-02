import { TestBed } from '@angular/core/testing';
import { Colours } from './colours';

describe('Colours', () => {
  it('shows a swatch for every colour', async () => {
    const fixture = TestBed.createComponent(Colours);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('.swatch').length).toBe(12);
  });
});
