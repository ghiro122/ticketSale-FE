import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslocoPipe } from '@jsverse/transloco';
import { startWith } from 'rxjs';
import { AdminApi } from '../../../core/api/admin-api';
import { ShowRequest, ShowResponse } from '../../../core/api/models';
import { Notifier } from '../../../core/ui/notifier';
import { FieldError } from '../../../shared/forms/field-error';
import { applyServerErrors } from '../../../shared/forms/server-errors';

export interface ShowDialogData {
  /** Null per un nuovo spettacolo. */
  show: ShowResponse | null;
  /** Generi già usati dal teatro, suggeriti nel campo. */
  genres: string[];
}

const URL_PATTERN = /^https?:\/\/\S+$/i;

/** Creazione e modifica di uno spettacolo. Si chiude con lo spettacolo salvato. */
@Component({
  selector: 'app-show-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatAutocompleteModule,
    MatSlideToggleModule,
    MatProgressBarModule,
    TranslocoPipe,
    FieldError,
  ],
  templateUrl: './show-dialog.html',
  styleUrl: './show-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShowDialog {
  protected readonly data = inject<ShowDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<ShowDialog, ShowResponse>>(MatDialogRef);
  private readonly api = inject(AdminApi);
  private readonly notifier = inject(Notifier);

  private readonly show = this.data.show;
  // Stessi vincoli dello ShowRequest del backend
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: [this.show?.title ?? '', [Validators.required, Validators.maxLength(200)]],
    genre: [this.show?.genre ?? '', Validators.maxLength(60)],
    durationMinutes: [
      this.show?.durationMinutes ?? 120,
      [Validators.required, Validators.min(1), Validators.max(1440)],
    ],
    imageUrl: [this.show?.imageUrl ?? '', [Validators.maxLength(500), Validators.pattern(URL_PATTERN)]],
    description: [this.show?.description ?? ''],
    active: [this.show?.active ?? true],
  });
  protected readonly saving = signal(false);

  private readonly genreInput = toSignal(
    this.form.controls.genre.valueChanges.pipe(startWith(this.form.controls.genre.value)),
    { requireSync: true },
  );
  protected readonly genreOptions = computed(() => {
    const typed = this.genreInput().trim().toLowerCase();
    return this.data.genres.filter((g) => g.toLowerCase().includes(typed) && g.toLowerCase() !== typed);
  });

  private readonly imageInput = toSignal(
    this.form.controls.imageUrl.valueChanges.pipe(startWith(this.form.controls.imageUrl.value)),
    { requireSync: true },
  );
  protected readonly imagePreview = computed(() => {
    const url = this.imageInput().trim();
    return URL_PATTERN.test(url) ? url : null;
  });
  protected readonly imageBroken = signal(false);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const blankToNull = (value: string) => value.trim() || null;
    const request: ShowRequest = {
      title: v.title.trim(),
      genre: blankToNull(v.genre),
      durationMinutes: v.durationMinutes,
      imageUrl: blankToNull(v.imageUrl),
      description: blankToNull(v.description),
      active: v.active,
    };
    this.saving.set(true);
    const call = this.show ? this.api.updateShow(this.show.id, request) : this.api.createShow(request);
    call.subscribe({
      next: (saved) => this.dialogRef.close(saved),
      error: (error: unknown) => {
        this.saving.set(false);
        if (!applyServerErrors(this.form, error)) this.notifier.error(error);
      },
    });
  }
}
