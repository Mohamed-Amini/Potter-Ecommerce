import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

export interface BasketLine {
  readonly productId: string;
  readonly quantity: number;
}

const STORAGE_KEY = 'pottery-basket-v1';

@Injectable({ providedIn: 'root' })
export class BasketService {
  private readonly document = inject(DOCUMENT);
  private readonly lines = signal<readonly BasketLine[]>(this.read());

  readonly items = this.lines.asReadonly();
  readonly count = computed(() => this.lines().reduce((total, line) => total + line.quantity, 0));

  constructor() {
    effect(() => {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.lines()));
    });
  }

  add(productId: string, stockCount: number): void {
    this.lines.update((lines) => {
      const existing = lines.find((line) => line.productId === productId);
      const quantity = Math.min((existing?.quantity ?? 0) + 1, stockCount, 99);
      if (quantity <= 0) return lines;
      return existing
        ? lines.map((line) => (line.productId === productId ? { ...line, quantity } : line))
        : [...lines, { productId, quantity }];
    });
  }

  setQuantity(productId: string, quantity: number, stockCount: number): void {
    const next = Math.max(0, Math.min(quantity, stockCount, 99));
    this.lines.update((lines) => {
      if (next === 0) return lines.filter((line) => line.productId !== productId);
      return lines.some((line) => line.productId === productId)
        ? lines.map((line) => (line.productId === productId ? { ...line, quantity: next } : line))
        : [...lines, { productId, quantity: next }];
    });
  }

  remove(productId: string): void {
    this.lines.update((lines) => lines.filter((line) => line.productId !== productId));
  }

  clear(): void {
    this.lines.set([]);
  }

  private read(): readonly BasketLine[] {
    try {
      const raw: unknown = JSON.parse(
        this.document.defaultView?.localStorage.getItem(STORAGE_KEY) ?? '[]',
      );
      if (!Array.isArray(raw)) return [];
      return raw.filter(
        (line): line is BasketLine =>
          typeof line === 'object' &&
          line !== null &&
          typeof (line as BasketLine).productId === 'string' &&
          typeof (line as BasketLine).quantity === 'number' &&
          Number.isInteger((line as BasketLine).quantity) &&
          (line as BasketLine).quantity > 0 &&
          (line as BasketLine).quantity <= 99,
      );
    } catch {
      return [];
    }
  }
}
