"use client";

import { useState, useEffect, useCallback } from "react";
import {
  readContract,
  callContract,
  getPublicKey,
  toScValString,
  toScValI128,
  toScValAddress,
  toScValU64,
} from "@/lib/utils";

// ─── Types (mirrored from Soroban contract) ───────────────────────────────
export interface Provider {
  active: boolean;
  name: string;
  specialty: string;
}

export interface Patient {
  active: boolean;
  name: string;
}

export interface Insurer {
  active: boolean;
  name: string;
}

export interface Claim {
  id: number;
  patient: string;
  provider: string;
  amount: number;
  description: string;
  status: number; // 0=Pending 1=Approved 2=Rejected 3=Settled
}

export const CLAIM_STATUS = ["Pending", "Approved", "Rejected", "Settled"];

// ─── Wallet Hook ──────────────────────────────────────────────────────────
export function useWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setIsConnecting(true);
    setError(null);
    try {
      const { connectWallet } = await import("@/lib/utils");
      const addr = await connectWallet();
      if (addr) {
        setAddress(addr);
      } else {
        setError("Please install Freighter wallet");
      }
    } catch (e) {
      setError("Failed to connect wallet");
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setAddress(null);
  }, []);

  useEffect(() => {
    getPublicKey().then((addr) => {
      if (addr) setAddress(addr);
    });
  }, []);

  return { address, isConnecting, error, connect, disconnect };
}

// ─── Registration Hooks ───────────────────────────────────────────────────
export async function registerPatient(patient: string, name: string) {
  return callContract("register_patient", [toScValAddress(patient), toScValString(name)], patient);
}

export async function registerProvider(provider: string, name: string, specialty: string) {
  return callContract(
    "register_provider",
    [toScValAddress(provider), toScValString(name), toScValString(specialty)],
    provider
  );
}

export async function registerInsurer(admin: string, insurer: string, name: string) {
  return callContract(
    "register_insurer",
    [toScValAddress(insurer), toScValString(name)],
    admin
  );
}

// ─── Claim Hooks ──────────────────────────────────────────────────────────
export async function submitClaim(
  patient: string,
  provider: string,
  amount: number,
  description: string
) {
  return callContract(
    "submit_claim",
    [
      toScValAddress(patient),
      toScValAddress(provider),
      toScValI128(amount),
      toScValString(description),
    ],
    provider
  );
}

export async function approveClaim(insurer: string, claimId: number) {
  return callContract("approve_claim", [toScValAddress(insurer), toScValU64(claimId)], insurer);
}

export async function rejectClaim(insurer: string, claimId: number) {
  return callContract("reject_claim", [toScValAddress(insurer), toScValU64(claimId)], insurer);
}

export async function settleClaim(insurer: string, claimId: number, token: string) {
  return callContract(
    "settle_claim",
    [toScValAddress(insurer), toScValU64(claimId), toScValAddress(token)],
    insurer
  );
}

// ─── Query Hooks ──────────────────────────────────────────────────────────
export async function getProvider(addr: string): Promise<Provider> {
  return readContract("get_provider", [toScValAddress(addr)]);
}

export async function getPatient(addr: string): Promise<Patient> {
  return readContract("get_patient", [toScValAddress(addr)]);
}

export async function getInsurer(addr: string): Promise<Insurer> {
  return readContract("get_insurer", [toScValAddress(addr)]);
}

export async function getClaim(id: number): Promise<Claim> {
  return readContract("get_claim", [toScValU64(id)]);
}

export async function getClaimCounter(): Promise<number> {
  return readContract("get_claim_counter", []);
}

export async function getAllProviders(): Promise<string[]> {
  return readContract("get_all_providers", []);
}

export async function getAllPatients(): Promise<string[]> {
  return readContract("get_all_patients", []);
}

export async function getAllInsurers(): Promise<string[]> {
  return readContract("get_all_insurers", []);
}

// ─── User Role Hook ───────────────────────────────────────────────────────
export type UserRole = "patient" | "provider" | "insurer" | "admin" | "unknown";

export async function getUserRole(address: string): Promise<UserRole> {
  try {
    await getInsurer(address);
    return "insurer";
  } catch {}
  try {
    await getProvider(address);
    return "provider";
  } catch {}
  try {
    await getPatient(address);
    return "patient";
  } catch {}
  return "unknown";
}

export function useUserRole(address: string | null) {
  const [role, setRole] = useState<UserRole>("unknown");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!address) {
      setRole("unknown");
      return;
    }
    setLoading(true);
    getUserRole(address)
      .then(setRole)
      .catch(() => setRole("unknown"))
      .finally(() => setLoading(false));
  }, [address]);

  return { role, loading };
}

// ─── Claim List Hook ──────────────────────────────────────────────────────
export function useClaims() {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchClaims = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const counter = await getClaimCounter();
      const results: Claim[] = [];
      for (let i = 1; i <= counter; i++) {
        try {
          const claim = await getClaim(i);
          results.push(claim);
        } catch {
          // claim might not exist if deleted
        }
      }
      setClaims(results);
    } catch (e) {
      setError("Failed to fetch claims");
    } finally {
      setLoading(false);
    }
  }, []);

  return { claims, loading, error, fetchClaims };
}
