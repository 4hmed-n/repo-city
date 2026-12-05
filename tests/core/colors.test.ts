import { describe, it, expect } from 'vitest';
import { extensionOf, colorForExtension, DIFF_COLORS } from '../../src/core/colors';

describe('extensionOf', () => {
  it('extracts extension from simple filename', () => {
    expect(extensionOf('file.ts')).toBe('ts');
    expect(extensionOf('file.txt')).toBe('txt');
  });

  it('extracts extension from path', () => {
    expect(extensionOf('src/main.ts')).toBe('ts');
    expect(extensionOf('dir/subdir/file.py')).toBe('py');
  });

  it('returns lowercase extension', () => {
    expect(extensionOf('File.TS')).toBe('ts');
    expect(extensionOf('README.MD')).toBe('md');
  });

  it('uses last dot for multiple dots', () => {
    expect(extensionOf('file.test.ts')).toBe('ts');
    expect(extensionOf('archive.tar.gz')).toBe('gz');
  });

  it('returns (none) for no extension', () => {
    expect(extensionOf('Makefile')).toBe('(none)');
    expect(extensionOf('README')).toBe('(none)');
  });

  it('returns (none) for dotfiles', () => {
    expect(extensionOf('.gitignore')).toBe('(none)');
    expect(extensionOf('.eslintrc')).toBe('(none)');
  });

  it('handles dotfiles in paths', () => {
    expect(extensionOf('dir/.gitignore')).toBe('(none)');
    expect(extensionOf('.config/settings.json')).toBe('json');
  });

  it('handles root files', () => {
    expect(extensionOf('main.ts')).toBe('ts');
    expect(extensionOf('.env')).toBe('(none)');
  });
});

describe('colorForExtension', () => {
  it('returns fixed colors for known extensions', () => {
    expect(colorForExtension('ts')).toBe(0x3178c6);
    expect(colorForExtension('js')).toBe(0xf7df1e);
    expect(colorForExtension('py')).toBe(0x3776ab);
    expect(colorForExtension('md')).toBe(0x083fa1);
  });

  it('returns same color for same unknown extension', () => {
    const color1 = colorForExtension('xyz');
    const color2 = colorForExtension('xyz');
    expect(color1).toBe(color2);
  });

  it('returns valid hex color', () => {
    const color = colorForExtension('unknown');
    expect(color).toBeGreaterThanOrEqual(0);
    expect(color).toBeLessThanOrEqual(0xffffff);
  });

  it('handles (none) extension', () => {
    const color = colorForExtension('(none)');
    expect(typeof color).toBe('number');
  });

  it('distributes unknown extensions across palette', () => {
    const colors = new Set();
    const extensions = ['ext1', 'ext2', 'ext3', 'ext4', 'ext5', 'ext6', 'ext7', 'ext8', 'ext9', 'ext10', 'ext11'];
    
    for (const ext of extensions) {
      colors.add(colorForExtension(ext));
    }
    
    // Should have multiple different colors
    expect(colors.size).toBeGreaterThan(1);
  });
});

describe('DIFF_COLORS', () => {
  it('has all required status colors', () => {
    expect(DIFF_COLORS.identical).toBe(0x8a8f98);
    expect(DIFF_COLORS.changed).toBe(0xe69f00);
    expect(DIFF_COLORS.unique).toBe(0x56b4e9);
  });

  it('has exactly three colors', () => {
    expect(Object.keys(DIFF_COLORS)).toHaveLength(3);
  });
});
