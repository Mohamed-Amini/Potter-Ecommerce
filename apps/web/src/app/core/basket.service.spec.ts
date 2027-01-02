import { TestBed } from '@angular/core/testing';
import { BasketService } from './basket.service';

const STORAGE_KEY = 'pottery-basket-v1';

describe('BasketService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('adds a product once and caps the quantity at the available stock', () => {
    const basket = TestBed.inject(BasketService);

    basket.add('mug', 2);
    basket.add('mug', 2);
    basket.add('mug', 2);
    basket.add('vase', 1);
    basket.setQuantity('mug', 99, 2);

    expect(basket.items()).toEqual([
      { productId: 'mug', quantity: 2 },
      { productId: 'vase', quantity: 1 },
    ]);
    expect(basket.count()).toBe(3);
    expect(basket.items()[1]?.quantity).toBe(1);
  });

  it('removes a product when its quantity reaches zero or when removed', () => {
    const basket = TestBed.inject(BasketService);

    basket.add('mug', 2);
    basket.setQuantity('mug', 0, 2);
    expect(basket.items()).toEqual([]);

    basket.add('mug', 2);
    basket.remove('mug');
    expect(basket.items()).toEqual([]);
  });

  it('stores valid lines and restores them after a reload', () => {
    const basket = TestBed.inject(BasketService);
    basket.add('mug', 2);
    basket.setQuantity('mug', 2, 2);
    TestBed.tick();

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([
      { productId: 'mug', quantity: 2 },
    ]);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const restored = TestBed.inject(BasketService);
    expect(restored.items()).toEqual([{ productId: 'mug', quantity: 2 }]);
  });

  it('ignores malformed stored data', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ productId: 'mug', quantity: 'two' }]));
    const basket = TestBed.inject(BasketService);
    expect(basket.items()).toEqual([]);

    localStorage.setItem(STORAGE_KEY, 'not-json');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    expect(TestBed.inject(BasketService).items()).toEqual([]);

    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ productId: 'mug', quantity: 120 }]));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    expect(TestBed.inject(BasketService).items()).toEqual([]);
  });
});
