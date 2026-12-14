import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createQuote } from '../api';
import { ErrorAlert } from '../auth/ErrorAlert';
import { toErrorState, type ErrorState } from '../auth/errors';
import type { User } from '../types/api';
import { formatMoney } from './format';

type FieldName =
  'address' | 'monthlyConsumptionKwh' | 'systemSizeKw' | 'downPayment';

type FieldErrors = Partial<Record<FieldName, string>>;

interface FormValues {
  address: string;
  monthlyConsumptionKwh: string;
  systemSizeKw: string;
  downPayment: string;
}

const FIELD_ORDER: FieldName[] = [
  'address',
  'monthlyConsumptionKwh',
  'systemSizeKw',
  'downPayment',
];

const FIELD_IDS: Record<FieldName, string> = {
  address: 'quote-address',
  monthlyConsumptionKwh: 'quote-monthly-consumption',
  systemSizeKw: 'quote-system-size',
  downPayment: 'quote-down-payment',
};

const SYSTEM_PRICE_PER_KW = 1200;

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseNumberInput(
  raw: string,
): { value: number; decimals: number } | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return null;
  }
  const dotIndex = trimmed.indexOf('.');
  const decimals = dotIndex === -1 ? 0 : trimmed.length - dotIndex - 1;
  return { value, decimals };
}

function validateField(field: FieldName, values: FormValues): string | null {
  switch (field) {
    case 'address': {
      const trimmed = values.address.trim();
      if (!trimmed) {
        return 'Address is required.';
      }
      if (trimmed.length > 500) {
        return 'Address must be 500 characters or fewer.';
      }
      return null;
    }
    case 'monthlyConsumptionKwh': {
      if (!values.monthlyConsumptionKwh.trim()) {
        return 'Monthly consumption is required.';
      }
      const parsed = parseNumberInput(values.monthlyConsumptionKwh);
      if (!parsed) {
        return 'Enter a number of 0 or more.';
      }
      if (parsed.decimals > 3) {
        return 'Use at most 3 decimal places.';
      }
      return null;
    }
    case 'systemSizeKw': {
      if (!values.systemSizeKw.trim()) {
        return 'System size is required.';
      }
      const parsed = parseNumberInput(values.systemSizeKw);
      if (!parsed || parsed.value <= 0) {
        return 'Enter a number greater than 0.';
      }
      if (parsed.decimals > 3) {
        return 'Use at most 3 decimal places.';
      }
      return null;
    }
    case 'downPayment': {
      if (!values.downPayment.trim()) {
        return null;
      }
      const parsed = parseNumberInput(values.downPayment);
      if (!parsed) {
        return 'Enter a number of 0 or more.';
      }
      if (parsed.decimals > 2) {
        return 'Use at most 2 decimal places.';
      }
      const systemSize = parseNumberInput(values.systemSizeKw);
      if (systemSize && systemSize.value > 0) {
        const systemPrice = roundMoney(systemSize.value * SYSTEM_PRICE_PER_KW);
        if (parsed.value >= systemPrice) {
          return `Down payment must be less than the system price (${formatMoney(systemPrice, 'EUR')}).`;
        }
      }
      return null;
    }
  }
}

export function QuoteFormPage({ user }: { user: User }) {
  const navigate = useNavigate();
  const [values, setValues] = useState<FormValues>({
    address: '',
    monthlyConsumptionKwh: '',
    systemSizeKw: '',
    downPayment: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<ErrorState | null>(null);

  const addressRef = useRef<HTMLInputElement>(null);
  const consumptionRef = useRef<HTMLInputElement>(null);
  const sizeRef = useRef<HTMLInputElement>(null);
  const downPaymentRef = useRef<HTMLInputElement>(null);

  function setFieldValue(field: FieldName, value: string) {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    if (errors[field]) {
      const nextError = validateField(field, nextValues);
      setErrors((previous) => {
        const next = { ...previous };
        if (nextError) {
          next[field] = nextError;
        } else {
          delete next[field];
        }
        return next;
      });
    }
  }

  function handleBlur(field: FieldName) {
    const nextError = validateField(field, values);
    setErrors((previous) => {
      const next = { ...previous };
      if (nextError) {
        next[field] = nextError;
      } else {
        delete next[field];
      }
      return next;
    });
  }

  function focusField(field: FieldName) {
    const refs = {
      address: addressRef,
      monthlyConsumptionKwh: consumptionRef,
      systemSizeKw: sizeRef,
      downPayment: downPaymentRef,
    };
    refs[field].current?.focus();
  }

  function describedBy(field: FieldName, helpId?: string): string | undefined {
    const ids: string[] = [];
    if (errors[field]) {
      ids.push(`${FIELD_IDS[field]}-error`);
    }
    if (helpId) {
      ids.push(helpId);
    }
    return ids.length > 0 ? ids.join(' ') : undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: FieldErrors = {};
    for (const field of FIELD_ORDER) {
      const error = validateField(field, values);
      if (error) {
        nextErrors[field] = error;
      }
    }
    setErrors(nextErrors);

    const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field]);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }

    const monthlyConsumption = parseNumberInput(values.monthlyConsumptionKwh);
    const systemSize = parseNumberInput(values.systemSizeKw);
    if (!monthlyConsumption || !systemSize) {
      return;
    }

    const downPayment = values.downPayment.trim()
      ? parseNumberInput(values.downPayment)?.value
      : undefined;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const quote = await createQuote({
        address: values.address.trim(),
        monthlyConsumptionKwh: monthlyConsumption.value,
        systemSizeKw: systemSize.value,
        ...(downPayment !== undefined ? { downPayment } : {}),
      });
      navigate(`/quotes/${quote.id}`, { state: { quote, created: true } });
    } catch (error: unknown) {
      setSubmitError(toErrorState(error, 'Failed to get pre-qualification'));
      setSubmitting(false);
    }
  }

  return (
    <main className="container py-4" style={{ maxWidth: '720px' }}>
      <h1 className="h3 mb-2">Get a solar financing quote</h1>
      <p className="text-muted mb-4">
        Enter your installation details to get a pre-qualification with the
        system price, risk band, and installment offers.
      </p>

      {submitError && <ErrorAlert error={submitError} />}

      <div className="card shadow-sm">
        <div className="card-body">
          <form noValidate onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" htmlFor="quote-full-name">
                  Full name
                </label>
                <input
                  aria-readonly="true"
                  autoComplete="name"
                  className="form-control"
                  id="quote-full-name"
                  readOnly
                  type="text"
                  value={user.fullName}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="quote-email">
                  Email
                </label>
                <input
                  aria-readonly="true"
                  autoComplete="email"
                  className="form-control"
                  id="quote-email"
                  readOnly
                  type="email"
                  value={user.email}
                />
              </div>

              <div className="col-12">
                <label className="form-label" htmlFor={FIELD_IDS.address}>
                  Address
                </label>
                <input
                  aria-describedby={describedBy('address')}
                  aria-invalid={errors.address ? true : undefined}
                  autoComplete="street-address"
                  className={`form-control${errors.address ? ' is-invalid' : ''}`}
                  disabled={submitting}
                  id={FIELD_IDS.address}
                  maxLength={500}
                  onBlur={() => handleBlur('address')}
                  onChange={(event) =>
                    setFieldValue('address', event.target.value)
                  }
                  ref={addressRef}
                  required
                  type="text"
                  value={values.address}
                />
                {errors.address && (
                  <div
                    className="invalid-feedback"
                    id={`${FIELD_IDS.address}-error`}
                  >
                    {errors.address}
                  </div>
                )}
              </div>

              <div className="col-md-6">
                <label
                  className="form-label"
                  htmlFor={FIELD_IDS.monthlyConsumptionKwh}
                >
                  Monthly consumption (kWh)
                </label>
                <input
                  aria-describedby={describedBy(
                    'monthlyConsumptionKwh',
                    'quote-monthly-consumption-help',
                  )}
                  aria-invalid={errors.monthlyConsumptionKwh ? true : undefined}
                  className={`form-control${errors.monthlyConsumptionKwh ? ' is-invalid' : ''}`}
                  disabled={submitting}
                  id={FIELD_IDS.monthlyConsumptionKwh}
                  inputMode="decimal"
                  min="0"
                  onBlur={() => handleBlur('monthlyConsumptionKwh')}
                  onChange={(event) =>
                    setFieldValue('monthlyConsumptionKwh', event.target.value)
                  }
                  ref={consumptionRef}
                  required
                  step="0.001"
                  type="number"
                  value={values.monthlyConsumptionKwh}
                />
                <div className="form-text" id="quote-monthly-consumption-help">
                  Average monthly electricity consumption in kWh.
                </div>
                {errors.monthlyConsumptionKwh && (
                  <div
                    className="invalid-feedback"
                    id={`${FIELD_IDS.monthlyConsumptionKwh}-error`}
                  >
                    {errors.monthlyConsumptionKwh}
                  </div>
                )}
              </div>

              <div className="col-md-6">
                <label className="form-label" htmlFor={FIELD_IDS.systemSizeKw}>
                  System size (kW)
                </label>
                <input
                  aria-describedby={describedBy(
                    'systemSizeKw',
                    'quote-system-size-help',
                  )}
                  aria-invalid={errors.systemSizeKw ? true : undefined}
                  className={`form-control${errors.systemSizeKw ? ' is-invalid' : ''}`}
                  disabled={submitting}
                  id={FIELD_IDS.systemSizeKw}
                  inputMode="decimal"
                  min="0"
                  onBlur={() => handleBlur('systemSizeKw')}
                  onChange={(event) =>
                    setFieldValue('systemSizeKw', event.target.value)
                  }
                  ref={sizeRef}
                  required
                  step="0.001"
                  type="number"
                  value={values.systemSizeKw}
                />
                <div className="form-text" id="quote-system-size-help">
                  Solar system size in kW.
                </div>
                {errors.systemSizeKw && (
                  <div
                    className="invalid-feedback"
                    id={`${FIELD_IDS.systemSizeKw}-error`}
                  >
                    {errors.systemSizeKw}
                  </div>
                )}
              </div>

              <div className="col-md-6">
                <label className="form-label" htmlFor={FIELD_IDS.downPayment}>
                  Down payment (EUR){' '}
                  <span className="text-muted fw-normal">(optional)</span>
                </label>
                <input
                  aria-describedby={describedBy(
                    'downPayment',
                    'quote-down-payment-help',
                  )}
                  aria-invalid={errors.downPayment ? true : undefined}
                  className={`form-control${errors.downPayment ? ' is-invalid' : ''}`}
                  disabled={submitting}
                  id={FIELD_IDS.downPayment}
                  inputMode="decimal"
                  min="0"
                  onBlur={() => handleBlur('downPayment')}
                  onChange={(event) =>
                    setFieldValue('downPayment', event.target.value)
                  }
                  ref={downPaymentRef}
                  step="0.01"
                  type="number"
                  value={values.downPayment}
                />
                <div className="form-text" id="quote-down-payment-help">
                  Optional upfront payment in EUR.
                </div>
                {errors.downPayment && (
                  <div
                    className="invalid-feedback"
                    id={`${FIELD_IDS.downPayment}-error`}
                  >
                    {errors.downPayment}
                  </div>
                )}
              </div>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2 mt-4">
              <button
                aria-busy={submitting}
                className="btn btn-primary"
                disabled={submitting}
                type="submit"
              >
                {submitting
                  ? 'Getting pre-qualification...'
                  : 'Get pre-qualification'}
              </button>
              <Link className="btn btn-link" to="/quotes">
                My quotes
              </Link>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
