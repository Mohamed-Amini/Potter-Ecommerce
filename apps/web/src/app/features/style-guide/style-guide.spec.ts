import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StyleGuide } from './style-guide';

describe('StyleGuide', () => {
  it('links to every page', async () => {
    await TestBed.configureTestingModule({
      imports: [StyleGuide],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(StyleGuide);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('.guide__link').length).toBe(4);
  });
});
