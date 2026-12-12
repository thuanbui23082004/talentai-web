import { ApiError } from '@/lib/api/errors';
import type { CurrentSubscription, SubscriptionOrderState } from './types';

export const PAYMENT_POLL_INTERVAL = 3000;
export const PAYMENT_MAX_CHECKS = 30;
export const ACTIVATION_MAX_CHECKS = 10;
export const paymentHistoryStates: Record<SubscriptionOrderState, string> = { CREATED: 'Đã tạo', PENDING: 'Chờ thanh toán', PAID: 'Đã thanh toán', FAILED: 'Thất bại', CANCELLED: 'Đã hủy', EXPIRED: 'Hết hạn', REFUNDED: 'Đã hoàn tiền' };
export const paymentProviderLabels: Record<string, string> = { VNPAY: 'VNPay', VIETQR: 'VietQR', BANK: 'Chuyển khoản', BANK_QR: 'VietQR', MOMO: 'MoMo', ZALOPAY: 'ZaloPay', PAYOS: 'PayOS' };
export const isPendingPayment = (state?: SubscriptionOrderState) => state === 'CREATED' || state === 'PENDING';
export function isVietQrPayment(provider?: string | null) {
    return Boolean(provider && ['VIETQR', 'BANK', 'BANK_QR', 'CASSO', 'PAYOS'].includes(provider.toUpperCase()));
}
export function shouldDisplayInlineQr(payment: { paymentProvider?: string | null; paymentUrl?: string | null; qrCodeUrl?: string | null }) {
    const qr = safeQrImage(payment.qrCodeUrl);
    if (!qr) return false;
    return isVietQrPayment(payment.paymentProvider) || payment.paymentUrl === payment.qrCodeUrl;
}
export type VnpayReturnQuery = { rawQuery: string; txnRef: string; secureHash: string };
const VNPAY_PARAM_KEY = /^vnp_[A-Za-z0-9_]+$/;
export function extractVnpayReturnQuery(search: string): VnpayReturnQuery | undefined {
    const raw = search.startsWith('?') ? search.slice(1) : search;
    if (!raw) return undefined;
    const segments: string[] = [];
    const seen = new Set<string>();
    let txnRef = '';
    let secureHash = '';
    for (const part of raw.split('&')) {
        if (!part) continue;
        const eq = part.indexOf('=');
        const rawKey = eq >= 0 ? part.slice(0, eq) : part;
        const rawValue = eq >= 0 ? part.slice(eq + 1) : '';
        let key: string;
        let value: string;
        try {
            key = decodeURIComponent(rawKey);
            value = decodeURIComponent(rawValue.replace(/\+/g, ' '));
        } catch {
            continue;
        }
        if (!VNPAY_PARAM_KEY.test(key) || seen.has(key)) continue;
        seen.add(key);
        segments.push(part);
        if (key === 'vnp_TxnRef') txnRef = value.trim();
        if (key === 'vnp_SecureHash') secureHash = value.trim();
    }
    if (!txnRef || !secureHash) return undefined;
    return { rawQuery: segments.join('&'), txnRef, secureHash };
}
export const isActivePlan = (subscription: CurrentSubscription | undefined, code?: string) => Boolean(code && subscription?.status === 'ACTIVE' && subscription.plan?.code === code);

export const paymentStateMessages = {
    CREATED: { title: 'Đang xử lý thanh toán', description: 'Đơn hàng đã được tạo. Bạn có thể tiếp tục thanh toán và chờ xác nhận.' },
    PENDING: { title: 'Đang xử lý thanh toán', description: 'Hệ thống đang chờ xác nhận giao dịch. Gói chỉ được kích hoạt sau khi thanh toán thành công.' },
    PAID: { title: 'Thanh toán thành công', description: 'Giao dịch đã được xác nhận. Thông tin gói đang được đồng bộ.' },
    FAILED: { title: 'Thanh toán thất bại', description: 'Giao dịch chưa thành công. Vui lòng kiểm tra với ngân hàng hoặc ví trước khi tạo lần mua mới.' },
    CANCELLED: { title: 'Thanh toán đã hủy', description: 'Đơn hàng đã được hủy. Bạn có thể quay lại bảng giá để chọn gói khi cần.' },
    EXPIRED: { title: 'Đơn thanh toán đã hết hạn', description: 'Đơn hàng không còn hiệu lực. Hãy kiểm tra với ngân hàng hoặc ví nếu bạn đã chuyển tiền.' },
    REFUNDED: { title: 'Giao dịch đã hoàn tiền', description: 'Payment Service đã ghi nhận hoàn tiền cho giao dịch này.' },
} satisfies Record<SubscriptionOrderState, { title: string; description: string }>;

export function paymentErrorMessage(error: unknown) {
    if (error instanceof ApiError) {
        if (error.code === 'PAYMENT_GATEWAY_ERROR') return 'Không tạo được đơn thanh toán với phương thức này. Bạn có thể chọn phương thức khác hoặc thử lại.';
        if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để kiểm tra giao dịch.';
        if (error.status === 403) return 'Bạn không có quyền thực hiện thao tác này. Hãy kiểm tra tài khoản hoặc tải lại trang.';
        if (error.status === 404) return 'Không tìm thấy đơn hàng của tài khoản này. Vui lòng kiểm tra lại đường dẫn.';
        if (error.status === 400 || error.status === 409) return 'Gói hoặc trạng thái đơn đã thay đổi. Vui lòng kiểm tra lại giao dịch trước khi mua tiếp.';
    }
    return 'Chưa thể xác nhận giao dịch. Vui lòng thử lại hoặc kiểm tra đơn trong Lịch sử thanh toán.';
}

export function isRejectedCheckout(error: unknown) {
    return error instanceof ApiError && ([400, 422].includes(error.status) || error.code === 'PAYMENT_GATEWAY_ERROR');
}

export function safePaymentUrl(value: string | null | undefined, origin: string) {
    if (!value) return undefined;
    try {
        const url = new URL(value);
        if (url.username || url.password) return undefined;
        return url.protocol === 'https:' || url.protocol === 'http:' && url.origin === origin ? url.href : undefined;
    } catch { return undefined; }
}

export function safeQrImage(value: string | null | undefined) {
    if (!value) return undefined;
    if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
    try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined; }
    catch { return undefined; }
}
