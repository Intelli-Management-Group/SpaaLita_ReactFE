import { describe, expect, it } from 'vitest';
import { sortProducts, type SortOption } from './sortProducts';

const list = [
    { id: 2, price: '30', productId: 1 },
    { id: 3, price: 4, productId: undefined },
    { id: '1', price: '200', productId: 9 },
];
const ids = (sort: SortOption) => sortProducts(list, sort).map(p => Number(p.id));

describe('sortProducts', () => {
    it.each<[SortOption, number[]]>([
        ['price', [3, 2, 1]], ['price-desc', [1, 2, 3]], ['popularity', [1, 2, 3]],
        ['date', [3, 2, 1]], ['menu_order', [1, 2, 3]],
    ])('sorts by %s', (sort, expected) => {
        expect(ids(sort)).toEqual(expected);
    });

    it('falls back to menu order for unknown options', () => {
        expect(ids('other' as SortOption)).toEqual([1, 2, 3]);
    });

    it('does not mutate the input', () => {
        const before = [...list];
        sortProducts(list, 'price');
        expect(list).toEqual(before);
    });
});
