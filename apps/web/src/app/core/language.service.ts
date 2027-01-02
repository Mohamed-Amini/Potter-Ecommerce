import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import type { Language } from '../shared/language.type';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly query = toSignal(this.router.routerState.root.queryParamMap, {
    initialValue: this.router.routerState.snapshot.root.queryParamMap,
  });

  readonly current = computed<Language>(() => (this.query().get('lang') === 'ru' ? 'ru' : 'en'));

  constructor() {
    effect(() => {
      this.document.documentElement.lang = this.current();
    });
  }
}
