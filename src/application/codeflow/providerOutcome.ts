import {
  CodeFlowTimeoutError,
  CodeFlowUnavailableError,
  CodeFlowUnresolvedError,
} from '../../domain/errors';

export type ProviderOutcomeStatus =
  | 'success'
  | 'empty'
  | 'partial'
  | 'unsupported'
  | 'unavailable'
  | 'ambiguous'
  | 'error'
  | 'timeout'
  | 'stale';

export interface ProviderOutcome<T> {
  status: ProviderOutcomeStatus;
  value?: T;
  message?: string;
}

export function providerArrayOutcome<T>(
  value: T[],
  options: { status?: 'success' | 'empty' | 'partial'; message?: string } = {},
): ProviderOutcome<T[]> {
  const status = options.status ?? (value.length > 0 ? 'success' : 'empty');
  return {
    status,
    value,
    ...(options.message ? { message: options.message } : {}),
  };
}

export function providerUnavailable<T>(message: string): ProviderOutcome<T> {
  return { status: 'unavailable', message };
}

export function providerUnsupported<T>(message: string): ProviderOutcome<T> {
  return { status: 'unsupported', message };
}

export interface UnwrappedProviderOutcome<T> {
  value: T;
  partial: boolean;
  message?: string;
}

/**
 * Converts a provider outcome into a value or a typed error.
 *
 * `empty` is a successful provider answer: it means the provider answered with
 * zero results, not that the capability is unsupported.
 */
export function unwrapProviderOutcome<T>(
  outcome: ProviderOutcome<T>,
  operation: string,
): UnwrappedProviderOutcome<T> {
  if (outcome.status === 'success' || outcome.status === 'empty') {
    return { value: outcome.value as T, partial: false };
  }
  if (outcome.status === 'partial') {
    return {
      value: outcome.value as T,
      partial: true,
      ...(outcome.message ? { message: outcome.message } : {}),
    };
  }
  const message =
    outcome.message ?? `The language provider could not complete ${operation}.`;
  if (outcome.status === 'unsupported' || outcome.status === 'unavailable') {
    throw new CodeFlowUnavailableError(message);
  }
  if (outcome.status === 'ambiguous') {
    throw new CodeFlowUnresolvedError(message);
  }
  if (outcome.status === 'timeout') {
    throw new CodeFlowTimeoutError(message);
  }
  throw new Error(message);
}
