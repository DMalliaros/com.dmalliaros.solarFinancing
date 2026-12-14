import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAdminQuotes } from '../api';
import { ErrorAlert } from '../auth/ErrorAlert';
import { toErrorState, type ErrorState } from '../auth/errors';
import type { AdminQuote } from '../types/api';
import {
  formatDateTime,
  formatMoney,
  formatNumber,
  isExpired,
  riskBandClass,
} from './format';

const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MAX_LENGTH = 254;

export function AdminQuotesPage() {
  const [search, setSearch] = useState('');
  const [quotes, setQuotes] = useState<AdminQuote[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);

  const trimmedSearch = search.trim();

  function handleSearchChange(value: string) {
    setSearch(value);
    const nextTrimmed = value.trim();
    if (nextTrimmed === trimmedSearch) {
      return;
    }

    setError(null);
    if (!nextTrimmed) {
      setQuotes([]);
      setLoading(false);
    } else {
      setLoading(true);
    }
  }

  useEffect(() => {
    if (!trimmedSearch) {
      return;
    }

    let active = true;

    const timer = window.setTimeout(() => {
      listAdminQuotes(trimmedSearch)
        .then((response) => {
          if (active) {
            setQuotes(response.results);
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
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [trimmedSearch]);

  return (
    <main className="container py-4" style={{ maxWidth: '960px' }}>
      <h1 className="h3 mb-3">All quotes</h1>

      <div className="mb-3" style={{ maxWidth: '360px' }}>
        <label className="form-label" htmlFor="admin-quotes-search">
          Filter by user
        </label>
        <input
          autoFocus
          className="form-control"
          id="admin-quotes-search"
          maxLength={SEARCH_MAX_LENGTH}
          onChange={(event) => handleSearchChange(event.target.value)}
          placeholder="Search by name or email"
          type="search"
          value={search}
        />
      </div>

      {!trimmedSearch && (
        <div className="card">
          <div className="card-body text-center py-5">
            <p className="fw-semibold mb-1">
              Search for a user to view their quotes.
            </p>
            <p className="text-muted mb-0">
              Enter a name or email in the search box above.
            </p>
          </div>
        </div>
      )}

      {trimmedSearch && loading && (
        <p className="text-muted" role="status">
          Loading quotes...
        </p>
      )}

      {trimmedSearch && error && <ErrorAlert error={error} />}

      {trimmedSearch && !loading && !error && quotes.length === 0 && (
        <div className="card">
          <div className="card-body text-center py-5">
            <p className="mb-0">No quotes match “{trimmedSearch}”.</p>
          </div>
        </div>
      )}

      {trimmedSearch && !loading && !error && quotes.length > 0 && (
        <>
          <p className="text-muted small">
            Showing the latest {quotes.length}{' '}
            {quotes.length === 1 ? 'quote' : 'quotes'}, newest first.
          </p>
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <caption className="visually-hidden">
                All users&apos; quotes matching {trimmedSearch}, newest first
              </caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">User</th>
                  <th scope="col">Address</th>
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
                      <td>
                        <div>{quote.owner.fullName}</div>
                        <div className="text-muted small">
                          {quote.owner.email}
                        </div>
                      </td>
                      <td>{quote.address}</td>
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
                          aria-label={`View details for quote by ${quote.owner.fullName} from ${dateText}`}
                          state={{ quote }}
                          to={`/admin/quotes/${quote.id}`}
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
