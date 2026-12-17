import { contrastRatio, mixWithBlack, textColorOn, themeColors } from './theme';

describe('textColorOn', () => {
  it('usa testo bianco sui colori scuri', () => {
    expect(textColorOn('#000000')).toBe('#ffffff');
    expect(textColorOn('#8b0000')).toBe('#ffffff');
  });

  it('usa testo nero sui colori chiari', () => {
    expect(textColorOn('#ffffff')).toBe('#000000');
    expect(textColorOn('#ffd54f')).toBe('#000000');
  });
});

describe('mixWithBlack', () => {
  it('scurisce il colore nella proporzione indicata', () => {
    expect(mixWithBlack('#ffffff', 0.5)).toBe('#808080');
    expect(mixWithBlack('#e0a526', 0)).toBe('#e0a526');
  });

  it('rende leggibile sul bianco un colore chiaro', () => {
    expect(textColorOn('#e0a526')).toBe('#000000');
    expect(textColorOn(mixWithBlack('#e0a526', 0.45))).toBe('#ffffff');
  });
});

describe('themeColors e contrastRatio', () => {
  it('calcola i rapporti di contrasto WCAG noti', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
  });

  it('scurisce il primario dei colori chiari e lascia invariati quelli scuri', () => {
    const light = themeColors('#E0A526');
    expect(light.onBrand).toBe('#000000');
    expect(light.primary).not.toBe('#E0A526');
    expect(contrastRatio(light.primary, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(themeColors('#8B1E3F')).toEqual({
      brand: '#8B1E3F',
      onBrand: '#ffffff',
      primary: '#8B1E3F',
      onPrimary: '#ffffff',
    });
  });
});
