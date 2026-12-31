export interface Work {
  readonly photo: string;
  readonly en: string;
  readonly ru: string;
  readonly year?: number;
}

export const works: readonly Work[] = [];
