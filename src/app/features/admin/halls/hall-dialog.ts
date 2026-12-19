import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoPipe } from '@jsverse/transloco';
import { AdminApi } from '../../../core/api/admin-api';
import { HallResponse } from '../../../core/api/models';
import { ErrorMessages } from '../../../core/errors/error-messages';
import { FieldError } from '../../../shared/forms/field-error';
import { applyServerErrors } from '../../../shared/forms/server-errors';

/** Creazione (data null) o rinomina di una sala. Si chiude con la sala salvata. */
@Component({
  selector: 'app-hall-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    TranslocoPipe,
    FieldError,
  ],
  template: `
    @if (saving()) {
      <mat-progress-bar mode="indeterminate" />
    }
    <h2 mat-dialog-title>{{ (hall ? 'admin.halls.renameTitle' : 'admin.halls.createTitle') | transloco }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <mat-form-field class="full-width">
          <mat-label>{{ 'admin.halls.name' | transloco }}</mat-label>
          <input matInput formControlName="name" required cdkFocusInitial />
          <mat-error><app-field-error [control]="form.controls.name" /></mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | transloco }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | transloco }}</button>
      </mat-dialog-actions>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HallDialog {
  protected readonly hall = inject<HallResponse | null>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<HallDialog, HallResponse>>(MatDialogRef);
  private readonly api = inject(AdminApi);
  private readonly errorMessages = inject(ErrorMessages);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.hall?.name ?? '', [Validators.required, Validators.maxLength(100)]],
  });
  protected readonly saving = signal(false);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const request = { name: this.form.getRawValue().name.trim() };
    this.saving.set(true);
    const call = this.hall
      ? this.api.updateHall(this.hall.id, request)
      : this.api.createHall(request);
    call.subscribe({
      next: (hall) => this.dialogRef.close(hall),
      error: (error: unknown) => {
        this.saving.set(false);
        // Ogni errore (anche "nome già usato", 409) riguarda l'unico campo del form
        if (!applyServerErrors(this.form, error)) {
          const control = this.form.controls.name;
          control.setErrors({ server: this.errorMessages.messageFor(error) });
          control.markAsTouched();
        }
      },
    });
  }
}
