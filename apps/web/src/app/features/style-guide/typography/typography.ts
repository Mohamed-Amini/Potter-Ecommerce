import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';

type Language = 'en' | 'ru';

@Component({
  selector: 'app-typography',
  templateUrl: './typography.html',
  styleUrl: './typography.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Typography {
  private readonly document = inject(DOCUMENT);

  protected readonly language = signal<Language>('en');
  protected readonly sample = computed(() =>
    this.language() === 'ru' ? 'Всё, что пережило печь' : 'Everything that survived the kiln',
  );

  protected readonly textStyles = [
    'display',
    'h1',
    'h2',
    'h3',
    'h4',
    'body',
    'small',
    'eyebrow',
    'order-code',
  ] as const;

  constructor() {
    const previousLanguage = this.document.documentElement.lang;
    inject(DestroyRef).onDestroy(() => {
      this.document.documentElement.lang = previousLanguage;
    });
  }

  protected setLanguage(language: Language): void {
    this.language.set(language);
    this.document.documentElement.lang = language;
  }
}
