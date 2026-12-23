import defaultData from '#lib/data/account.json';
import { browser } from '$app/env';

const STORAGE_KEY = 'okanri_data';

export const finances = $state({
    data: structuredClone(defaultData),
    loaded: false
});

export function saveFinances() {
    if (!browser) return { ok: false, error: 'Stockage indisponible côté serveur.' };
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify($state.snapshot(finances.data)));
        return { ok: true };
    } catch {
        return {
            ok: false,
            error: 'Sauvegarde impossible (espace du navigateur plein ou navigation privée).'
        };
    }
}

function getNextId(items) {
    if (items.length === 0) return 0;
    return Math.max(...items.map((item) => item.id)) + 1;
}

// créer un compte bancaire

export function createAccount({ name, initialAmount = 0 }) {
    const trimmed = String(name).trim();
    if (!trimmed) return { ok: false, error: 'Le nom du compte est obligatoire.' };
    if (!Number.isInteger(initialAmount)) {
        return { ok: false, error: 'Le solde initial doit être un entier en centimes.' };
    }

    const id = getNextId(finances.data.accounts);
    finances.data.accounts.push({ id, name: trimmed, initialAmount });
    const saved = saveFinances();
    return saved.ok ? { ok: true, id } : saved;
}

// mettre à jour le nom d'un compte bancaire

// supprimer un compte bancaire

// créer une enveloppe

// supprimer une enveloppe

// mettre à jour le nom d'une enveloppe

// mettre à jour l'objectif de montant d'une enveloppe (>0 implique plan d'épargne)

// mettre à jour les allocations

// ajouter un gain global
// ajouter un gain dans une enveloppe (une fonction pour les deux)

// effectuer une dépense

// supprimer une dépense

// importer données json

// exporter données json


