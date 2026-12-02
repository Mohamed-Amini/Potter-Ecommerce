import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

const CHIPS = ['all', 'mugs', 'plates', 'jars'] as const;
type Chip = (typeof CHIPS)[number];

@Component({
  selector: 'app-controls',
  templateUrl: './controls.html',
  styleUrl: './controls.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Controls {
  protected readonly chips = CHIPS;
  protected readonly pressedChip = signal<Chip>('all');

  protected pressChip(chip: Chip): void {
    this.pressedChip.set(chip);
  }
}
