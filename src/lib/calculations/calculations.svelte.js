import defaultData from '#lib/data/account.json';
import { browser } from '$app/env';

import {
    getMonthlyAllocations,
    splitAmountByPercentages
} from '#lib/calculations/calculations.js';

const STORAGE_KEY = 'okanri_data';
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_MONTH_RE = /^\d{4}-\d{2}$/;
const INTEGER_KEY_RE = /^\d+$/;
const VALID_TX_TYPES = new Set(['income', 'expense']);

export const finances = $state({
    data: structuredClone(defaultData),
    loaded: false
});

function validateFinanceData(payload) {
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
        return { ok: false, error: 'Le fichier doit contenir un objet JSON valide.' };
    }

    if (payload.currency !== undefined && typeof payload.currency !== 'string') {
        return { ok: false, error: 'Le champ currency doit être une chaîne (ex. "EUR").' };
    }

    if (
        !Array.isArray(payload.accounts) ||
        !Array.isArray(payload.envelopes) ||
        !Array.isArray(payload.transactions) ||
        typeof payload.allocations !== 'object' ||
        payload.allocations === null ||
        Array.isArray(payload.allocations)
    ) {
        return {
            ok: false,
            error: 'Les champs accounts, envelopes, allocations et transactions sont requis.'
        };
    }

    const accountIds = new Set();
    for (const acc of payload.accounts) {
        if (
            !Number.isInteger(acc?.id) ||
            acc.id < 0 ||
            accountIds.has(acc.id) ||
            typeof acc?.name !== 'string' ||
            !Number.isInteger(acc?.initialAmount)
        ) {
            return { ok: false, error: 'Un compte est invalide ou possède un id en double.' };
        }
        accountIds.add(acc.id);
    }

    const envelopeIds = new Set();
    for (const env of payload.envelopes) {
        if (
            !Number.isInteger(env?.id) ||
            env.id < 0 ||
            envelopeIds.has(env.id) ||
            typeof env?.name !== 'string' ||
            !Number.isInteger(env?.initialAmount) ||
            (env.targetAmount !== null &&
                (!Number.isInteger(env.targetAmount) || env.targetAmount < 0))
        ) {
            return { ok: false, error: 'Une enveloppe est invalide ou possède un id en double.' };
        }
        envelopeIds.add(env.id);
    }

    for (const [month, map] of Object.entries(payload.allocations)) {
        if (
            !YEAR_MONTH_RE.test(month) ||
            typeof map !== 'object' ||
            map === null ||
            Array.isArray(map)
        ) {
            return { ok: false, error: `Répartition invalide pour le mois ${month}.` };
        }

        for (const [idStr, value] of Object.entries(map)) {
            if (
                !INTEGER_KEY_RE.test(idStr) ||
                !envelopeIds.has(Number(idStr)) ||
                typeof value !== 'number' ||
                !Number.isFinite(value) ||
                value < 0
            ) {
                return {
                    ok: false,
                    error: `Entrée invalide dans allocations["${month}"] (enveloppe ${idStr}).`
                };
            }
        }
    }

    const txIds = new Set();
    for (const tx of payload.transactions) {
        if (
            !Number.isInteger(tx?.id) ||
            tx.id < 0 ||
            txIds.has(tx.id) ||
            typeof tx?.date !== 'string' ||
            !ISO_DATE_RE.test(tx.date) ||
            !VALID_TX_TYPES.has(tx?.type) ||
            typeof tx?.label !== 'string' ||
            !Number.isInteger(tx?.amount) ||
            tx.amount < 0 ||
            !accountIds.has(tx?.accountId)
        ) {
            return { ok: false, error: `Opération invalide (id : ${tx?.id ?? 'inconnu'}).` };
        }
        txIds.add(tx.id);

        if (tx.type === 'expense' && !envelopeIds.has(tx.envelopeId)) {
            return { ok: false, error: `Enveloppe introuvable sur la dépense id ${tx.id}.` };
        }

        if (tx.type === 'income') {
            if (Array.isArray(tx.splits)) {
                for (const split of tx.splits) {
                    if (
                        !envelopeIds.has(split?.envelopeId) ||
                        !Number.isInteger(split?.amount) ||
                        split.amount < 0
                    ) {
                        return { ok: false, error: `Répartition invalide sur le gain id ${tx.id}.` };
                    }
                }
            } else if (tx.envelopeId !== undefined && tx.envelopeId !== null) {
                if (!envelopeIds.has(tx.envelopeId)) {
                    return { ok: false, error: `Enveloppe introuvable sur le gain id ${tx.id}.` };
                }
            } else {
                return {
                    ok: false,
                    error: `Le gain id ${tx.id} doit contenir soit splits, soit envelopeId.`
                };
            }
        }
    }

    return { ok: true, data: payload };
}

// récupération des données
export function hydrateFinances() {
    if (!browser || finances.loaded) return;

    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
        try {
            const result = validateFinanceData(JSON.parse(raw));
            if (result.ok) finances.data = result.data;
        } catch {
            // Si le stockage local est illisible, on reste sur account.json
        }
    }
    finances.loaded = true;
}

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

export function updateAccountName({ id, name }) {
    const trimmed = String(name).trim();
    if (!trimmed) return { ok: false, error: 'Le nom du compte est obligatoire.' };

    const account = finances.data.accounts.find((a) => a.id === id);
    if (!account) return { ok: false, error: "Compte introuvable"};

    account.name = trimmed;
    return saveFinances();
}

// supprimer un compte bancaire
export function deleteAccount(id) {
    // on s'assure qu'il n'y a pas de transactions : il faut les supprimer d'abbord
    const used = finances.data.transactions.some((tx) => tx.accountId === id);
    if (used) {
        return {
            ok: false,
            error: 'Impossible de supprimer ce compte : des opérations y sont rattachées.'
        };
    }

    const prevLength = finances.data.accounts.length;
    finances.data.accounts = finances.data.accounts.filter((a) => a.id !== id);
    if (finances.data.accounts.length === prevLength) {
        return { ok: false, error: 'Compte introuvable.' };
    }

    return saveFinances();
}

// créer une enveloppe
/**
 * @param {{ name: string, initialAmount?: number, targetAmount?: number | null }} params
 * @returns {{ ok: true, id: number } | { ok: false, error: string }}
 */
export function createEnvelope({ name, initialAmount = 0, targetAmount = null }) {
    const trimmed = String(name).trim();
    if (!trimmed) return { ok: false, error: 'Le nom de l’enveloppe est obligatoire.' };
    if (!Number.isInteger(initialAmount)) {
        return { ok: false, error: 'Le montant initial doit être un entier en centimes.' };
    }

    const normalizedTarget = targetAmount === null || targetAmount === 0 ? null : targetAmount;
    if (
        normalizedTarget !== null &&
        (!Number.isInteger(normalizedTarget) || normalizedTarget < 0)
    ) {
        return {
            ok: false,
            error: 'L’objectif doit être un entier positif en centimes (ou null / 0).'
        };
    }

    const id = getNextId(finances.data.envelopes);
    finances.data.envelopes.push({
        id,
        name: trimmed,
        initialAmount,
        targetAmount: normalizedTarget
    });
    const saved = saveFinances();
    return saved.ok ? { ok: true, id } : saved;
}
// supprimer une enveloppe

export function deleteEnvelope(id) {
    if (!finances.data.envelopes.some((e) => e.id === id)) {
        return { ok: false, error: 'Enveloppe introuvable.' };
    }

    const usedInTx = finances.data.transactions.some(
        (tx) =>
            tx.envelopeId === id ||
            (Array.isArray(tx.splits) && tx.splits.some((s) => s.envelopeId === id))
    );
    if (usedInTx) {
        return {
            ok: false,
            error: 'Impossible de supprimer cette enveloppe : des opérations y sont rattachées.'
        };
    }

    const key = String(id);
    const usedInAlloc = Object.values(finances.data.allocations).some(
        (map) => Number(map[key] ?? 0) > 0
    );
    if (usedInAlloc) {
        return {
            ok: false,
            error: 'Passez d’abord cette enveloppe à 0 % dans vos allocations mensuelles.'
        };
    }

    for (const map of Object.values(finances.data.allocations)) {
        delete map[key];
    }
    finances.data.envelopes = finances.data.envelopes.filter((e) => e.id !== id);
    return saveFinances();
}

export function archiveEnvelope(id) {
    if (!finances.data.envelopes.some((e) => e.id === id)) {
        return { ok: false, error: 'Enveloppe introuvable.' };
    }

    const key = String(id);
    const usedInAlloc = Object.values(finances.data.allocations).some(
        (map) => Number(map[key] ?? 0) > 0
    );
    if (usedInAlloc) {
        return {
            ok: false,
            error: 'Passez d’abord cette enveloppe à 0 % dans vos allocations mensuelles.'
        };
    }
    const envelope = finances.data.envelopes.find((a) => a.id === id);
    envelope.archived = !envelope.archived; //archiver / désarchiver
    return saveFinances();
}

// mettre à jour le nom d'une enveloppe

export function updateEnvelopeName(id, name) {
    const env = finances.data.envelopes.find((e) => e.id === id);
    if (!env) return { ok: false, error: 'Enveloppe introuvable.' };

    const trimmed = String(name).trim();
    if (!trimmed) return { ok: false, error: 'Le nom de l’enveloppe est obligatoire.' };

    env.name = trimmed;
    return saveFinances();
}

// mettre à jour l'objectif de montant d'une enveloppe (>0 implique plan d'épargne)
export function updateEnvelopeTarget(id, targetAmount) {
    const env = finances.data.envelopes.find((e) => e.id === id);
    if (!env) return { ok: false, error: 'Enveloppe introuvable.' };

    if (targetAmount === null || targetAmount === 0) {
        env.targetAmount = null;
    } else if (Number.isInteger(targetAmount) && targetAmount > 0) {
        env.targetAmount = targetAmount;
    } else {
        return {
            ok: false,
            error: 'L’objectif doit être un entier positif en centimes (ou 0 / null pour désactiver).'
        };
    }

    const saved = saveFinances();
    return saved.ok ? { ok: true, isSavingsPlan: env.targetAmount !== null } : saved;
}
// mettre à jour les allocations

export function updateAllocations(yearMonth, allocationMap) {
    if (!YEAR_MONTH_RE.test(yearMonth)) {
        return { ok: false, error: 'Mois invalide (format attendu : YYYY-MM).' };
    }
    if (typeof allocationMap !== 'object' || allocationMap === null || Array.isArray(allocationMap)) {
        return { ok: false, error: 'Format des allocations invalide.' };
    }

    const envelopeIds = new Set(finances.data.envelopes.map((e) => e.id));
    const cleaned = {};
    let total = 0;

    for (const [idStr, rawValue] of Object.entries(allocationMap)) {
        if (!INTEGER_KEY_RE.test(idStr) || !envelopeIds.has(Number(idStr))) {
            return { ok: false, error: `Enveloppe inconnue : ${idStr}.` };
        }
        const pct = Number(rawValue);
        if (!Number.isFinite(pct) || pct < 0) {
            return { ok: false, error: `Pourcentage invalide pour l’enveloppe ${idStr}.` };
        }
        cleaned[idStr] = pct;
        total += pct;
    }

    if (Math.abs(total - 100) > 0.01) {
        return {
            ok: false,
            error: `La somme doit faire 100 % (actuellement ${Number(total.toFixed(2))} %).`
        };
    }

    finances.data.allocations[yearMonth] = cleaned;
    return saveFinances();
}

// ajouter un gain global
// ajouter un gain dans une enveloppe (une fonction pour les deux)
export function addIncome({ date, label, amount, accountId, envelopeId = null}){
    // si envelopeId = null alors on réparti, sinon on n'ajoute que dans l'envelope en question
    const trimmed = String(label).trim();
    if (!ISO_DATE_RE.test(date)) return { ok: false, error: 'Date invalide (YYYY-MM-DD).' };

    if (!Number.isInteger(amount) || amount <= 0) {
        return { ok: false, error: 'Le montant doit être un entier strictement positif (en centimes).' };
    }
    if (!finances.data.accounts.some((a) => a.id === accountId)) {
        return { ok: false, error: 'Compte bancaire introuvable.' };
    }

    const id = getNextId(finances.data.transactions);
// Gain ciblé dans une seule enveloppe (test strict car id 0 est falsy)
    if (envelopeId !== null && envelopeId !== undefined) {
        if (!finances.data.envelopes.some((e) => e.id === envelopeId)) {
            return { ok: false, error: 'Enveloppe introuvable.' };
        }

        finances.data.transactions.push({
            id,
            date,
            type: 'income',
            label: trimmed,
            amount,
            accountId,
            envelopeId
        });
    } else {
        // Gain global réparti selon les pourcentages du mois
        const yearMonth = date.slice(0, 7);
        const allocation = getMonthlyAllocations(finances.data, yearMonth);

        let splits;
        try {
            splits = splitAmountByPercentages(amount, allocation);
        } catch (err) {
            return { ok: false, error: err.message };
        }

        if (!Object.hasOwn(finances.data.allocations, yearMonth)) {
            finances.data.allocations[yearMonth] = allocation;
        }

        finances.data.transactions.push({
            id,
            date,
            type: 'income',
            label: trimmed,
            amount,
            accountId,
            splits
        });
    }

    const saved = saveFinances();
    return saved.ok ? { ok: true, id } : saved;
}

// effectuer une dépense
export function addExpense({ date, label, amount, accountId, envelopeId }) {
    const trimmed = String(label).trim();
    if (!ISO_DATE_RE.test(date)) return { ok: false, error: 'Date invalide (YYYY-MM-DD).' };
    if (!Number.isInteger(amount) || amount <= 0) {
        return { ok: false, error: 'Le montant doit être un entier strictement positif (en centimes).' };
    }
    if (!finances.data.accounts.some((a) => a.id === accountId)) {
        return { ok: false, error: 'Compte bancaire introuvable.' };
    }
    if (!finances.data.envelopes.some((e) => e.id === envelopeId)) {
        return { ok: false, error: 'Enveloppe introuvable.' };
    }

    const id = getNextId(finances.data.transactions);
    finances.data.transactions.push({
        id,
        date,
        type: 'expense',
        label: trimmed,
        amount,
        accountId,
        envelopeId
    });
    const saved = saveFinances();
    return saved.ok ? { ok: true, id } : saved;
}
// supprimer une dépense
export function deleteExpense(id) {
    const target = finances.data.transactions.find((tx) => tx.id === id);
    if (!target) return { ok: false, error: 'Dépense introuvable.' };
    if (target.type !== 'expense') {
        return { ok: false, error: 'Cette opération n’est pas une dépense.' };
    }

    finances.data.transactions = finances.data.transactions.filter((tx) => tx.id !== id);
    return saveFinances();
}
// importer données json
export function importJsonText(text) {
    let parsed;
    try {
        parsed = JSON.parse(text);
    } catch {
        return { ok: false, error: 'Syntaxe JSON invalide.' };
    }

    const result = validateFinanceData(parsed);
    if (!result.ok) return result;

    finances.data = result.data;
    return saveFinances();
}

// exporter données json
export function exportJson() {
    if (!browser) return;

    const snapshot = $state.snapshot(finances.data);
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `okanri-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
}

