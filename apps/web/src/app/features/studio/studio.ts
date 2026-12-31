import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LanguageSwitch } from '../../shared/language-switch/language-switch';
import type { Language } from '../../shared/language.type';
import { works, type Work } from './works';

@Component({
  selector: 'app-studio',
  imports: [RouterLink, LanguageSwitch],
  templateUrl: './studio.html',
  styleUrl: './studio.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Studio {
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly gallery = this.route.snapshot.routeConfig?.path === 'gallery';
  protected readonly home = this.route.snapshot.routeConfig?.path === 'home';
  protected readonly works = works;
  protected readonly selected = signal<Work | null>(null);

  protected get lang(): Language {
    return this.params().get('lang') === 'ru' ? 'ru' : 'en';
  }

  protected open(work: Work, viewer: HTMLDialogElement): void {
    this.selected.set(work);
    viewer.showModal();
  }
}
