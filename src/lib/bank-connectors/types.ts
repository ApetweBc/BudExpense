export type BankAccount = {
  externalId: string;
  name: string;
  last4?: string;
  type?: string;
};

export type NormalizedBankTransaction = {
  externalId: string;
  occurredOn: string;
  amountCents: number; // positive = money out, negative = money in
  description: string;
  merchant?: string | null;
  accountExternalId?: string;
};

export class ConnectorNotConfiguredError extends Error {
  constructor(public provider: string) {
    super(`${provider} is not configured. Add its credentials to your environment first.`);
    this.name = "ConnectorNotConfiguredError";
  }
}

export interface BankConnector {
  id: string;
  displayName: string;
  description: string;
  regions: string;
  isConfigured(): boolean;
  setupSteps: string[];
  getAccounts(): Promise<BankAccount[]>;
  syncTransactions(options: { since?: Date }): Promise<NormalizedBankTransaction[]>;
}
