import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-space',
  templateUrl: './space.html',
  styleUrl: './space.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Space {
  protected readonly spacing = ['2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'] as const;
  protected readonly radii = ['sm', 'md', 'pill'] as const;
  protected readonly shadows = ['sm', 'md', 'popover', 'float'] as const;
}
