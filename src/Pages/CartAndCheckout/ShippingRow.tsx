import type { FC } from 'react';
import type { ShippingQuote } from '../../Services/ProductRelatedServices';

/** "Shipping" line of the cart and checkout totals (hidden when nothing is shipped) */
const ShippingRow: FC<{
    quote: ShippingQuote | null;
    error: string | null;
    onRetry: () => void;
}> = ({ quote, error, onRetry }) => {
    if (quote && quote.shippingAmount <= 0) return null;

    return (
        <tr className="cart-shipping">
            <th scope="row">Shipping</th>
            <td data-title="Shipping">
                {quote ? (
                    quote.amountDue > 0 ? `$${quote.amountDue.toFixed(2)}` : 'Free'
                ) : error ? (
                    <>
                        <span role="alert">{error}</span>{' '}
                        <button type="button" onClick={onRetry}>Try again</button>
                    </>
                ) : 'Calculating…'}
            </td>
        </tr>
    );
};

export default ShippingRow;
