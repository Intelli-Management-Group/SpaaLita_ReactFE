import type { FC } from 'react';
import type { TaxQuote } from '../../Services/ProductRelatedServices';

/** Tax lines of the checkout totals, GST/HST and PST/QST apart (hidden when nothing is taxed) */
const TaxRow: FC<{
    quote: TaxQuote | null;
    error: string | null;
    onRetry: () => void;
}> = ({ quote, error, onRetry }) => {
    if (quote) {
        return (
            <>
                {quote.taxes.map(tax => (
                    <tr className="tax-total" key={tax.name}>
                        <th scope="row">{`${tax.name} (${tax.rate}%)`}</th>
                        <td data-title={tax.name}>${tax.amount.toFixed(2)}</td>
                    </tr>
                ))}
            </>
        );
    }

    return (
        <tr className="tax-total">
            <th scope="row">Tax</th>
            <td data-title="Tax">
                {error ? (
                    <>
                        <span role="alert">{error}</span>{' '}
                        <button type="button" onClick={onRetry}>Try again</button>
                    </>
                ) : 'Calculating…'}
            </td>
        </tr>
    );
};

export default TaxRow;
