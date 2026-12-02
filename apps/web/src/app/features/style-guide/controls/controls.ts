import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'app-controls',
  templateUrl: './controls.html',
  styleUrl: './controls.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Controls {
  protected readonly chips = ['all', 'mugs', 'plates', 'jars'] as const;
  protected readonly pressedChip = signal<string>('all');

  protected pressChip(chip: string): void {
    this.pressedChip.set(chip);
  }
}
