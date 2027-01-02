import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';

describe('routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('opens Home from the root URL', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    expect(TestBed.inject(Router).url).toBe('/home');
  });

  it('opens the recovery page for an unknown URL', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/nope');
    const route = TestBed.inject(Router).routerState.snapshot.root.firstChild?.routeConfig?.path;
    expect(route).toBe('**');
    expect(TestBed.inject(Router).url).toBe('/nope');
  });
});
