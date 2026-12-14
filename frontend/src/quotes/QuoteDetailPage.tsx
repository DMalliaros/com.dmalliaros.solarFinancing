import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getQuote, listAdminQuotes } from '../api';
import { ErrorAlert } from '../auth/ErrorAlert';
import { toErrorState, type ErrorState } from '../auth/errors';
import type { Quote } from '../types/api';
import {
  formatApr,
  formatDateTime,
  formatMoney,
  formatNumber,
  isExpired,
  riskBandClass,
} from './format';

interface QuoteLocationState {
  quote?: Quote;
  created?: boolean;
}

export function QuoteDetailPage({ admin = false }: { admin?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const state = location.state as QuoteLocationState | null;
  const stateQuote = state?.quote && state.quote.id === id ? state.quote : null;
  const created = Boolean(state?.created && stateQuote);

  return (
    <QuoteDetailContent
      admin={admin}
      created={created}
      id={id}
      key={id ?? 'missing'}
      stateQuote={stateQuote}
    />
  );
}

function QuoteDetailContent({
  admin,
  id,
  stateQuote,
  created,
}: {
  admin: boolean;
  id?: string;
  stateQuote: Quote | null;
  created: boolean;
}) {
  const [quote, setQuote] = useState<Quote | null>(stateQuote);
  const [loading, setLoading] = useState(!stateQuote && Boolean(id));
  const [error, setError] = useState<ErrorState | null>(null);

  useEffect(() => {
    if (!id || stateQuote) {
      return;
    }

    let active = true;
    const loadQuote = admin
      ? listAdminQuotes().then(
          (response) =>
            response.results.find((candidate) => candidate.id === id) ?? null,
        )
      : getQuote(id);

    loadQuote
      .then((loadedQuote) => {
        if (active) {
          setQuote(loadedQuote);
          setLoading(false);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setQuote(null);
          setError(toErrorState(loadError, 'Failed to load quote'));
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [admin, id, stateQuote]);

  const backTo = admin ? '/admin/quotes' : '/quotes';
  const backLabel = admin ? 'Back to all quotes' : 'Back to my quotes';

  if (loading) {
    return (
      <main className="container py-4" style={{ maxWidth: '860px' }}>
        <p className="text-muted" role="status">
          Loading quote...
        </p>
      </main>
    );
  }

  if (error || !quote) {
    return (
      <main className="container py-4" style={{ maxWidth: '860px' }}>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h1 className="h3 mb-0">Quote details</h1>
          <Link className="btn btn-outline-secondary btn-sm" to={backTo}>
            {backLabel}
          </Link>
        </div>
        {error ? (
          <ErrorAlert error={error} />
        ) : (
          <p className="text-muted">Quote not found.</p>
        )}
      </main>
    );
  }

  const expired = isExpired(quote.expiresAt);

  return (
    <main className="container py-4" style={{ maxWidth: '860px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h3 mb-0">Quote details</h1>
        <div className="d-flex flex-wrap gap-2">
          <Link className="btn btn-outline-secondary btn-sm" to={backTo}>
            {backLabel}
          </Link>
          {!admin && (
            <Link className="btn btn-primary btn-sm" to="/">
              Get another quote
            </Link>
          )}
        </div>
      </div>

      {created && (
        <div className="alert alert-success" role="status">
          Your quote has been created.
        </div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card h-100">
            <div className="card-body">
              <h2 className="h6 text-muted text-uppercase">System price</h2>
              <p className="display-6 mb-0">
                {formatMoney(quote.systemPrice, quote.currency)}
              </p>
              {expired && (
                <span className="badge text-bg-secondary mt-2">Expired</span>
              )}
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card h-100">
            <div className="card-body">
              <h2 className="h6 text-muted text-uppercase">Risk band</h2>
              <p className="display-6 mb-0">
                <span
                  aria-label={`Risk band ${quote.riskBand}`}
                  className={`badge ${riskBandClass(quote.riskBand)}`}
                >
                  {quote.riskBand}
                </span>
              </p>
              <p className="text-muted small mb-0">
                Base APR {formatApr(quote.apr)}
              </p>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card h-100">
            <div className="card-body">
              <h2 className="h6 text-muted text-uppercase">
                Financed principal
              </h2>
              <p className="display-6 mb-0">
                {formatMoney(quote.principal, quote.currency)}
              </p>
              <p className="text-muted small mb-0">
                After {formatMoney(quote.downPayment, quote.currency)} down
                payment
              </p>
            </div>
          </div>
        </div>
      </div>

      <section aria-labelledby="offers-heading" className="mb-4">
        <h2 className="h5" id="offers-heading">
          Installment offers
        </h2>
        <div className="table-responsive">
          <table className="table table-striped align-middle mb-0">
            <caption className="visually-hidden">
              Installment offers for {quote.offers.length} loan terms
            </caption>
            <thead>
              <tr>
                <th scope="col">Term</th>
                <th scope="col">APR</th>
                <th scope="col">Financed principal</th>
                <th scope="col">Monthly payment</th>
              </tr>
            </thead>
            <tbody>
              {quote.offers.map((offer) => (
                <tr key={offer.termYears}>
                  <th scope="row">{offer.termYears} years</th>
                  <td>{formatApr(offer.apr)}</td>
                  <td>{formatMoney(offer.principalUsed, quote.currency)}</td>
                  <td className="fw-semibold">
                    {formatMoney(offer.monthlyPayment, quote.currency)}
                    <span className="text-muted fw-normal"> / month</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="quote-info-heading">
        <h2 className="h5" id="quote-info-heading">
          Quote information
        </h2>
        <div className="card">
          <div className="card-body">
            <dl className="row mb-0">
              <dt className="col-sm-4">Address</dt>
              <dd className="col-sm-8">{quote.address}</dd>

              <dt className="col-sm-4">Monthly consumption</dt>
              <dd className="col-sm-8">
                {formatNumber(quote.monthlyConsumptionKwh)} kWh
              </dd>

              <dt className="col-sm-4">System size</dt>
              <dd className="col-sm-8">
                {formatNumber(quote.systemSizeKw)} kW
              </dd>

              <dt className="col-sm-4">Down payment</dt>
              <dd className="col-sm-8">
                {formatMoney(quote.downPayment, quote.currency)}
              </dd>

              <dt className="col-sm-4">Created</dt>
              <dd className="col-sm-8">
                <time dateTime={quote.createdAt}>
                  {formatDateTime(quote.createdAt)}
                </time>
              </dd>

              <dt className="col-sm-4">Expires</dt>
              <dd className="col-sm-8">
                <time dateTime={quote.expiresAt}>
                  {formatDateTime(quote.expiresAt)}
                </time>
                {expired && (
                  <span className="badge text-bg-secondary ms-2">Expired</span>
                )}
              </dd>
            </dl>
          </div>
        </div>
      </section>
    </main>
  );
}
