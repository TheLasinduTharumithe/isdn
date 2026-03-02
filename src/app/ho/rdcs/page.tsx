// src/app/ho/rdcs/page.tsx
"use client";

import * as React from "react";
import { collection, addDoc, getDocs, serverTimestamp } from "firebase/firestore";

import Navbar from "@/components/Navbar";
import ProtectedRoute from "@/components/ProtectedRoute";
import MapView, { type MapMarker } from "@/components/MapView";

import { db } from "@/lib/firebase";
import type { Rdc } from "@/types";

type RdcDoc = Rdc & { id: string };

function toErrorMessage(e: unknown) {
    return e instanceof Error ? e.message : "Something went wrong.";
}

// ✅ Fix duplicate `id` everywhere
function withDocId<T extends { id: string }>(docSnap: any): T {
    // docSnap is QueryDocumentSnapshot, typed as any to avoid importing Firestore types here
    const data = docSnap.data() as Omit<T, "id"> & { id?: string };
    const { id: _ignore, ...rest } = data; // remove any `id` that exists inside Firestore doc
    return { ...(rest as any), id: docSnap.id } as T;
}

export default function HoRdcsPage() {
    const [loading, setLoading] = React.useState(true);
    const [submitting, setSubmitting] = React.useState(false);
    const [refreshing, setRefreshing] = React.useState(false);

    const [error, setError] = React.useState<string | null>(null);
    const [success, setSuccess] = React.useState<string | null>(null);

    const [rdcs, setRdcs] = React.useState<RdcDoc[]>([]);

    const [name, setName] = React.useState("");
    const [province, setProvince] = React.useState("");
    const [lat, setLat] = React.useState<string>("");
    const [lng, setLng] = React.useState<string>("");

    const load = React.useCallback(async () => {
        setError(null);

        try {
            const snaps = await getDocs(collection(db, "rdcs"));
            const list: RdcDoc[] = snaps.docs.map((d) => withDocId<RdcDoc>(d));
            setRdcs(list);
        } catch (e: unknown) {
            setError(toErrorMessage(e) || "Failed to load RDCs.");
        }
    }, []);

    React.useEffect(() => {
        let mounted = true;

        (async () => {
            setLoading(true);
            setError(null);
            try {
                const snaps = await getDocs(collection(db, "rdcs"));
                const list: RdcDoc[] = snaps.docs.map((d) => withDocId<RdcDoc>(d));
                if (!mounted) return;
                setRdcs(list);
            } catch (e: unknown) {
                if (mounted) setError(toErrorMessage(e) || "Failed to load RDCs.");
            } finally {
                if (mounted) setLoading(false);
            }
        })();

        return () => {
            mounted = false;
        };
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        setSuccess(null);
        setError(null);
        try {
            await load();
        } catch (e: unknown) {
            setError(toErrorMessage(e) || "Failed to refresh RDCs.");
        } finally {
            setRefreshing(false);
        }
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);

        const nameTrim = name.trim();
        const provTrim = province.trim();

        if (!nameTrim || !provTrim) {
            setError("Please fill name and province.");
            return;
        }

        const latNum = Number(lat);
        const lngNum = Number(lng);

        if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
            setError("Latitude and Longitude must be valid numbers.");
            return;
        }

        // Optional: basic range check (good practice)
        if (latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
            setError("Latitude must be -90..90 and Longitude must be -180..180.");
            return;
        }

        setSubmitting(true);
        try {
            await addDoc(collection(db, "rdcs"), {
                name: nameTrim,
                province: provTrim,
                location: { lat: latNum, lng: lngNum },
                createdAt: serverTimestamp(),
            });

            setSuccess("RDC created successfully.");
            setName("");
            setProvince("");
            setLat("");
            setLng("");

            await load();
        } catch (e: unknown) {
            setError(toErrorMessage(e) || "Failed to create RDC.");
        } finally {
            setSubmitting(false);
        }
    };

    // ✅ Fix: allow 0 values too (previous filter removed 0 because 0 is falsy)
    const markers: MapMarker[] = React.useMemo(() => {
        return rdcs
            .filter((r) => Number.isFinite(r.location?.lat) && Number.isFinite(r.location?.lng))
            .map((r) => ({
                id: r.id,
                position: { lat: r.location!.lat, lng: r.location!.lng },
                title: r.name,
                description: r.province,
            }));
    }, [rdcs]);

    const defaultCenter =
        markers.length > 0 ? markers[0].position : { lat: 7.8731, lng: 80.7718 }; // Sri Lanka center fallback

    return (
        <ProtectedRoute allowRoles={["ho"]}>
            <Navbar />

            <div>
                <h1 className="text-2xl font-semibold">RDC Management</h1>
                <p className="mt-1 text-sm text-gray-600">
                    Create and view Regional Distribution Centres.
                </p>
            </div>

            {error && (
                <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {success && (
                <div className="mt-6 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                    {success}
                </div>
            )}

            <div className="mt-6 grid gap-6 lg:grid-cols-3">
                {/* Form */}
                <div className="card p-5 lg:col-span-1">
                    <h2 className="text-lg font-semibold">Create RDC</h2>

                    <form onSubmit={submit} className="mt-4 space-y-4">
                        <div>
                            <label className="text-sm font-medium text-gray-700">Name</label>
                            <input
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g., Western RDC"
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700">Province</label>
                            <input
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                value={province}
                                onChange={(e) => setProvince(e.target.value)}
                                placeholder="e.g., Western"
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700">Latitude</label>
                            <input
                                type="number"
                                step="any"
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                value={lat}
                                onChange={(e) => setLat(e.target.value)}
                                placeholder="6.9271"
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700">Longitude</label>
                            <input
                                type="number"
                                step="any"
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                value={lng}
                                onChange={(e) => setLng(e.target.value)}
                                placeholder="79.8612"
                            />
                        </div>

                        <button type="submit" className="btn-primary w-full" disabled={submitting}>
                            {submitting ? "Saving..." : "Create RDC"}
                        </button>
                    </form>
                </div>

                {/* RDC List + Map */}
                <div className="card lg:col-span-2 p-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold">RDC List</h2>
                        <button className="btn-outline" onClick={onRefresh} type="button" disabled={refreshing}>
                            {refreshing ? "Refreshing..." : "Refresh"}
                        </button>
                    </div>

                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-left text-gray-600">
                            <tr>
                                <th className="px-4 py-2 font-medium">Name</th>
                                <th className="px-4 py-2 font-medium">Province</th>
                                <th className="px-4 py-2 font-medium">Latitude</th>
                                <th className="px-4 py-2 font-medium">Longitude</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y">
                            {loading ? (
                                <tr>
                                    <td colSpan={4} className="px-4 py-4 text-center text-gray-600">
                                        Loading...
                                    </td>
                                </tr>
                            ) : rdcs.length > 0 ? (
                                rdcs.map((r) => (
                                    <tr key={r.id}>
                                        <td className="px-4 py-2 font-medium text-gray-900">{r.name}</td>
                                        <td className="px-4 py-2 text-gray-700">{r.province}</td>
                                        <td className="px-4 py-2 text-gray-700">{r.location?.lat ?? "-"}</td>
                                        <td className="px-4 py-2 text-gray-700">{r.location?.lng ?? "-"}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={4} className="px-4 py-4 text-center text-gray-600">
                                        No RDCs found.
                                    </td>
                                </tr>
                            )}
                            </tbody>
                        </table>
                    </div>

                    <div className="mt-6">
                        <h3 className="mb-2 text-sm font-medium text-gray-700">RDC Locations Map</h3>
                        <MapView center={defaultCenter} markers={markers} />
                    </div>
                </div>
            </div>
        </ProtectedRoute>
    );
}