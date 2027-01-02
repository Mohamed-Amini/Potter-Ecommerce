import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Language } from '../language.type';

@Component({
  selector: 'app-language-switch',
  imports: [RouterLink],
  templateUrl: './language-switch.html',
  styleUrl: './language-switch.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageSwitch {
  readonly lang = input.required<Language>();

  protected readonly otherLang = computed<Language>(() => (this.lang() === 'ru' ? 'en' : 'ru'));
  protected readonly label = computed(() =>
    this.lang() === 'ru' ? 'Switch to English' : 'Переключить на русский',
  );
}
