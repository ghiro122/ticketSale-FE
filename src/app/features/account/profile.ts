import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  FormGroupDirective,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, switchMap } from 'rxjs';
import { AccountApi } from '../../core/api/account-api';
import { AuthStore } from '../../core/auth/auth-store';
import { ApiError } from '../../core/errors/api-error';
import { ErrorCodes } from '../../core/errors/error-codes';
import { Notifier } from '../../core/ui/notifier';
import { FieldError } from '../../shared/forms/field-error';
import { matchFields } from '../../shared/forms/password-match';
import { applyServerErrors } from '../../shared/forms/server-errors';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/confirm-dialog';

/**
 * Profilo: modifica del nome, cambio password ed eliminazione dell'account.
 * I dati vengono dalla sessione (aggiornata dopo ogni modifica), quindi non serve
 * caricarli: l'email non è modificabile perché è l'identificativo dell'accesso.
 */
@Component({
  selector: 'app-profile',
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatProgressBarModule,
    TranslocoPipe,
    FieldError,
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Profile {
  private readonly api = inject(AccountApi);
  private readonly auth = inject(AuthStore);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly user = this.auth.user;
  /** Il super admin non può eliminarsi: resterebbe la piattaforma senza amministratore. */
  protected readonly canDelete = computed(() => this.user()?.role !== 'SUPER_ADMIN');

  // Stessi vincoli di UpdateProfileRequest e ChangePasswordRequest del backend
  protected readonly profileForm = this.fb.group({
    fullName: [this.user()?.fullName ?? '', [Validators.required, Validators.maxLength(150)]],
  });
  protected readonly passwordForm = this.fb.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: matchFields('newPassword', 'confirmPassword') },
  );

  protected readonly savingProfile = signal(false);
  protected readonly savingPassword = signal(false);
  protected readonly deleting = signal(false);

  protected saveProfile(): void {
    const form = this.profileForm;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }
    this.savingProfile.set(true);
    this.api.updateProfile({ fullName: form.getRawValue().fullName.trim() }).subscribe({
      next: (user) => {
        this.savingProfile.set(false);
        this.auth.updateUser(user);
        form.reset({ fullName: user.fullName });
        this.notifier.success('profile.saved');
      },
      error: (error: unknown) => {
        this.savingProfile.set(false);
        if (!applyServerErrors(form, error)) this.notifier.error(error);
      },
    });
  }

  protected changePassword(formDirective: FormGroupDirective): void {
    const form = this.passwordForm;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }
    const { currentPassword, newPassword } = form.getRawValue();
    this.savingPassword.set(true);
    this.api.changePassword({ currentPassword, newPassword }).subscribe({
      next: () => {
        this.savingPassword.set(false);
        // resetForm azzera anche lo stato "inviato", altrimenti i campi vuoti risulterebbero in errore
        formDirective.resetForm();
        this.notifier.success('profile.passwordChanged');
      },
      error: (error: unknown) => {
        this.savingPassword.set(false);
        if (error instanceof ApiError && error.is(ErrorCodes.CURRENT_PASSWORD_INCORRECT)) {
          const control = form.controls.currentPassword;
          control.setErrors({ currentIncorrect: true });
          control.markAsTouched();
          return;
        }
        if (!applyServerErrors(form, error)) this.notifier.error(error);
      },
    });
  }

  protected deleteAccount(): void {
    const data: ConfirmDialogData = {
      title: 'profile.deleteTitle',
      message: 'profile.deleteMessage',
      confirm: 'profile.deleteConfirm',
      danger: true,
    };
    this.dialog
      .open(ConfirmDialog, { data })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.deleting.set(true);
          return this.api.deleteAccount();
        }),
      )
      .subscribe({
        next: () => {
          this.auth.logout();
          this.notifier.info('profile.deleted');
        },
        error: (error: unknown) => {
          this.deleting.set(false);
          this.notifier.error(error);
        },
      });
  }
}
