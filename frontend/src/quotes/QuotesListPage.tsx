import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listQuotes } from '../api';
import { ErrorAlert } from '../auth/ErrorAlert';
import { toErrorState, type ErrorState } from '../auth/errors';
import type { Quote } from '../types/api';
import {
  formatDateTime,
  formatMoney,
  formatNumber,
  isExpired,
  riskBandClass,
} from './format';

export function QuotesListPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorState | null>(null);

  useEffect(() => {
    let active = true;

    listQuotes()
      .then((response) => {
        if (active) {
          setQuotes(response.results);
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(toErrorState(loadError, 'Failed to load quotes'));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="container py-4" style={{ maxWidth: '960px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h3 mb-0">My quotes</h1>
        <Link className="btn btn-primary btn-sm" to="/">
          Get a new quote
        </Link>
      </div>

      {loading && (
        <p className="text-muted" role="status">
          Loading quotes...
        </p>
      )}

      {error && <ErrorAlert error={error} />}

      {!loading && !error && quotes.length === 0 && (
        <div className="card">
          <div className="card-body text-center py-5">
            <p className="mb-3">You have no quotes yet.</p>
            <Link className="btn btn-primary" to="/">
              Get your first quote
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && quotes.length > 0 && (
        <>
          <p className="text-muted small">
            Showing your latest {quotes.length}{' '}
            {quotes.length === 1 ? 'quote' : 'quotes'}, newest first.
          </p>
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <caption className="visually-hidden">
                Your quotes, newest first
              </caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">System size</th>
                  <th scope="col">Price</th>
                  <th scope="col">Risk band</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {quotes.map((quote) => {
                  const dateText = formatDateTime(quote.createdAt);
                  const expired = isExpired(quote.expiresAt);
                  return (
                    <tr key={quote.id}>
                      <th className="fw-normal" scope="row">
                        <time dateTime={quote.createdAt}>{dateText}</time>
                        {expired && (
                          <span className="badge text-bg-secondary ms-2">
                            Expired
                          </span>
                        )}
                      </th>
                      <td>{formatNumber(quote.systemSizeKw)} kW</td>
                      <td>{formatMoney(quote.systemPrice, quote.currency)}</td>
                      <td>
                        <span
                          aria-label={`Risk band ${quote.riskBand}`}
                          className={`badge ${riskBandClass(quote.riskBand)}`}
                        >
                          {quote.riskBand}
                        </span>
                      </td>
                      <td>
                        <Link
                          aria-label={`View details for quote from ${dateText}`}
                          to={`/quotes/${quote.id}`}
                        >
                          View details
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
