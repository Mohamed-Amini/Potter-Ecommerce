import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Category, Product } from '@pottery/shared';
import type { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);

  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>('/products');
  }

  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>('/categories');
  }

  getProduct(id: string): Observable<Product> {
    return this.http.get<Product>(`/products/${id}`);
  }
}
