// src/types/index.ts

export type Role = "customer" | "rdc" | "logistics" | "ho";

/** Firestore Timestamp (kept as any for assignment simplicity) */
export type FBTimestamp = any;

/** Shared payment method type */
export type PayMethod = "CARD" | "CASH" | "BANK_TRANSFER";

/* =========================
   USER
========================= */

export interface UserDoc {
    id?: string; // uid (same as doc id)
    name: string;
    email: string;
    role: Role;

    /** Assigned RDC for rdc/logistics users (optional for customer/ho) */
    rdcId?: string;

    /** Optional saved delivery address */
    address?: string;
    location?: {
        lat: number;
        lng: number;
    };

    createdAt?: FBTimestamp;
    updatedAt?: FBTimestamp;
}

/* =========================
   RDC
========================= */

export interface Rdc {
    id: string; // doc id (required once read from Firestore)
    name: string; // e.g., "West RDC"
    province?: string; // e.g., "Western"
    districts?: string[]; // optional cluster list

    location: {
        lat: number;
        lng: number;
    };

    createdAt?: FBTimestamp;
    updatedAt?: FBTimestamp;
}

/* =========================
   PRODUCT
========================= */

export interface Product {
    id: string; // doc id
    name: string;
    sku: string;
    category?: string; // packaged foods, beverages, etc.
    price: number; // unit price
    active: boolean;

    imageUrl?: string;
    description?: string;

    createdAt?: FBTimestamp;
    updatedAt?: FBTimestamp;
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
}

export type OrderStatus =
    | "PLACED"
    | "APPROVED"
    | "PACKED"
    | "OUT_FOR_DELIVERY"
    | "DELIVERED"
    | "CANCELLED";

export interface Order {
    id: string; // doc id
    customerId: string;
    rdcId: string;

    items: OrderItem[];
    total: number;

    status: OrderStatus;

    /** Estimated delivery date/time (optional) */
    eta?: FBTimestamp;

    /** Optional delivery address/geo for tracking */
    deliveryAddress?: string;
    deliveryLocation?: {
        lat: number;
        lng: number;
    };

    createdAt?: FBTimestamp;
    updatedAt?: FBTimestamp;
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
    imageUrl?: string;
    category?: string;
}

/* =========================
   INVENTORY
========================= */

export interface InventoryItem {
    id: string; // typically `${rdcId}_${productId}`
    rdcId: string;
    productId: string;
    qty: number;

    updatedAt?: FBTimestamp;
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

export interface Delivery {
    id: string; // doc id
    orderId: string;
    rdcId: string;

    /** Assigned driver/user (optional) */
    driverId?: string;

    status: DeliveryStatus;

    /** Live driver position */
    currentLocation?: {
        lat: number;
        lng: number;
    };

    /** Optional route polyline points */
    route?: Array<{ lat: number; lng: number }>;

    startedAt?: FBTimestamp;
    deliveredAt?: FBTimestamp;

    createdAt?: FBTimestamp;
    updatedAt?: FBTimestamp;
}

/* =========================
   PAYMENT
========================= */

export type PaymentStatus = "PENDING" | "PAID" | "FAILED";

export interface Payment {
    id: string; // doc id
    orderId: string;
    customerId: string;

    amount: number;
    method: PayMethod;

    status: PaymentStatus;

    createdAt?: FBTimestamp;
    paidAt?: FBTimestamp;
    updatedAt?: FBTimestamp;
}