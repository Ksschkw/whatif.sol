/**
 * Domain model for Solana Actions (Blinks) metadata and execution receipts.
 * Imports nothing from the rest of the project.
 */

export interface BlinkActionMetadata {
  readonly type: "action";
  readonly icon: string;
  readonly title: string;
  readonly description: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly error?: { readonly message: string };
  readonly links?: {
    readonly actions: readonly {
      readonly type: "transaction" | "post";
      readonly label: string;
      readonly href: string;
      readonly parameters?: readonly {
        readonly name: string;
        readonly label: string;
        readonly required?: boolean;
      }[];
    }[];
  };
}

export interface BlinkExecutionPayload {
  readonly type: "transaction";
  readonly transaction: string;
  readonly message: string;
}
