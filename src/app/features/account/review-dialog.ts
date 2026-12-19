import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoPipe } from '@jsverse/transloco';
import { BookingApi } from '../../core/api/booking-api';
import { FeedbackResponse } from '../../core/api/models';
import { ApiError } from '../../core/errors/api-error';
import { ErrorCodes } from '../../core/errors/error-codes';
import { ErrorMessages } from '../../core/errors/error-messages';
import { FieldError } from '../../shared/forms/field-error';
import { applyServerErrors } from '../../shared/forms/server-errors';
import { RatingInput } from '../../shared/ui/rating-input';

export interface ReviewDialogData {
  showId: number;
  showTitle: string;
}

/**
 * Esito della finestra: la recensione creata, oppure 'already-reviewed' se il backend
 * risponde che lo spettacolo era già stato recensito (per esempio da un'altra scheda).
 */
export type ReviewDialogResult = FeedbackResponse | 'already-reviewed' | undefined;

export const COMMENT_MAX_LENGTH = 2000;

@Component({
  selector: 'app-review-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    TranslocoPipe,
    FieldError,
    RatingInput,
  ],
  template: `
    @if (saving()) {
      <mat-progress-bar mode="indeterminate" />
    }
    <h2 mat-dialog-title>{{ 'reviews.dialogTitle' | transloco: { show: data.showTitle } }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        @if (errorMessage(); as message) {
          <p class="error" role="alert">{{ message }}</p>
        }
        <p class="question">{{ 'reviews.ratingQuestion' | transloco }}</p>
        <app-rating-input formControlName="rating" [label]="'reviews.ratingQuestion' | transloco" />
        @if (form.controls.rating.touched && form.controls.rating.invalid) {
          <p class="field-error" role="alert">{{ 'reviews.ratingRequired' | transloco }}</p>
        }

        <mat-form-field class="full-width comment">
          <mat-label>{{ 'reviews.comment' | transloco }}</mat-label>
          <textarea
            matInput
            formControlName="comment"
            rows="5"
            [maxlength]="maxLength"
          ></textarea>
          <mat-hint>{{ 'reviews.commentPlaceholder' | transloco }}</mat-hint>
          <mat-hint align="end">{{ form.controls.comment.value.length }} / {{ maxLength }}</mat-hint>
          <mat-error><app-field-error [control]="form.controls.comment" /></mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close [disabled]="saving()">
          {{ 'common.cancel' | transloco }}
        </button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          {{ 'reviews.publish' | transloco }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .question { margin: 0 0 4px; font: var(--mat-sys-title-small); }
    .comment { margin-top: 16px; }
    .error, .field-error { color: var(--mat-sys-error); }
    .field-error { margin: 0; font: var(--mat-sys-body-small); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewDialog {
  protected readonly data = inject<ReviewDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<ReviewDialog, ReviewDialogResult>>(MatDialogRef);
  private readonly api = inject(BookingApi);
  private readonly errorMessages = inject(ErrorMessages);

  protected readonly maxLength = COMMENT_MAX_LENGTH;
  // Stessi vincoli del FeedbackRequest del backend
  protected readonly form = inject(NonNullableFormBuilder).group({
    rating: [0, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['', Validators.maxLength(COMMENT_MAX_LENGTH)],
  });
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { rating, comment } = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set(null);
    this.dialogRef.disableClose = true;
    this.api
      .createFeedback(this.data.showId, { rating, comment: comment.trim() || undefined })
      .subscribe({
        next: (feedback) => this.dialogRef.close(feedback),
        error: (error: unknown) => {
          this.saving.set(false);
          this.dialogRef.disableClose = false;
          if (error instanceof ApiError && error.is(ErrorCodes.ALREADY_REVIEWED)) {
            this.dialogRef.close('already-reviewed');
            return;
          }
          if (!applyServerErrors(this.form, error)) {
            this.errorMessage.set(this.errorMessages.messageFor(error));
          }
        },
      });
  }
}
