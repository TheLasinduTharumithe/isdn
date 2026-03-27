// src/types/index.ts

export type Role = "customer" | "rdc" | "logistics" | "ho" | "admin";

/**
 * Firestore timestamp-compatible type
 * kept flexible for app/runtime compatibility
 */
export type FBTimestamp =
    | {
    seconds?: number;
    nanoseconds?: number;
    toDate?: () => Date;
    toMillis?: () => number;
}
    | Date
    | null
    | undefined;

/** Shared payment method type */
export type PayMethod = "CARD" | "CASH" | "BANK_TRANSFER";

/* =========================
   COMMON
========================= */

export interface LatLng {
    lat: number;
    lng: number;
}

export interface BaseDoc {
    id?: string;
    createdAt?: FBTimestamp;
    updatedAt?: FBTimestamp;
}

/**
 * Shared image URL type.
 * Supports avatar64 base64 data URL or normal http(s) URL.
 * Example: data:image/webp;base64,...
 */
export type ImageUrl = string;

/* =========================
   USER
========================= */

export interface UserDoc extends BaseDoc {
    /** uid (same as doc id after read) */
    id?: string;
    name: string;
    email: string;
    role: Role;

    /**
     * Assigned RDC for rdc/logistics users.
     * Usually not needed for customer / ho / admin.
     */
    rdcId?: string;

    /** Optional saved delivery address */
    address?: string;
    location?: LatLng;

    /** Optional avatar/profile image */
    avatarUrl?: ImageUrl;
}

/* =========================
   RDC
========================= */

export interface Rdc extends BaseDoc {
    /** doc id (required once read from Firestore) */
    id: string;

    /** e.g., "West RDC" */
    name: string;

    /** e.g., "Western" */
    province?: string;

    /** optional cluster list */
    districts?: string[];

    location: LatLng;
}

/* =========================
   PRODUCT
========================= */

export interface Product extends BaseDoc {
    /** doc id (required once read from Firestore) */
    id: string;
    name: string;
    sku: string;

    /** packaged foods, beverages, etc. */
    category?: string;

    /** unit price */
    price: number;

    /** current active state */
    active: boolean;

    /** optional stock for UI/local use */
    stock?: number;

    /** avatar64 base64 data URL or normal image URL */
    imageUrl?: ImageUrl;

    description?: string;
}

export interface CreateProductInput {
    name: string;
    sku: string;
    category?: string;
    price: number;
    active?: boolean;
    stock?: number;
    imageUrl?: ImageUrl;
    description?: string;
}

export interface UpdateProductInput {
    name?: string;
    sku?: string;
    category?: string;
    price?: number;
    active?: boolean;
    stock?: number;
    imageUrl?: ImageUrl;
    description?: string;
}

/* =========================
   ORDER
========================= */

export interface OrderItem {
    productId: string;
    name: string;
    unitPrice: number;
    qty: number;

    sku?: string;
    category?: string;
    description?: string;

    /** snapshot image used in order history / invoice */
    imageUrl?: ImageUrl;
}

export type OrderStatus =
    | "PLACED"
    | "APPROVED"
    | "PACKED"
    | "OUT_FOR_DELIVERY"
    | "DELIVERED"
    | "CANCELLED";

export interface Order extends BaseDoc {
    /** doc id */
    id: string;
    customerId: string;
    rdcId: string;

    items: OrderItem[];
    total: number;
    status: OrderStatus;

    /** Estimated delivery date/time (optional) */
    eta?: FBTimestamp;

    /** Optional delivery address/geo for tracking */
    deliveryAddress?: string;
    deliveryLocation?: LatLng;

    /** Optional assigned logistics user */
    logisticsId?: string;

    /** Optional customer display name for admin/search UI */
    customerName?: string;

    /** Optional assigned driver/display name */
    assignedDriverName?: string;
}

/* =========================
   CART (localStorage)
========================= */

export interface CartItem {
    productId: string;
    name: string;
    unitPrice: number;
    qty: number;

    sku?: string;
    category?: string;
    description?: string;

    /** avatar64 base64 data URL or normal image URL */
    imageUrl?: ImageUrl;
}

export interface CartState {
    items: CartItem[];
    updatedAt?: number;
}

/* =========================
   INVENTORY
========================= */

export interface InventoryItem extends BaseDoc {
    /** typically `${rdcId}_${productId}` */
    id: string;
    rdcId: string;
    productId: string;
    qty: number;
}

/* =========================
   DELIVERY
========================= */

export type DeliveryStatus =
    | "PENDING"
    | "ASSIGNED"
    | "OUT_FOR_DELIVERY"
    | "DELIVERED"
    | "FAILED";

export interface Delivery extends BaseDoc {
    /** doc id */
    id: string;
    orderId: string;
    rdcId: string;

    /** Assigned driver/user (optional) */
    driverId?: string;

    status: DeliveryStatus;

    /** Live driver position */
    currentLocation?: LatLng;

    /** Optional route polyline points */
    route?: LatLng[];

    startedAt?: FBTimestamp;
    deliveredAt?: FBTimestamp;
}

/* =========================
   PAYMENT
========================= */

export type PaymentStatus = "PENDING" | "PAID" | "FAILED";

export interface Payment extends BaseDoc {
    /** doc id */
    id: string;
    orderId: string;
    customerId: string;

    amount: number;
    method: PayMethod;
    status: PaymentStatus;

    paidAt?: FBTimestamp;
}