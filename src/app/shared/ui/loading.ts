import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-loading',
  imports: [MatProgressSpinnerModule, TranslocoPipe],
  template: `
    <div class="loading" role="status">
      <mat-spinner diameter="40" />
      <span class="sr-only">{{ 'common.loading' | transloco }}</span>
    </div>
  `,
  styles: `.loading { display: flex; justify-content: center; padding: 48px 0; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Loading {}
