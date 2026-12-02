import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-colours',
  templateUrl: './colours.html',
  styleUrl: './colours.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Colours {
  protected readonly colours = [
    'bg',
    'surface',
    'surface-sunken',
    'surface-inverse',
    'text',
    'text-muted',
    'text-inverse',
    'text-on-accent',
    'accent',
    'accent-hover',
    'border',
    'border-strong',
  ] as const;
}
