#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, token, Address, Env, String};

fn register_insurer(env: &Env, client: &ContractClient, insurer: &Address, name: &str) {
    client.register_insurer(insurer, &String::from_str(env, name));
}

fn register_provider(env: &Env, client: &ContractClient, provider: &Address, name: &str, specialty: &str) {
    client.register_provider(provider, &String::from_str(env, name), &String::from_str(env, specialty));
}

fn register_patient(env: &Env, client: &ContractClient, patient: &Address, name: &str) {
    client.register_patient(patient, &String::from_str(env, name));
}

fn submit_claim(env: &Env, client: &ContractClient, patient: &Address, provider: &Address, amount: i128, desc: &str) -> u64 {
    client.submit_claim(patient, provider, &amount, &String::from_str(env, desc))
}

#[test]
fn test_initialize() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    client.initialize(&admin);
}

#[test]
fn test_register_insurer() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let insurer = Address::generate(&env);

    client.initialize(&admin);
    register_insurer(&env, &client, &insurer, "BlueCross");

    let result = client.get_insurer(&insurer);
    assert_eq!(result.name, String::from_str(&env, "BlueCross"));
    assert_eq!(result.active, true);
}

#[test]
fn test_register_provider() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let provider = Address::generate(&env);

    client.initialize(&admin);
    register_provider(&env, &client, &provider, "City Hospital", "Cardiology");

    let result = client.get_provider(&provider);
    assert_eq!(result.name, String::from_str(&env, "City Hospital"));
    assert_eq!(result.specialty, String::from_str(&env, "Cardiology"));
    assert_eq!(result.active, true);
}

#[test]
fn test_register_patient() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let patient = Address::generate(&env);

    client.initialize(&admin);
    register_patient(&env, &client, &patient, "John Doe");

    let result = client.get_patient(&patient);
    assert_eq!(result.name, String::from_str(&env, "John Doe"));
    assert_eq!(result.active, true);
}

#[test]
fn test_submit_claim() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let insurer = Address::generate(&env);
    let provider = Address::generate(&env);
    let patient = Address::generate(&env);

    client.initialize(&admin);
    register_insurer(&env, &client, &insurer, "BlueCross");
    register_provider(&env, &client, &provider, "City Hospital", "Cardiology");
    register_patient(&env, &client, &patient, "John Doe");

    let claim_id = submit_claim(&env, &client, &patient, &provider, 5000i128, "Heart surgery - bypass");

    let claim = client.get_claim(&claim_id);
    assert_eq!(claim.id, 1);
    assert_eq!(claim.amount, 5000i128);
    assert_eq!(claim.status, 0);
    assert_eq!(claim.description, String::from_str(&env, "Heart surgery - bypass"));
}

#[test]
fn test_approve_claim() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let insurer = Address::generate(&env);
    let provider = Address::generate(&env);
    let patient = Address::generate(&env);

    client.initialize(&admin);
    register_insurer(&env, &client, &insurer, "BlueCross");
    register_provider(&env, &client, &provider, "City Hospital", "Cardiology");
    register_patient(&env, &client, &patient, "John Doe");

    let claim_id = submit_claim(&env, &client, &patient, &provider, 5000i128, "Heart surgery");
    client.approve_claim(&insurer, &claim_id);

    let claim = client.get_claim(&claim_id);
    assert_eq!(claim.status, 1);
}

#[test]
fn test_reject_claim() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let insurer = Address::generate(&env);
    let provider = Address::generate(&env);
    let patient = Address::generate(&env);

    client.initialize(&admin);
    register_insurer(&env, &client, &insurer, "BlueCross");
    register_provider(&env, &client, &provider, "City Hospital", "Cardiology");
    register_patient(&env, &client, &patient, "John Doe");

    let claim_id = submit_claim(&env, &client, &patient, &provider, 5000i128, "Heart surgery");
    client.reject_claim(&insurer, &claim_id);

    let claim = client.get_claim(&claim_id);
    assert_eq!(claim.status, 2);
}

#[test]
fn test_settle_claim() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let insurer = Address::generate(&env);
    let provider = Address::generate(&env);
    let patient = Address::generate(&env);

    client.initialize(&admin);
    register_insurer(&env, &client, &insurer, "BlueCross");
    register_provider(&env, &client, &provider, "City Hospital", "Cardiology");
    register_patient(&env, &client, &patient, "John Doe");

    // Create token using SAC and mint to insurer
    let token = env.register_stellar_asset_contract_v2(insurer.clone());
    let token_addr = token.address();
    let sac = token::StellarAssetClient::new(&env, &token_addr);
    sac.mint(&insurer, &10000i128);
    let token_client = token::Client::new(&env, &token_addr);

    let claim_id = submit_claim(&env, &client, &patient, &provider, 5000i128, "Heart surgery");
    client.approve_claim(&insurer, &claim_id);
    client.settle_claim(&insurer, &claim_id, &token_addr);

    let claim = client.get_claim(&claim_id);
    assert_eq!(claim.status, 3);

    let provider_balance = token_client.balance(&provider);
    assert_eq!(provider_balance, 5000i128);
}

#[test]
fn test_get_all_providers() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let provider1 = Address::generate(&env);
    let provider2 = Address::generate(&env);

    client.initialize(&admin);
    register_provider(&env, &client, &provider1, "City Hospital", "Cardiology");
    register_provider(&env, &client, &provider2, "General Clinic", "General Practice");

    let providers = client.get_all_providers();
    assert_eq!(providers.len(), 2);
}

#[test]
fn test_get_all_patients() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let patient1 = Address::generate(&env);
    let patient2 = Address::generate(&env);

    client.initialize(&admin);
    register_patient(&env, &client, &patient1, "John Doe");
    register_patient(&env, &client, &patient2, "Jane Smith");

    let patients = client.get_all_patients();
    assert_eq!(patients.len(), 2);
}

#[test]
fn test_claim_counter() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let insurer = Address::generate(&env);
    let provider = Address::generate(&env);
    let patient = Address::generate(&env);

    client.initialize(&admin);
    register_insurer(&env, &client, &insurer, "BlueCross");
    register_provider(&env, &client, &provider, "City Hospital", "Cardiology");
    register_patient(&env, &client, &patient, "John Doe");

    let c1 = submit_claim(&env, &client, &patient, &provider, 100i128, "Checkup");
    let c2 = submit_claim(&env, &client, &patient, &provider, 200i128, "X-Ray");

    assert_eq!(c1, 1);
    assert_eq!(c2, 2);
    assert_eq!(client.get_claim_counter(), 2);
}

#[test]
fn test_submit_claim_unregistered_provider() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let provider = Address::generate(&env); // NOT registered
    let patient = Address::generate(&env);

    client.initialize(&admin);
    register_patient(&env, &client, &patient, "John Doe");

    // Provider is not registered, so claim submission should fail
    let result = client.try_submit_claim(&patient, &provider, &100i128, &String::from_str(&env, "Test"));
    assert!(result.is_err());
}

#[test]
fn test_duplicate_provider() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let provider = Address::generate(&env);

    client.initialize(&admin);
    register_provider(&env, &client, &provider, "City Hospital", "Cardiology");

    let result = client.try_register_provider(
        &provider,
        &String::from_str(&env, "Duplicate"),
        &String::from_str(&env, "Surgery"),
    );
    assert!(result.is_err());
}

#[test]
fn test_approve_nonexistent_claim() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let insurer = Address::generate(&env);

    client.initialize(&admin);
    register_insurer(&env, &client, &insurer, "BlueCross");

    let result = client.try_approve_claim(&insurer, &999u64);
    assert!(result.is_err());
}

#[test]
fn test_settle_unapproved_claim() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let insurer = Address::generate(&env);
    let provider = Address::generate(&env);
    let patient = Address::generate(&env);

    client.initialize(&admin);
    register_insurer(&env, &client, &insurer, "BlueCross");
    register_provider(&env, &client, &provider, "City Hospital", "Cardiology");
    register_patient(&env, &client, &patient, "John Doe");

    let token = env.register_stellar_asset_contract_v2(insurer.clone());
    let token_addr = token.address();
    let sac = token::StellarAssetClient::new(&env, &token_addr);
    sac.mint(&insurer, &10000i128);

    let claim_id = submit_claim(&env, &client, &patient, &provider, 5000i128, "Surgery");
    let result = client.try_settle_claim(&insurer, &claim_id, &token_addr);
    assert!(result.is_err());
}

#[test]
fn test_get_all_insurers() {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let insurer1 = Address::generate(&env);
    let insurer2 = Address::generate(&env);

    client.initialize(&admin);
    register_insurer(&env, &client, &insurer1, "BlueCross");
    register_insurer(&env, &client, &insurer2, "Aetna");

    let insurers = client.get_all_insurers();
    assert_eq!(insurers.len(), 2);
}
