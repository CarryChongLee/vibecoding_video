export declare const EXPLAINER_SPEC_VERSION: 1;
export declare const EXPLAINER_KINDS: readonly string[];
export type ExplainerValidationResult =
  | {ok: true; warnings: string[]}
  | {ok: false; reason: string};
export declare function validateExplainerSpec(spec: unknown): ExplainerValidationResult;
