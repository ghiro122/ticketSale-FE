import { Pipe, PipeTransform } from '@angular/core';

/**
 * Sceglie la chiave di traduzione singolare o plurale:
 * {{ 'reviews.count' | pluralKey: n | transloco: { count: n } }} usa reviews.count.one o reviews.count.other.
 * Basta per italiano e inglese, che hanno solo queste due forme.
 */
@Pipe({ name: 'pluralKey' })
export class PluralKeyPipe implements PipeTransform {
  transform(baseKey: string, count: number): string {
    return `${baseKey}.${count === 1 ? 'one' : 'other'}`;
  }
}
