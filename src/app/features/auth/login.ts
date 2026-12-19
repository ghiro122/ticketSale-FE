import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../core/auth/auth-store';
import { ErrorMessages } from '../../core/errors/error-messages';
import { FieldError } from '../../shared/forms/field-error';
import { safeReturnUrl } from './return-url';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    TranslocoPipe,
    FieldError,
  ],
  templateUrl: './login.html',
  styleUrl: './auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly errorMessages = inject(ErrorMessages);

  /** Query param: pagina a cui tornare dopo il login. */
  readonly returnUrl = input<string>();
  /** Query param: "expired" se si arriva qui per sessione scaduta. */
  readonly reason = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly hidePassword = signal(true);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: (response) => {
        const fallback = this.auth.homeUrlFor(response.user.role);
        void this.router.navigateByUrl(safeReturnUrl(this.returnUrl(), fallback));
      },
      error: (error: unknown) => {
        this.loading.set(false);
        // Per credenziali errate il backend risponde 401 con codice INVALID_CREDENTIALS
        this.errorMessage.set(this.errorMessages.messageFor(error));
      },
    });
  }
}
