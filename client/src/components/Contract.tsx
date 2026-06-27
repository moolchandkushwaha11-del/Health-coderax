"use client";

import { useState, useEffect, useCallback } from "react";
import { useWallet, useUserRole, useClaims, CLAIM_STATUS } from "@/hooks/contract";
import {
  registerPatient,
  registerProvider,
  registerInsurer,
  submitClaim,
  approveClaim,
  rejectClaim,
  settleClaim,
  getAllProviders,
  getAllPatients,
  getAllInsurers,
} from "@/hooks/contract";
import type { Claim } from "@/hooks/contract";

// ─── Tabs ─────────────────────────────────────────────────────────────────
type Tab = "dashboard" | "register" | "claims" | "settlements";

// ─── Main Dashboard ───────────────────────────────────────────────────────
export default function ContractDashboard() {
  const { address, connect } = useWallet();
  const { role, loading: roleLoading } = useUserRole(address);
  const { claims, loading: claimsLoading, fetchClaims } = useClaims();
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [txStatus, setTxStatus] = useState<string | null>(null);

  useEffect(() => {
    if (address) fetchClaims();
  }, [address, fetchClaims]);

  if (!address) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-900/30">
            <svg className="h-8 w-8 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Welcome to HealthPay</h2>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">
            Decentralized healthcare payment settlement on Stellar. Connect your Freighter wallet to get started.
          </p>
          <div className="mt-6 flex flex-col gap-3 text-left text-sm text-zinc-500 dark:text-zinc-400">
            <div className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
              <span className="text-lg">🏥</span>
              <span>Providers submit claims for treatments</span>
            </div>
            <div className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
              <span className="text-lg">🏛️</span>
              <span>Insurers approve and settle payments</span>
            </div>
            <div className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
              <span className="text-lg">🩺</span>
              <span>Patients track their claim status</span>
            </div>
          </div>
          <button
            onClick={connect}
            className="mt-8 rounded-xl bg-emerald-600 px-8 py-3 text-base font-semibold text-white shadow-lg transition-all hover:bg-emerald-700 hover:shadow-xl"
          >
            Connect Freighter Wallet
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 sm:px-6 lg:px-8">
      {/* User Badge */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            Healthcare Dashboard
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {address.slice(0, 8)}...{address.slice(-6)}
            {role !== "unknown" && (
              <span className="ml-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize"
                style={{
                  backgroundColor: role === "insurer" ? "#dbeafe" : role === "provider" ? "#dcfce7" : "#fef3c7",
                  color: role === "insurer" ? "#1d4ed8" : role === "provider" ? "#15803d" : "#b45309",
                }}
              >
                {role}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-700 dark:bg-zinc-900">
        {([
          ["dashboard", "Dashboard"],
          ["register", "Register"],
          ["claims", "Claims"],
          ["settlements", "Settle"],
        ] as [Tab, string][]).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
              activeTab === id
                ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "dashboard" && (
        <DashboardTab address={address} role={role} claims={claims} />
      )}
      {activeTab === "register" && (
        <RegisterTab address={address} role={role} onTxComplete={() => {}} />
      )}
      {activeTab === "claims" && (
        <ClaimsTab address={address} role={role} claims={claims} onRefresh={fetchClaims} />
      )}
      {activeTab === "settlements" && (
        <SettleTab address={address} role={role} claims={claims} onRefresh={fetchClaims} />
      )}
    </div>
  );
}

// ─── Dashboard Tab ────────────────────────────────────────────────────────
function DashboardTab({ address, role, claims }: { address: string; role: string; claims: Claim[] }) {
  const totalClaimValue = claims.reduce((sum, c) => sum + Number(c.amount || 0), 0);
  const pendingClaims = claims.filter((c) => c.status === 0).length;
  const approvedClaims = claims.filter((c) => c.status === 1).length;
  const settledClaims = claims.filter((c) => c.status === 3).length;

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Claims", value: claims.length, color: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
          { label: "Pending", value: pendingClaims, color: "bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300" },
          { label: "Approved", value: approvedClaims, color: "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
          { label: "Settled", value: settledClaims, color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{stat.label}</p>
            <p className={`mt-1 text-2xl font-bold ${stat.color.split(" ")[1]}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Total Value */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Total Claim Value</p>
        <p className="mt-1 text-3xl font-bold text-zinc-900 dark:text-zinc-50">
          {totalClaimValue.toLocaleString()} <span className="text-base font-normal text-zinc-400">tokens</span>
        </p>
      </div>

      {/* Quick Actions */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h3 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-50">Quick Actions</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {role === "unknown" && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Register as a patient, provider, or insurer to get started.
            </p>
          )}
          {role === "provider" && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Go to the Claims tab to submit new claims for your patients.
            </p>
          )}
          {role === "insurer" && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Review pending claims and approve or reject them. Use the Settle tab to process payments.
            </p>
          )}
          {role === "patient" && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Your claims are tracked on-chain. Check the Claims tab for status updates.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Register Tab ─────────────────────────────────────────────────────────
function RegisterTab({ address, role, onTxComplete }: { address: string; role: string; onTxComplete: () => void }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [insurerName, setInsurerName] = useState("");

  const handleRegisterPatient = async () => {
    if (!name) return;
    setLoading(true);
    setMessage(null);
    try {
      await registerPatient(address, name);
      setMessage(`Registered as patient: ${name}`);
    } catch (e: any) {
      setMessage(`Error: ${e.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterProvider = async () => {
    if (!name || !specialty) return;
    setLoading(true);
    setMessage(null);
    try {
      await registerProvider(address, name, specialty);
      setMessage(`Registered as provider: ${name} (${specialty})`);
    } catch (e: any) {
      setMessage(`Error: ${e.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterInsurer = async () => {
    if (!insurerName) return;
    setLoading(true);
    setMessage(null);
    try {
      // For now, we use the same address as admin and insurer
      // In production, admin would be a separate address
      await registerInsurer(address, address, insurerName);
      setMessage(`Registered as insurer: ${insurerName}`);
    } catch (e: any) {
      setMessage(`Error: ${e.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-3">
      {/* Patient */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex items-center gap-3">
          <span className="text-2xl">🩺</span>
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Register as Patient</h3>
        </div>
        <input
          type="text"
          placeholder="Your full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mb-3 w-full rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
        />
        <button
          onClick={handleRegisterPatient}
          disabled={loading || !name}
          className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "Processing..." : "Register"}
        </button>
      </div>

      {/* Provider */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex items-center gap-3">
          <span className="text-2xl">🏥</span>
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Register as Provider</h3>
        </div>
        <input
          type="text"
          placeholder="Hospital / Clinic name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mb-3 w-full rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
        />
        <input
          type="text"
          placeholder="Specialty (e.g. Cardiology)"
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          className="mb-3 w-full rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
        />
        <button
          onClick={handleRegisterProvider}
          disabled={loading || !name || !specialty}
          className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "Processing..." : "Register"}
        </button>
      </div>

      {/* Insurer */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex items-center gap-3">
          <span className="text-2xl">🏛️</span>
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Register as Insurer</h3>
        </div>
        <input
          type="text"
          placeholder="Insurance company name"
          value={insurerName}
          onChange={(e) => setInsurerName(e.target.value)}
          className="mb-3 w-full rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
        />
        <p className="mb-3 text-xs text-zinc-400 dark:text-zinc-500">
          Uses your connected wallet address as the insurer ID.
        </p>
        <button
          onClick={handleRegisterInsurer}
          disabled={loading || !insurerName}
          className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "Processing..." : "Register"}
        </button>
      </div>

      {message && (
        <div className="md:col-span-3 rounded-lg bg-zinc-50 p-4 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          {message}
        </div>
      )}
    </div>
  );
}

// ─── Claims Tab ───────────────────────────────────────────────────────────
function ClaimsTab({
  address,
  role,
  claims,
  onRefresh,
}: {
  address: string;
  role: string;
  claims: Claim[];
  onRefresh: () => void;
}) {
  const [patientAddr, setPatientAddr] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmitClaim = async () => {
    if (!patientAddr || !amount || !description) return;
    setLoading(true);
    setMessage(null);
    try {
      await submitClaim(patientAddr, address, Number(amount), description);
      setMessage(`Claim submitted for ${amount} tokens`);
      setPatientAddr("");
      setAmount("");
      setDescription("");
      onRefresh();
    } catch (e: any) {
      setMessage(`Error: ${e.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Submit Claim (only for providers) */}
      {role === "provider" && (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-50">Submit New Claim</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Patient address"
              value={patientAddr}
              onChange={(e) => setPatientAddr(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
            />
            <input
              type="number"
              placeholder="Amount (tokens)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
            />
            <input
              type="text"
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
            />
          </div>
          <button
            onClick={handleSubmitClaim}
            disabled={loading || !patientAddr || !amount || !description}
            className="mt-4 rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? "Submitting..." : "Submit Claim"}
          </button>
          {message && <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{message}</p>}
        </div>
      )}

      {/* Claim List */}
      <div className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            All Claims ({claims.length})
          </h3>
          <button
            onClick={onRefresh}
            className="text-sm text-emerald-600 hover:text-emerald-700"
          >
            Refresh
          </button>
        </div>

        {claims.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-zinc-400">
            No claims yet. Submit your first claim to get started.
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {claims.map((claim) => {
              const statusLabel = CLAIM_STATUS[claim.status] || "Unknown";
              const isPending = claim.status === 0;
              return (
                <div key={claim.id} className="flex items-center justify-between px-6 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                        Claim #{claim.id}
                      </span>
                      <StatusBadge status={claim.status} />
                    </div>
                    <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400 truncate">
                      {claim.description} &mdash; {claim.amount.toString()} tokens
                    </p>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500">
                      Patient: {claim.patient.slice(0, 6)}...{claim.patient.slice(-4)} &middot;
                      Provider: {claim.provider.slice(0, 6)}...{claim.provider.slice(-4)}
                    </p>
                  </div>
                  {role === "insurer" && isPending && (
                    <div className="ml-4 flex gap-2">
                      <button
                        onClick={async () => {
                          try {
                            await approveClaim(address, claim.id);
                            onRefresh();
                          } catch {}
                        }}
                        className="rounded-lg bg-green-100 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-300"
                      >
                        Approve
                      </button>
                      <button
                        onClick={async () => {
                          try {
                            await rejectClaim(address, claim.id);
                            onRefresh();
                          } catch {}
                        }}
                        className="rounded-lg bg-red-100 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-300"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Settle Tab ───────────────────────────────────────────────────────────
function SettleTab({
  address,
  role,
  claims,
  onRefresh,
}: {
  address: string;
  role: string;
  claims: Claim[];
  onRefresh: () => void;
}) {
  const [tokenAddress, setTokenAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const approvedClaims = claims.filter((c) => c.status === 1);

  const handleSettle = async (claimId: number) => {
    if (!tokenAddress) return;
    setLoading(true);
    setMessage(null);
    try {
      await settleClaim(address, claimId, tokenAddress);
      setMessage(`Claim #${claimId} settled successfully`);
      onRefresh();
    } catch (e: any) {
      setMessage(`Error: ${e.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  if (role !== "insurer") {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-zinc-500 dark:text-zinc-400">Only insurers can settle claims.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h3 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-50">Settlement Configuration</h3>
        <input
          type="text"
          placeholder="Token contract address (Stellar Asset)"
          value={tokenAddress}
          onChange={(e) => setTokenAddress(e.target.value)}
          className="w-full rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
        />
        {message && <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{message}</p>}
      </div>

      {approvedClaims.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-zinc-500 dark:text-zinc-400">No approved claims ready for settlement.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Approved Claims ({approvedClaims.length})
            </h3>
          </div>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {approvedClaims.map((claim) => (
              <div key={claim.id} className="flex items-center justify-between px-6 py-4">
                <div>
                  <span className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                    Claim #{claim.id}
                  </span>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    {claim.description} &mdash; {claim.amount.toString()} tokens
                  </p>
                </div>
                <button
                  onClick={() => handleSettle(claim.id)}
                  disabled={loading || !tokenAddress}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                >
                  {loading ? "Processing..." : `Pay ${claim.amount}`}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: number }) {
  const labels = ["Pending", "Approved", "Rejected", "Settled"];
  const colors = [
    "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
    "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  ];
  const label = labels[status] || "Unknown";
  const color = colors[status] || "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${color}`}>
      {label}
    </span>
  );
}
