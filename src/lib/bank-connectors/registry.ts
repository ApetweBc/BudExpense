import {
  ConnectorNotConfiguredError,
  type BankAccount,
  type BankConnector,
  type NormalizedBankTransaction,
} from "./types";

/**
 * Adapter slots for real bank aggregation. Each provider is activated by setting
 * its environment variables (see .env.example) and implementing the two methods
 * below with that provider's SDK. All synced rows flow through the same
 * deduplication + audit pipeline as CSV imports (see src/services/imports.ts).
 */
function stubConnector(config: {
  id: string;
  displayName: string;
  description: string;
  regions: string;
  envVars: string[];
  setupSteps: string[];
}): BankConnector {
  const configured = () => config.envVars.every((key) => Boolean(process.env[key]?.trim()));
  const notReady = (): never => {
    throw new ConnectorNotConfiguredError(config.displayName);
  };
  return {
    id: config.id,
    displayName: config.displayName,
    description: config.description,
    regions: config.regions,
    setupSteps: config.setupSteps,
    isConfigured: configured,
    getAccounts: async (): Promise<BankAccount[]> => {
      if (!configured()) notReady();
      // Implement with provider SDK once credentials are supplied.
      return [];
    },
    syncTransactions: async (): Promise<NormalizedBankTransaction[]> => {
      if (!configured()) notReady();
      // Implement with provider SDK once credentials are supplied.
      return [];
    },
  };
}

export const BANK_CONNECTORS: BankConnector[] = [
  stubConnector({
    id: "plaid",
    displayName: "Plaid",
    description: "Link US & Canadian banks, credit cards, and investment accounts.",
    regions: "United States, Canada",
    envVars: ["PLAID_CLIENT_ID", "PLAID_SECRET"],
    setupSteps: [
      "Create a Plaid developer account and get client_id + secret.",
      "Add PLAID_CLIENT_ID, PLAID_SECRET, and PLAID_ENV to your environment.",
      "Implement Link token + exchange_public_token in src/lib/bank-connectors/registry.ts.",
      "Use sandbox keys first to test sync before requesting production access.",
    ],
  }),
  stubConnector({
    id: "teller",
    displayName: "Teller",
    description: "Developer-friendly bank data connection for US accounts.",
    regions: "United States",
    envVars: ["TELLER_API_TOKEN"],
    setupSteps: [
      "Create a Teller account and generate an API token.",
      "Add TELLER_API_TOKEN to your environment.",
      "Implement Teller Connect + transactions endpoint in the Teller adapter.",
    ],
  }),
  stubConnector({
    id: "gocardless",
    displayName: "GoCardless Bank Account Data",
    description: "Open Banking bank sync for UK and EU accounts.",
    regions: "United Kingdom, European Union",
    envVars: ["GOCARDLESS_ACCESS_TOKEN"],
    setupSteps: [
      "Register with GoCardless Bank Account Data for your country.",
      "Add GOCARDLESS_ACCESS_TOKEN to your environment.",
      "Implement institution auth + transactions endpoint in the GoCardless adapter.",
    ],
  }),
];

export function getConnector(id: string): BankConnector | undefined {
  return BANK_CONNECTORS.find((c) => c.id === id);
}
