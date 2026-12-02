import { TestBed } from '@angular/core/testing';
import { Space } from './space';

describe('Space', () => {
  it('shows a bar for every spacing step', async () => {
    const fixture = TestBed.createComponent(Space);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('.bar').length).toBe(8);
  });
});
