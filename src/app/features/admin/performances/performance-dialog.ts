import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { AdminApi } from '../../../core/api/admin-api';
import {
  HallResponse,
  PerformanceRequest,
  PerformanceResponse,
  ShowResponse,
} from '../../../core/api/models';
import { ApiError } from '../../../core/errors/api-error';
import { ErrorMessages } from '../../../core/errors/error-messages';
import { isoToZonedParts, zonedDateTimeToIso } from '../../../core/util/dates';
import { FieldError } from '../../../shared/forms/field-error';
import { applyServerErrors } from '../../../shared/forms/server-errors';

export interface PerformanceDialogData {
  /** Null per una nuova replica. */
  performance: PerformanceResponse | null;
  shows: ShowResponse[];
  halls: HallResponse[];
  /** Spettacolo preselezionato per una nuova replica. */
  showId?: number;
  /** Ora del server in millisecondi, per impedire date passate. */
  now: number;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Creazione e modifica di una replica. Data e ora si inseriscono nel fuso del teatro
 * (Europa/Roma) e vengono convertite nell'istante UTC che il backend si aspetta.
 * La sala di una replica esistente non si cambia: i suoi posti sono già stati creati.
 */
@Component({
  selector: 'app-performance-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatProgressBarModule,
    TranslocoPipe,
    FieldError,
  ],
  templateUrl: './performance-dialog.html',
  styleUrl: './performance-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerformanceDialog {
  protected readonly data = inject<PerformanceDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<PerformanceDialog, PerformanceResponse>>(MatDialogRef);
  private readonly api = inject(AdminApi);
  private readonly errorMessages = inject(ErrorMessages);

  private readonly performance = this.data.performance;
  private readonly start = this.performance ? isoToZonedParts(this.performance.startsAt) : null;

  /** Spettacoli selezionabili: quelli attivi, più quello della replica che si sta modificando. */
  protected readonly shows = this.data.shows.filter(
    (s) => s.active || s.id === this.performance?.showId,
  );
  protected readonly minDate = new Date(new Date(this.data.now).setHours(0, 0, 0, 0));

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      showId: [this.performance?.showId ?? this.data.showId ?? (null as unknown as number), Validators.required],
      hallId: [
        {
          value: this.performance?.hallId ?? (this.data.halls.length === 1 ? this.data.halls[0].id : (null as unknown as number)),
          disabled: !!this.performance,
        },
        Validators.required,
      ],
      date: [this.start?.date ?? (null as unknown as Date), Validators.required],
      time: [this.start?.time ?? '20:30', [Validators.required, Validators.pattern(TIME_PATTERN)]],
      basePrice: [
        this.performance?.basePrice ?? (null as unknown as number),
        [Validators.required, Validators.min(0), Validators.max(999999.99)],
      ],
    },
    { validators: (group) => this.futureValidator(group) },
  );
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  /** La replica deve iniziare nel futuro (come @Future nel backend). */
  private futureValidator(group: AbstractControl): ValidationErrors | null {
    const { date, time } = group.getRawValue() as { date: Date | null; time: string };
    if (!date || !TIME_PATTERN.test(time ?? '')) return null;
    return Date.parse(zonedDateTimeToIso(date, time)) <= Date.now() ? { past: true } : null;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const request: PerformanceRequest = {
      showId: v.showId,
      hallId: v.hallId,
      startsAt: zonedDateTimeToIso(v.date, v.time),
      basePrice: Math.round(v.basePrice * 100) / 100,
    };
    this.saving.set(true);
    this.errorMessage.set(null);
    const call = this.performance
      ? this.api.updatePerformance(this.performance.id, request)
      : this.api.createPerformance(request);
    call.subscribe({
      next: (saved) => this.dialogRef.close(saved),
      error: (error: unknown) => {
        this.saving.set(false);
        // startsAt nel backend corrisponde ai due campi data e ora
        if (error instanceof ApiError && error.fieldErrors['startsAt']) {
          this.form.controls.date.setErrors({ server: error.fieldErrors['startsAt'] });
          this.form.controls.date.markAsTouched();
          return;
        }
        if (!applyServerErrors(this.form, error)) {
          this.errorMessage.set(this.errorMessages.messageFor(error));
        }
      },
    });
  }
}
