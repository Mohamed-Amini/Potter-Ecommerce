import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LanguageService } from './core/language.service';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  template: `
    <a class="skip-link" href="#main-content">{{ skipLabel() }}</a>
    <router-outlet />
  `,
})
export class App {
  private readonly language = inject(LanguageService);
  protected readonly skipLabel = computed(() =>
    this.language.current() === 'ru' ? 'Перейти к содержимому' : 'Skip to content',
  );
}
