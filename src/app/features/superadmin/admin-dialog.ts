import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoPipe } from '@jsverse/transloco';
import { TheatreResponse, UserResponse } from '../../core/api/models';
import { SuperAdminApi } from '../../core/api/superadmin-api';
import { ApiError } from '../../core/errors/api-error';
import { ErrorMessages } from '../../core/errors/error-messages';
import { FieldError } from '../../shared/forms/field-error';
import { applyServerErrors } from '../../shared/forms/server-errors';

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/** Password casuale di 12 caratteri, senza caratteri ambigui (0/O, 1/l). */
export function generatePassword(length = 12): string {
  const values = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(values, (v) => PASSWORD_ALPHABET[v % PASSWORD_ALPHABET.length]).join('');
}

/** Crea l'account di un amministratore del teatro. Si chiude con l'utente creato. */
@Component({
  selector: 'app-admin-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatProgressBarModule,
    TranslocoPipe,
    FieldError,
  ],
  template: `
    @if (saving()) {
      <mat-progress-bar mode="indeterminate" />
    }
    <h2 mat-dialog-title>{{ 'superadmin.admins.createTitle' | transloco: { theatre: theatre.name } }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        @if (errorMessage(); as message) {
          <p class="error" role="alert">{{ message }}</p>
        }
        <mat-form-field class="full-width">
          <mat-label>{{ 'auth.fields.fullName' | transloco }}</mat-label>
          <input matInput formControlName="fullName" autocomplete="off" required cdkFocusInitial />
          <mat-error><app-field-error [control]="form.controls.fullName" /></mat-error>
        </mat-form-field>
        <mat-form-field class="full-width">
          <mat-label>{{ 'auth.fields.email' | transloco }}</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="off" required />
          <mat-error><app-field-error [control]="form.controls.email" /></mat-error>
        </mat-form-field>
        <mat-form-field class="full-width">
          <mat-label>{{ 'superadmin.admins.initialPassword' | transloco }}</mat-label>
          <input matInput formControlName="password" autocomplete="new-password" required />
          <button mat-icon-button matSuffix type="button" (click)="regenerate()" [attr.aria-label]="'superadmin.admins.generate' | transloco">
            <mat-icon>autorenew</mat-icon>
          </button>
          <mat-hint>{{ 'superadmin.admins.passwordHint' | transloco }}</mat-hint>
          <mat-error><app-field-error [control]="form.controls.password" /></mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | transloco }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'superadmin.admins.create' | transloco }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.error { color: var(--mat-sys-error); }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDialog {
  protected readonly theatre = inject<TheatreResponse>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<AdminDialog, UserResponse>>(MatDialogRef);
  private readonly api = inject(SuperAdminApi);
  private readonly errorMessages = inject(ErrorMessages);

  // Stessi vincoli del RegisterRequest del backend
  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: [generatePassword(), [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
  });
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected regenerate(): void {
    this.form.controls.password.setValue(generatePassword());
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set(null);
    this.api.createAdmin(this.theatre.id, { fullName: v.fullName.trim(), email: v.email.trim(), password: v.password }).subscribe({
      next: (user) => this.dialogRef.close(user),
      error: (error: unknown) => {
        this.saving.set(false);
        if (error instanceof ApiError && error.status === 409) {
          // Email già registrata: l'errore va sul campo
          this.form.controls.email.setErrors({ server: this.errorMessages.messageFor(error) });
          this.form.controls.email.markAsTouched();
        } else if (!applyServerErrors(this.form, error)) {
          this.errorMessage.set(this.errorMessages.messageFor(error));
        }
      },
    });
  }
}
