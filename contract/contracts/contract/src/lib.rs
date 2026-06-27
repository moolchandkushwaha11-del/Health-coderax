#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env, String, Vec};

// ─── Data Types ───────────────────────────────────────────────────────────

#[contracttype]
#[derive(Clone)]
pub struct Provider {
    pub active: bool,
    pub name: String,
    pub specialty: String,
}

#[contracttype]
#[derive(Clone)]
pub struct Patient {
    pub active: bool,
    pub name: String,
}

#[contracttype]
#[derive(Clone)]
pub struct Insurer {
    pub active: bool,
    pub name: String,
}

#[contracttype]
#[derive(Clone)]
pub struct Claim {
    pub id: u64,
    pub patient: Address,
    pub provider: Address,
    pub amount: i128,
    pub description: String,
    pub status: u32, // 0=Pending | 1=Approved | 2=Rejected | 3=Settled
}

// ─── Storage Keys ─────────────────────────────────────────────────────────

#[contracttype]
pub enum DataKey {
    Admin,
    Insurer(Address),
    Provider(Address),
    Patient(Address),
    Claim(u64),
    ClaimCounter,
    InsurerList,
    ProviderList,
    PatientList,
}

// ─── Contract ─────────────────────────────────────────────────────────────

#[contract]
pub struct Contract;

#[contractimpl]
impl Contract {
    // ── Admin ────────────────────────────────────────────────────────────
    pub fn initialize(env: Env, admin: Address) {
        assert!(!env.storage().instance().has(&DataKey::Admin), "already initialized");
        env.storage().instance().set(&DataKey::Admin, &admin);
    }

    // ── Registration (insurer requires admin auth) ────────────────────────
    pub fn register_insurer(env: Env, insurer: Address, name: String) {
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
        admin.require_auth();
        assert!(
            !env.storage().instance().has(&DataKey::Insurer(insurer.clone())),
            "already registered"
        );
        env.storage()
            .instance()
            .set(&DataKey::Insurer(insurer.clone()), &Insurer { active: true, name });
        let mut list: Vec<Address> =
            env.storage().instance().get(&DataKey::InsurerList).unwrap_or(Vec::new(&env));
        list.push_back(insurer);
        env.storage().instance().set(&DataKey::InsurerList, &list);
    }

    pub fn register_provider(env: Env, provider: Address, name: String, specialty: String) {
        provider.require_auth();
        assert!(
            !env.storage().instance().has(&DataKey::Provider(provider.clone())),
            "already registered"
        );
        env.storage().instance().set(
            &DataKey::Provider(provider.clone()),
            &Provider { active: true, name, specialty },
        );
        let mut list: Vec<Address> =
            env.storage().instance().get(&DataKey::ProviderList).unwrap_or(Vec::new(&env));
        list.push_back(provider);
        env.storage().instance().set(&DataKey::ProviderList, &list);
    }

    pub fn register_patient(env: Env, patient: Address, name: String) {
        patient.require_auth();
        assert!(
            !env.storage().instance().has(&DataKey::Patient(patient.clone())),
            "already registered"
        );
        env.storage()
            .instance()
            .set(&DataKey::Patient(patient.clone()), &Patient { active: true, name });
        let mut list: Vec<Address> =
            env.storage().instance().get(&DataKey::PatientList).unwrap_or(Vec::new(&env));
        list.push_back(patient);
        env.storage().instance().set(&DataKey::PatientList, &list);
    }

    // ── Claims ───────────────────────────────────────────────────────────
    pub fn submit_claim(
        env: Env,
        patient: Address,
        provider: Address,
        amount: i128,
        description: String,
    ) -> u64 {
        provider.require_auth();
        assert!(
            env.storage().instance().has(&DataKey::Provider(provider.clone())),
            "provider not registered"
        );
        assert!(
            env.storage().instance().has(&DataKey::Patient(patient.clone())),
            "patient not registered"
        );
        let counter: u64 = env.storage().instance().get(&DataKey::ClaimCounter).unwrap_or(0) + 1;
        env.storage().instance().set(
            &DataKey::Claim(counter),
            &Claim {
                id: counter,
                patient,
                provider,
                amount,
                description,
                status: 0,
            },
        );
        env.storage().instance().set(&DataKey::ClaimCounter, &counter);
        counter
    }

    pub fn approve_claim(env: Env, insurer: Address, claim_id: u64) {
        insurer.require_auth();
        assert!(
            env.storage().instance().has(&DataKey::Insurer(insurer)),
            "insurer not registered"
        );
        let mut claim: Claim =
            env.storage().instance().get(&DataKey::Claim(claim_id)).expect("claim not found");
        assert_eq!(claim.status, 0, "claim not pending");
        claim.status = 1;
        env.storage().instance().set(&DataKey::Claim(claim_id), &claim);
    }

    pub fn reject_claim(env: Env, insurer: Address, claim_id: u64) {
        insurer.require_auth();
        assert!(
            env.storage().instance().has(&DataKey::Insurer(insurer)),
            "insurer not registered"
        );
        let mut claim: Claim =
            env.storage().instance().get(&DataKey::Claim(claim_id)).expect("claim not found");
        assert_eq!(claim.status, 0, "claim not pending");
        claim.status = 2;
        env.storage().instance().set(&DataKey::Claim(claim_id), &claim);
    }

    pub fn settle_claim(env: Env, insurer: Address, claim_id: u64, token: Address) {
        insurer.require_auth();
        assert!(
            env.storage().instance().has(&DataKey::Insurer(insurer.clone())),
            "insurer not registered"
        );
        let claim: Claim =
            env.storage().instance().get(&DataKey::Claim(claim_id)).expect("claim not found");
        assert_eq!(claim.status, 1, "claim must be approved first");
        token::Client::new(&env, &token).transfer(&insurer, &claim.provider, &claim.amount);
        let mut updated = claim;
        updated.status = 3;
        env.storage().instance().set(&DataKey::Claim(claim_id), &updated);
    }

    // ── Queries ──────────────────────────────────────────────────────────
    pub fn get_provider(env: Env, addr: Address) -> Provider {
        env.storage().instance().get(&DataKey::Provider(addr)).expect("provider not found")
    }

    pub fn get_patient(env: Env, addr: Address) -> Patient {
        env.storage().instance().get(&DataKey::Patient(addr)).expect("patient not found")
    }

    pub fn get_insurer(env: Env, addr: Address) -> Insurer {
        env.storage().instance().get(&DataKey::Insurer(addr)).expect("insurer not found")
    }

    pub fn get_claim(env: Env, id: u64) -> Claim {
        env.storage().instance().get(&DataKey::Claim(id)).expect("claim not found")
    }

    pub fn get_claim_counter(env: Env) -> u64 {
        env.storage().instance().get(&DataKey::ClaimCounter).unwrap_or(0)
    }

    pub fn get_all_providers(env: Env) -> Vec<Address> {
        env.storage().instance().get(&DataKey::ProviderList).unwrap_or(Vec::new(&env))
    }

    pub fn get_all_patients(env: Env) -> Vec<Address> {
        env.storage().instance().get(&DataKey::PatientList).unwrap_or(Vec::new(&env))
    }

    pub fn get_all_insurers(env: Env) -> Vec<Address> {
        env.storage().instance().get(&DataKey::InsurerList).unwrap_or(Vec::new(&env))
    }
}

mod test;
