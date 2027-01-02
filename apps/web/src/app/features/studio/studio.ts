import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { SiteFooter } from '../../shared/site-footer/site-footer';
import { SiteHeader } from '../../shared/site-header/site-header';
import type { Language } from '../../shared/language.type';
import { works, type Work } from './works';

@Component({
  selector: 'app-studio',
  imports: [RouterLink, SiteHeader, SiteFooter],
  templateUrl: './studio.html',
  styleUrl: './studio.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Studio {
  private readonly route = inject(ActivatedRoute);
  private readonly language = inject(LanguageService);

  protected readonly gallery = this.route.snapshot.routeConfig?.path === 'gallery';
  protected readonly home = this.route.snapshot.routeConfig?.path === 'home';
  protected readonly works = works;
  protected readonly selected = signal<Work | null>(null);

  protected get lang(): Language {
    return this.language.current();
  }

  protected open(work: Work, viewer: HTMLDialogElement): void {
    this.selected.set(work);
    viewer.showModal();
  }
}
