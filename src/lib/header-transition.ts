export type HeaderVariant = "hero" | "auth" | "beranda" | "default";

interface HeaderState {
  variant: HeaderVariant;
  height: number;
}

let lastHeaderState: HeaderState | null = null;

export function getLastHeaderState(): HeaderState | null {
  return lastHeaderState;
}

export function setLastHeaderState(variant: HeaderVariant, height: number): void {
  lastHeaderState = { variant, height };
}
