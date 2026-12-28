import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_ORIGIN } from '../utils/apiConfig';
import requests, { type ApiResponse } from './api';
import { getBookingPolicy } from './BookingPolicyServices';
import { contactSubmit } from './ContactServices';
import { getAllGallery } from './GalleryServices';
import { getAllMonthlySpecial } from './HomeServices';
import { subscribeNewsletter, unsubscribeNewsletter } from './NewsletterServices';
import * as products from './ProductRelatedServices';
import { getSeoPage } from './SeoServices';
import { getServicesByName } from './SpaServices';
import * as users from './UserServices';

const spies = () => ({
    get: vi.spyOn(requests, 'get'),
    post: vi.spyOn(requests, 'post'),
    put: vi.spyOn(requests, 'put'),
});
let http: ReturnType<typeof spies>;
const body: ApiResponse = { success: true, data: { id: 1 } };

beforeEach(() => {
    http = spies();
    for (const spy of Object.values(http)) spy.mockResolvedValue(body);
});
afterEach(() => vi.restoreAllMocks());

type Case = [string, () => Promise<unknown>, 'get' | 'post' | 'put', unknown[], string];
const data = { a: 1 };
const calls: Case[] = [
    ['getBookingPolicy', () => getBookingPolicy(), 'get', ['/booking-policies'], 'Failed to fetch booking policy'],
    ['contactSubmit', () => contactSubmit(data), 'post', ['/contact', data], 'Failed to Submit Form'],
    ['getAllGallery', () => getAllGallery(), 'get', ['/gallery'], 'Failed to fetch gallery'],
    ['getAllMonthlySpecial', () => getAllMonthlySpecial(), 'get', ['/monthly-special?page=1&limit=1'], 'Failed to fetch monthly special'],
    ['subscribeNewsletter', () => subscribeNewsletter('a@b.co'), 'post', ['/newsletter/subscribe', { email: 'a@b.co', source: 'footer' }], 'Failed to subscribe to the newsletter'],
    ['unsubscribeNewsletter', () => unsubscribeNewsletter('a@b.co'), 'post', ['/newsletter/unsubscribe', { email: 'a@b.co' }], 'Failed to unsubscribe from the newsletter'],
    ['getSeoPage', () => getSeoPage('a b/c'), 'get', ['/seo/pages/a%20b%2Fc'], 'Failed to fetch SEO page'],
    ['getServicesByName', () => getServicesByName(), 'get', ['/services?page=1&limit=1'], 'Failed to fetch services'],
    ['getAllGiftCard', () => products.getAllGiftCard(2, 9), 'get', ['/giftcards?page=2&limit=9'], 'Failed to fetch gift cards'],
    ['getGiftCardCategories', () => products.getGiftCardCategories(), 'get', ['/giftcards/categories'], 'Failed to fetch gift card categories'],
    ['getGiftCardById', () => products.getGiftCardById('7'), 'get', ['/giftcards/7'], 'Failed to fetch gift card'],
    ['getGiftCardRelatedProducts', () => products.getGiftCardRelatedProducts('7'), 'get', ['/giftcards/7/related'], 'Failed to fetch related gift cards'],
    ['getAllProducts', () => products.getAllProducts(1, 12), 'get', ['/products?page=1&limit=12'], 'Failed to fetch products'],
    ['getProductCategories', () => products.getProductCategories(), 'get', ['/products/categories'], 'Failed to fetch product categories'],
    ['getProductById', () => products.getProductById('7'), 'get', ['/products/7'], 'Failed to fetch product'],
    ['getRelatedProducts', () => products.getRelatedProducts('7'), 'get', ['/products/7/related'], 'Failed to fetch related products'],
    ['getShippingQuote', () => products.getShippingQuote(['1', '2'], 'S'), 'post', ['/shipping/quote', { productIds: ['1', '2'], couponCode: 'S' }], 'Failed to calculate shipping'],
    ['getTaxQuote', () => products.getTaxQuote({ items: [], shippingAddress: { state: 'ON' } } as any), 'post', ['/tax/quote', { items: [], shippingAddress: { state: 'ON' } }], 'Failed to calculate tax'],
    ['applyCoupon', () => products.applyCoupon(data), 'post', ['/coupon/apply', data], 'Failed to apply coupon'],
    ['userLogin', () => users.userLogin(data), 'post', ['/users/login', data], 'Failed to fetch login'],
    ['updateUserAddress', () => users.updateUserAddress('5', data), 'put', ['/users/5/addresses', data], 'Failed to update addresses'],
    ['updateUser', () => users.updateUser('5', data), 'put', ['/users/5', data], 'Failed to update account'],
    ['getUserOrder', () => users.getUserOrder(3, 10), 'get', ['/orders?page=3&limit=10'], 'Failed to fetch orders'],
    ['orderPlaced', () => users.orderPlaced(data), 'post', ['/orders', data], 'Failed to place order'],
    ['forgotPassword', () => users.forgotPassword(data), 'post', ['/users/forgot-password', data], 'Failed to request a password reset'],
    ['resetPassword', () => users.resetPassword('tok', data), 'post', ['/users/reset-password/tok', data], 'Failed to reset password'],
];

describe.each(calls)('%s', (_, call, method, args, fallback) => {
    it('calls the endpoint and returns the response', async () => {
        await expect(call()).resolves.toMatchObject({ success: true });
        expect(http[method]).toHaveBeenCalledExactlyOnceWith(...args);
    });

    it('resolves to an error result instead of throwing', async () => {
        http[method].mockRejectedValue({ response: { status: 422, data: { message: 'Bad input' } } });
        await expect(call()).resolves.toMatchObject({ success: false, status: 422, message: 'Bad input', error: fallback });
    });
});

describe('search terms', () => {
    it('are URL encoded', async () => {
        await getAllMonthlySpecial('May & June');
        await getServicesByName('body treatments?');
        expect(http.get).toHaveBeenNthCalledWith(1, '/monthly-special?page=1&limit=1&search=May%20%26%20June');
        expect(http.get).toHaveBeenNthCalledWith(2, '/services?page=1&limit=1&search=body%20treatments%3F');
    });
});

describe('catalogue query', () => {
    it.each([
        ['menu_order', 'recommended'], ['popularity', 'popular'], ['date', 'latest'],
        ['price', 'price_low_high'], ['price-desc', 'price_high_low'], ['custom sort', 'custom%20sort'],
    ])('maps sort %s to %s', async (sorting, expected) => {
        await products.getAllProducts(1, 12, sorting, 'cat&1');
        expect(http.get).toHaveBeenCalledWith(`/products?page=1&limit=12&sort=${expected}&category=cat%261`);
    });
});

describe('image URLs', () => {
    const file = `${API_ORIGIN}/uploads/products/a.jpg`;

    it('resolves product image lists and single items', async () => {
        http.get.mockResolvedValue({ success: true, data: [{ productImages: ['a.jpg', 'https://x.test/b.jpg'] }, {}, null] });
        await expect(products.getAllProducts(1, 1)).resolves.toEqual({
            success: true, data: [{ productImages: [file, 'https://x.test/b.jpg'] }, { productImages: [] }, null],
        });
        http.get.mockResolvedValue({ success: true, data: { productImages: ['a.jpg'] } });
        await expect(products.getProductById('1')).resolves.toMatchObject({ data: { productImages: [file] } });
    });

    it.each([
        ['gallery', () => getAllGallery(), 'url', 'gallery'],
        ['monthly special', () => getAllMonthlySpecial(), 'image', 'products'], // no folder passed by HomeServices
        ['spa services', () => getServicesByName(), 'serviceImage', 'services'],
    ])('resolves %s images', async (_, call, field, folder) => {
        http.get.mockResolvedValue({ success: true, data: [{ [field]: 'a.jpg', keep: 1 }] });
        await expect(call()).resolves.toEqual({ success: true, data: [{ [field]: `${API_ORIGIN}/uploads/${folder}/a.jpg`, keep: 1 }] });
    });

    it.each([
        ['gallery', () => getAllGallery()],
        ['monthly special', () => getAllMonthlySpecial()],
        ['spa services', () => getServicesByName()],
        ['products', () => products.getAllProducts(1, 1)],
    ])('passes an unsuccessful %s response through untouched', async (_, call) => {
        const response = { success: false, message: 'no', data: [{ url: 'a.jpg' }] };
        http.get.mockResolvedValue(response);
        await expect(call()).resolves.toBe(response);
    });

    it.each([() => getAllGallery(), () => getAllMonthlySpecial(), () => getServicesByName()])('passes non-list data through', async (call) => {
        const response = { success: true, data: null };
        http.get.mockResolvedValue(response);
        await expect(call()).resolves.toBe(response);
    });
});
