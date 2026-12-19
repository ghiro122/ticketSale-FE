import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { TheatreRequest, TheatreResponse, UserResponse } from '../../core/api/models';
import { SuperAdminApi } from '../../core/api/superadmin-api';
import { ApiError } from '../../core/errors/api-error';
import { ErrorMessages } from '../../core/errors/error-messages';
import { Notifier } from '../../core/ui/notifier';
import { LOADING, LoadState, toLoadState } from '../../core/util/load-state';
import { FieldError } from '../../shared/forms/field-error';
import { applyServerErrors } from '../../shared/forms/server-errors';
import { EmptyState } from '../../shared/ui/empty-state';
import { LoadError } from '../../shared/ui/load-error';
import { Loading } from '../../shared/ui/loading';
import { AdminDialog } from './admin-dialog';
import { SLUG_MAX_LENGTH, SLUG_PATTERN, slugify } from './slug';
import { ThemePreview } from './theme-preview';

interface PageData {
  theatre: TheatreResponse | null;
  admins: UserResponse[];
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const URL_PATTERN = /^https?:\/\/\S+$/i;
const DEFAULT_COLOR = '#6750A4';

/**
 * Creazione e modifica di un teatro, con l'anteprima del tema mentre si sceglie il colore.
 * In modifica mostra anche gli amministratori del teatro e permette di crearne di nuovi.
 * Per un teatro nuovo lo slug segue il nome finché l'utente non lo modifica a mano.
 */
@Component({
  selector: 'app-theatre-editor',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatSlideToggleModule,
    MatProgressBarModule,
    TranslocoPipe,
    FieldError,
    Loading,
    LoadError,
    EmptyState,
    ThemePreview,
  ],
  templateUrl: './theatre-editor.html',
  styleUrl: './theatre-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheatreEditor {
  private readonly api = inject(SuperAdminApi);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly errorMessages = inject(ErrorMessages);

  /** Parametro di rotta; assente per un teatro nuovo. */
  readonly theatreId = input<string>();

  private readonly reload = signal(0);
  protected readonly state = toSignal(
    toObservable(computed(() => [this.theatreId(), this.reload()] as const)).pipe(
      switchMap(([id]) =>
        (id
          ? forkJoin({ theatre: this.api.getTheatre(+id), admins: this.api.listAdmins(+id) })
          : of<PageData>({ theatre: null, admins: [] })
        ).pipe(toLoadState()),
      ),
    ),
    { initialValue: LOADING as LoadState<PageData> },
  );
  protected readonly admins = linkedSignal(() => {
    const s = this.state();
    return s.status === 'ok' ? s.data.admins : [];
  });

  // Stessi vincoli del TheatreRequest del backend
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    slug: ['', [Validators.required, Validators.maxLength(SLUG_MAX_LENGTH), Validators.pattern(SLUG_PATTERN)]],
    city: ['', Validators.maxLength(100)],
    description: [''],
    logoUrl: ['', [Validators.maxLength(500), Validators.pattern(URL_PATTERN)]],
    primaryColor: [DEFAULT_COLOR, Validators.pattern(HEX_COLOR)],
    active: [true],
  });
  protected readonly saving = signal(false);
  protected readonly isNew = computed(() => !this.theatreId());

  /** Valore del form come signal, per l'anteprima e gli avvisi. */
  private readonly formValue = toSignal(
    this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())),
    { requireSync: true },
  );
  protected readonly previewName = computed(() => this.formValue().name.trim());
  protected readonly previewColor = computed(() => this.formValue().primaryColor);
  /** Lo slug di un teatro esistente è cambiato: il vecchio indirizzo pubblico smetterà di funzionare. */
  protected readonly slugChanged = computed(() => {
    const slug = this.formValue().slug;
    const s = this.state();
    return s.status === 'ok' && !!s.data.theatre && slug !== s.data.theatre.slug;
  });

  /** Lo slug segue il nome finché l'utente non lo tocca (solo per i teatri nuovi). */
  private slugTouchedByUser = false;

  constructor() {
    // Popola il form quando arrivano i dati del teatro
    effect(() => {
      const s = this.state();
      if (s.status !== 'ok' || !s.data.theatre) return;
      const t = s.data.theatre;
      untracked(() =>
        this.form.reset({
          name: t.name,
          slug: t.slug,
          city: t.city ?? '',
          description: t.description ?? '',
          logoUrl: t.logoUrl ?? '',
          primaryColor: t.primaryColor ?? DEFAULT_COLOR,
          active: t.active,
        }),
      );
    });
    this.form.controls.name.valueChanges.pipe(takeUntilDestroyed()).subscribe((name) => {
      if (this.isNew() && !this.slugTouchedByUser) {
        this.form.controls.slug.setValue(slugify(name), { emitEvent: false });
      }
    });
  }

  protected onSlugInput(): void {
    this.slugTouchedByUser = true;
  }

  /** Il selettore nativo restituisce sempre #rrggbb minuscolo. */
  protected onColorPicked(value: string): void {
    this.form.controls.primaryColor.setValue(value.toUpperCase());
    this.form.controls.primaryColor.markAsDirty();
  }

  protected colorForPicker(): string {
    const value = this.form.controls.primaryColor.value;
    return HEX_COLOR.test(value) ? value.toLowerCase() : DEFAULT_COLOR.toLowerCase();
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const blankToNull = (value: string) => value.trim() || null;
    const request: TheatreRequest = {
      name: v.name.trim(),
      slug: v.slug,
      city: blankToNull(v.city),
      description: blankToNull(v.description),
      logoUrl: blankToNull(v.logoUrl),
      primaryColor: blankToNull(v.primaryColor)?.toUpperCase() ?? null,
      active: v.active,
    };
    const id = this.theatreId();
    this.saving.set(true);
    (id ? this.api.updateTheatre(+id, request) : this.api.createTheatre(request)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        if (id) {
          this.notifier.success('superadmin.saved', { name: saved.name });
          this.retry();
        } else {
          this.notifier.success('superadmin.created', { name: saved.name });
          // Si passa alla modifica, dove si possono aggiungere gli amministratori
          void this.router.navigate(['/superadmin/theatres', saved.id], { replaceUrl: true });
        }
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (error instanceof ApiError && error.status === 409) {
          this.form.controls.slug.setErrors({ server: this.errorMessages.messageFor(error) });
          this.form.controls.slug.markAsTouched();
        } else if (!applyServerErrors(this.form, error)) {
          this.notifier.error(error);
        }
      },
    });
  }

  protected addAdmin(theatre: TheatreResponse): void {
    this.dialog
      .open(AdminDialog, { data: theatre, width: '480px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe((admin) => {
        this.admins.update((list) => [...list, admin].sort((a, b) => a.fullName.localeCompare(b.fullName)));
        this.notifier.success('superadmin.admins.created', { name: admin.fullName });
      });
  }
}
