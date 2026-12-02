import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-style-guide',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './style-guide.html',
  styleUrl: './style-guide.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StyleGuide {
  protected readonly pages = [
    { path: 'colours', label: 'Colours' },
    { path: 'typography', label: 'Typography' },
    { path: 'controls', label: 'Controls' },
    { path: 'space', label: 'Space and shape' },
  ] as const;
}
