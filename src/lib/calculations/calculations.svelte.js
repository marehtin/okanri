import defaultData from '#lib/data/account.json';
import { browser } from '$app/env';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import {
    splitAmountByPercentages,
    getEnvelopeMonthlyIncome
} from '#lib/calculations/calculations.js';

const STORAGE_KEY = 'okanri_data';
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_MONTH_RE = /^\d{4}-\d{2}$/;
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
        !Array.isArray(payload.transactions)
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

        const hasFixed = Number.isInteger(env?.fixedAmount) && env.fixedAmount > 0;
        const hasAlloc =
            typeof env?.allocation === 'number' &&
            Number.isFinite(env.allocation) &&
            env.allocation >= 0 &&
            env.allocation <= 100;

        if (
            !Number.isInteger(env?.id) ||
            env.id < 0 ||
            envelopeIds.has(env.id) ||
            typeof env?.name !== 'string' ||
            (!hasFixed && !hasAlloc) ||
            (env.targetAmount !== null &&
                (!Number.isInteger(env.targetAmount) || env.targetAmount < 0))
        ) {
            return { ok: false, error: 'Une enveloppe est invalide ou possède un id en double.' };
        }
        envelopeIds.add(env.id);
    }

    const txIds = new Set();
    for (const tx of payload.transactions) {
        if (
            tx.monthlyTransactionId !== undefined &&
            tx.monthlyTransactionId !== null &&
            (!Number.isInteger(tx.monthlyTransactionId) || tx.monthlyTransactionId < 0)
        ) {
            return { ok: false, error: `monthlyTransactionId invalide sur l'opération id ${tx.id}.` };
        }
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

    if (payload.monthlyTransactions !== undefined) {
        if (!Array.isArray(payload.monthlyTransactions)) {
            return { ok: false, error: 'Le champ monthlyTransactions doit être un tableau.' };
        }

        const monthlyIds = new Set();
        for (const mt of payload.monthlyTransactions) {
            if (
                !Number.isInteger(mt?.id) ||
                mt.id < 0 ||
                monthlyIds.has(mt.id) ||
                !VALID_TX_TYPES.has(mt?.type) ||
                typeof mt?.label !== 'string' ||
                !Number.isInteger(mt?.amount) ||
                mt.amount <= 0 ||
                !Number.isInteger(mt?.day) ||
                mt.day < 1 ||
                mt.day > 31 ||
                !accountIds.has(mt?.accountId) ||
                (mt.lastAppliedMonth !== null && !YEAR_MONTH_RE.test(mt.lastAppliedMonth))
            ) {
                return {
                    ok: false,
                    error: `Transaction mensuelle invalide (id : ${mt?.id ?? 'inconnu'}).`
                };
            }

            if (mt.type === 'expense' && !envelopeIds.has(mt.envelopeId)) {
                return {
                    ok: false,
                    error: `Enveloppe introuvable sur la dépense mensuelle id ${mt.id}.`
                };
            }

            if (mt.type === 'income' && mt.envelopeId !== null && !envelopeIds.has(mt.envelopeId)) {
                return {
                    ok: false,
                    error: `Enveloppe introuvable sur le gain mensuel id ${mt.id}.`
                };
            }

            monthlyIds.add(mt.id);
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
    // On met initialAmount à 0 si c'est un montant positif, car il va être enregistré en gain
    const storedInitial = initialAmount > 0 ? 0 : initialAmount;
    finances.data.accounts.push({ id, name: trimmed, initialAmount: storedInitial });

    if (initialAmount > 0) {
        const today = new Date().toISOString().slice(0, 10);
        const incomeRes = addIncome({
            date: today,
            label: `Solde initial — ${trimmed}`,
            amount: initialAmount,
            accountId: id,
            envelopeId: null // déclenche la répartition automatique
        });

        if (!incomeRes.ok) {
            // Annule la création du compte si la répartition échoue
            finances.data.accounts = finances.data.accounts.filter((a) => a.id !== id);
            return incomeRes;
        }
        return { ok: true, id };
    }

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
 * @param {{
 *   name: string,
 *   targetAmount?: number | null,
 *   allocation?: number | null,
 *   fixedAmount?: number | null
 * }} params
 * @returns {{ ok: true, id: number } | { ok: false, error: string }}
 */
export function createEnvelope({
                                   name,
                                   targetAmount = null,
                                   allocation = null,
                                   fixedAmount = null
                               }) {
    const trimmed = String(name).trim();
    if (!trimmed) {
        return { ok: false, error: 'Le nom de l’enveloppe est obligatoire.' };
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

    const normalizedFixed = fixedAmount === null || fixedAmount === 0 ? null : fixedAmount;
    if (
        normalizedFixed !== null &&
        (!Number.isInteger(normalizedFixed) || normalizedFixed < 0)
    ) {
        return {
            ok: false,
            error: 'Le montant fixe doit être un entier positif en centimes.'
        };
    }

    const id = getNextId(finances.data.envelopes);

    const others = finances.data.envelopes.filter(
        (e) => !e.archived && e.id !== id && e.fixedAmount == null
    );

    if (others.length === 0) {
        allocation = 100;
    }

    if (normalizedFixed !== null) {
        // Mode montant fixe : on ne touche pas aux pourcentages
        finances.data.envelopes.push({
            id,
            name: trimmed,
            targetAmount: normalizedTarget,
            fixedAmount: normalizedFixed,
            allocation: null,
            archived: false
        });
    } else {
        // Mode pourcentage : on valide et on rééquilibre les 100 %
        const pct = Number(allocation ?? 0);
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
            return {
                ok: false,
                error: 'L’allocation doit être un pourcentage entre 0 et 100.'
            };
        }

        const rebalanced = rebalanceAllocations(id, pct);
        if (!rebalanced.ok) return rebalanced;

        finances.data.envelopes.push({
            id,
            name: trimmed,
            targetAmount: normalizedTarget,
            fixedAmount: null,
            allocation: pct,
            archived: false
        });
    }

    const saved = saveFinances();
    return saved.ok ? { ok: true, id } : saved;
}
// supprimer une enveloppe

export function deleteEnvelope(id) {
    if (!finances.data.envelopes.some((e) => e.id === id)) {
        return { ok: false, error: 'Enveloppe introuvable.' };
    }

    const env = finances.data.envelopes.find((e) => e.id === id);
    if (env && Number(env.allocation ?? 0) > 0) {
        return {
            ok: false,
            error: 'Passez d’abord cette enveloppe à 0 % avant de la supprimer.'
        };
    }
    const usedInTx = finances.data.transactions.some((tx) => {
        if (tx.envelopeId === id) return true;
        if (Array.isArray(tx.splits)) return tx.splits.some((s) => s.envelopeId === id);
        return false;
    });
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
/**
 * Archive une enveloppe (en passant son allocation à 0 % et en redistribuant),
 * ou la supprime définitivement si aucune transaction ni transaction mensuelle n'y est rattachée.
 * @param {number} id
 * @param {boolean} archived
 * @returns {{ ok: true, deleted?: boolean } | { ok: false, error: string }}
 */
export function setEnvelopeArchived(id, archived) {
    const env = finances.data.envelopes.find((e) => e.id === id);
    if (!env) return { ok: false, error: 'Enveloppe introuvable.' };

    if (archived) {
        // 1. Si l'enveloppe est en mode %, on redistribue son pourcentage et on la passe à 0 %
        if (env.fixedAmount == null && Number(env.allocation ?? 0) > 0) {
            const hasOtherPercent = finances.data.envelopes.some(
                (e) => !e.archived && e.id !== id && e.fixedAmount == null
            );
            if (hasOtherPercent) {
                const rebalanced = rebalanceAllocations(id, 0);
                if (!rebalanced.ok) return rebalanced;
            }
            env.allocation = 0;
        }

        // 2. Vérifie si elle est vide ou utilisée
        const usedInTx = finances.data.transactions.some((tx) => {
            if (tx.envelopeId === id) return true;
            if (Array.isArray(tx.splits)) return tx.splits.some((s) => s.envelopeId === id);
            return false;
        });

        const usedInMonthly = (finances.data.monthlyTransactions ?? []).some(
            (mt) => mt.envelopeId === id
        );

        // Vide -> suppression définitive
        if (!usedInTx && !usedInMonthly) {
            finances.data.envelopes = finances.data.envelopes.filter((e) => e.id !== id);
            const saved = saveFinances();
            return saved.ok ? { ok: true, deleted: true } : saved;
        }
    }

    // Utilisée -> simple archivage (ou désarchivage si archived === false)
    env.archived = archived;
    const saved = saveFinances();
    return saved.ok ? { ok: true, deleted: false } : saved;
}

function rebalanceAllocations(changedId, newAllocation) {
    // On ne rééquilibre QUE les enveloppes actives en mode pourcentage (fixedAmount == null)
    const others = finances.data.envelopes.filter(
        (e) => !e.archived && e.id !== changedId && e.fixedAmount == null
    );

    if (others.length === 0) {
        if (Math.abs(newAllocation - 100) > 0.01) {
            return {
                ok: false,
                error: 'Une enveloppe en pourcentage unique doit avoir 100 %.'
            };
        }
        return { ok: true };
    }

    const otherTotal = others.reduce((sum, e) => sum + Number(e.allocation ?? 0), 0);
    const delta = Number((100 - (otherTotal + newAllocation)).toFixed(2));

    // Priorité : une épargne avec assez de %, sinon l'enveloppe avec le plus gros %
    const buffer =
        others.find(
            (e) =>
                e.targetAmount != null &&
                e.targetAmount > 0 &&
                Number(e.allocation ?? 0) + delta >= 0
        ) ??
        others.find((e) => Number(e.allocation ?? 0) + delta >= 0) ??
        [...others].sort((a, b) => Number(b.allocation ?? 0) - Number(a.allocation ?? 0))[0];

    const nextBufferValue = Number((Number(buffer.allocation ?? 0) + delta).toFixed(2));

    if (nextBufferValue < 0) {
        return {
            ok: false,
            error: `Impossible : il ne reste que ${Number(buffer.allocation ?? 0)} % disponibles sur « ${buffer.name} ».`
        };
    }

    buffer.allocation = nextBufferValue;
    return { ok: true };
}

/**
 * @param {number} id
 * @param {{
 *   name: string,
 *   targetAmount: number | null,
 *   allocation?: number | null,
 *   fixedAmount?: number | null
 * }} updates
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function updateEnvelope(id, { name, targetAmount, allocation = null, fixedAmount = null }) {
    const env = finances.data.envelopes.find((e) => e.id === id);
    if (!env) return { ok: false, error: 'Enveloppe introuvable.' };

    const trimmed = String(name).trim();
    if (!trimmed) return { ok: false, error: 'Le nom est obligatoire.' };

    const normalizedTarget = targetAmount === null || targetAmount === 0 ? null : targetAmount;
    if (
        normalizedTarget !== null &&
        (!Number.isInteger(normalizedTarget) || normalizedTarget <= 0)
    ) {
        return { ok: false, error: "L'objectif doit être strictement positif." };
    }

    const normalizedFixed = fixedAmount === null || fixedAmount === 0 ? null : fixedAmount;
    if (
        normalizedFixed !== null &&
        (!Number.isInteger(normalizedFixed) || normalizedFixed < 0)
    ) {
        return {
            ok: false,
            error: 'Le montant fixe doit être un entier positif en centimes.'
        };
    }

    const wasPercent = env.fixedAmount == null;

    if (normalizedFixed !== null) {
        // Cas 1 : passage de % vers montant fixe -> on reverse son ancien % à la tampon s'il y en a une
        if (wasPercent && Number(env.allocation ?? 0) > 0) {
            const hasOtherPercent = finances.data.envelopes.some(
                (e) => !e.archived && e.id !== id && e.fixedAmount == null
            );
            if (hasOtherPercent) {
                const rebalanced = rebalanceAllocations(id, 0);
                if (!rebalanced.ok) return rebalanced;
            }
        }

        env.name = trimmed;
        env.targetAmount = normalizedTarget;
        env.fixedAmount = normalizedFixed;
        env.allocation = null;
    } else {
        // Cas 2 : mode pourcentage (nouveau ou mis à jour)
        const pct = Number(allocation ?? 0);
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
            return {
                ok: false,
                error: 'L’allocation doit être un pourcentage entre 0 et 100.'
            };
        }

        const rebalanced = rebalanceAllocations(id, pct);
        if (!rebalanced.ok) return rebalanced;

        env.name = trimmed;
        env.targetAmount = normalizedTarget;
        env.fixedAmount = null;
        env.allocation = pct;
    }

    return saveFinances();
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
export function addIncome({ date, label, amount, accountId, envelopeId = null, monthlyTransactionId = null}){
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
            envelopeId,
            ...(monthlyTransactionId !== null ? { monthlyTransactionId } : {})
        });
    } else {
        const yearMonth = date.slice(0, 7);
        let remaining = amount;
        const splits = [];

        const fixedEnvelopes = finances.data.envelopes.filter(
            (e) => !e.archived && e.fixedAmount != null && e.fixedAmount > 0
        );

        for (const env of fixedEnvelopes) {
            if (remaining <= 0) break;

            const alreadyReceived = getEnvelopeMonthlyIncome(finances.data, env.id, yearMonth);
            const needed = Math.max(0, env.fixedAmount - alreadyReceived);
            if (needed === 0) continue;

            const toGive = Math.min(remaining, needed);
            splits.push({
                envelopeId: env.id,
                percent: null,
                amount: toGive
            });
            remaining -= toGive;
        }

        if (remaining > 0) {
            const allocation = {};
            for (const env of finances.data.envelopes) {
                if (!env.archived && env.fixedAmount == null && Number(env.allocation ?? 0) > 0) {
                    allocation[env.id] = Number(env.allocation);
                }
            }

            try {
                const percentSplits = splitAmountByPercentages(remaining, allocation);
                splits.push(...percentSplits);
            } catch (err) {
                return { ok: false, error: err.message };
            }
        }

        finances.data.transactions.push({
            id,
            date,
            type: 'income',
            label: trimmed,
            amount,
            accountId,
            splits,
            ...(monthlyTransactionId !== null ? { monthlyTransactionId } : {})
        });
    }

    const saved = saveFinances();
    return saved.ok ? { ok: true, id } : saved;
}

// effectuer une dépense
export function addExpense({ date, label, amount, accountId, envelopeId, monthlyTransactionId = null }) {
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
        envelopeId,
        ...(monthlyTransactionId !== null ? { monthlyTransactionId } : {})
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


// créer une transaction mensuelle
export function createMonthlyTransaction({ type, label, amount, day, accountId, envelopeId = null }) {
    const trimmed = String(label).trim();
    if (!VALID_TX_TYPES.has(type)) return { ok: false, error: 'Type invalide.' };
    if (!trimmed) return { ok: false, error: 'Le libellé est obligatoire.' };
    if (!Number.isInteger(amount) || amount <= 0) {
        return { ok: false, error: 'Le montant doit être un entier strictement positif (en centimes).' };
    }
    if (!Number.isInteger(day) || day < 1 || day > 31) {
        return { ok: false, error: 'Le jour doit être compris entre 1 et 31.' };
    }
    if (!finances.data.accounts.some((a) => a.id === accountId)) {
        return { ok: false, error: 'Compte bancaire introuvable.' };
    }
    if (type === 'expense' && !finances.data.envelopes.some((e) => e.id === envelopeId)) {
        return { ok: false, error: 'Enveloppe introuvable.' };
    }
    if (type === 'income' && envelopeId !== null && !finances.data.envelopes.some((e) => e.id === envelopeId)) {
        return { ok: false, error: 'Enveloppe introuvable.' };
    }

    if (!Array.isArray(finances.data.monthlyTransactions)) {
        finances.data.monthlyTransactions = [];
    }

    const id = getNextId(finances.data.monthlyTransactions);
    finances.data.monthlyTransactions.push({
        id,
        type,
        label: trimmed,
        amount,
        day,
        accountId,
        envelopeId: type === 'income' && envelopeId === null ? null : envelopeId,
        lastAppliedMonth: null
    });

    const saved = saveFinances();
    return saved.ok ? { ok: true, id } : saved;
}

// modifier une transaction mensuelle (ne modifie PAS les mois précédents ni lastAppliedMonth)
export function updateMonthlyTransaction(
    id,
    { type, label, amount, day, accountId, envelopeId = null },
    fromYearMonth = null
) {
    const list = finances.data.monthlyTransactions ?? [];
    const mt = list.find((item) => item.id === id);
    if (!mt) return { ok: false, error: 'Transaction mensuelle introuvable.' };

    const trimmed = String(label).trim();
    if (!VALID_TX_TYPES.has(type)) return { ok: false, error: 'Type invalide.' };
    if (!trimmed) return { ok: false, error: 'Le libellé est obligatoire.' };
    if (!Number.isInteger(amount) || amount <= 0) {
        return { ok: false, error: 'Le montant doit être un entier strictement positif (en centimes).' };
    }
    if (!Number.isInteger(day) || day < 1 || day > 31) {
        return { ok: false, error: 'Le jour doit être compris entre 1 et 31.' };
    }
    if (!finances.data.accounts.some((a) => a.id === accountId)) {
        return { ok: false, error: 'Compte bancaire introuvable.' };
    }
    if (type === 'expense' && !finances.data.envelopes.some((e) => e.id === envelopeId)) {
        return { ok: false, error: 'Enveloppe introuvable.' };
    }
    if (type === 'income' && envelopeId !== null && !finances.data.envelopes.some((e) => e.id === envelopeId)) {
        return { ok: false, error: 'Enveloppe introuvable.' };
    }

    // Si aucun mois n'est fourni, on garde le mois actuel en fallback
    const now = new Date();
    const fallbackMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const startMonth = fromYearMonth || fallbackMonth;

    // On pré-calcule les splits une seule fois si c'est un gain en répartition automatique
    let autoSplits = null;
    if (type === 'income' && envelopeId === null) {
        const allocation = {};
        for (const env of finances.data.envelopes) {
            if (!env.archived && Number(env.allocation ?? 0) > 0) {
                allocation[env.id] = Number(env.allocation);
            }
        }
        try {
            autoSplits = splitAmountByPercentages(amount, allocation);
        } catch (err) {
            return { ok: false, error: err.message };
        }
    }

    // 1. Mise à jour du modèle
    mt.type = type;
    mt.label = trimmed;
    mt.amount = amount;
    mt.day = day;
    mt.accountId = accountId;
    mt.envelopeId = type === 'income' && envelopeId === null ? null : envelopeId;

    // 2. Mise à jour de toutes les occurrences >= startMonth
    for (const tx of finances.data.transactions) {
        if (tx.monthlyTransactionId !== id) continue;

        const txMonth = tx.date.slice(0, 7); // "YYYY-MM"
        if (txMonth < startMonth) continue;

        const [y, m] = txMonth.split('-').map(Number);
        const maxDay = new Date(y, m, 0).getDate();
        const targetDay = Math.min(day, maxDay);

        tx.date = `${txMonth}-${String(targetDay).padStart(2, '0')}`;
        tx.type = type;
        tx.label = trimmed;
        tx.amount = amount;
        tx.accountId = accountId;

        if (type === 'expense') {
            tx.envelopeId = envelopeId;
            delete tx.splits;
        } else if (envelopeId !== null) {
            tx.envelopeId = envelopeId;
            delete tx.splits;
        } else {
            tx.splits = autoSplits.map((s) => ({ ...s }));
            delete tx.envelopeId;
        }
    }

    return saveFinances();
}

// supprimer une transaction mensuelle
export function deleteMonthlyTransaction(id) {
    const list = finances.data.monthlyTransactions ?? [];
    const prevLength = list.length;
    finances.data.monthlyTransactions = list.filter((item) => item.id !== id);
    if (finances.data.monthlyTransactions.length === prevLength) {
        return { ok: false, error: 'Transaction mensuelle introuvable.' };
    }
    return saveFinances();
}


/**
 * Retourne le mois suivant au format 'YYYY-MM'
 * @param {string} yearMonth
 */
function nextYearMonth(yearMonth) {
    const [y, m] = yearMonth.split('-').map(Number);
    const d = new Date(y, m, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function applyMonthlyTransactionsIfNeeded() {
    const list = finances.data.monthlyTransactions;
    if (!Array.isArray(list) || list.length === 0) return;

    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const todayDay = now.getDate();

    let changed = false;

    for (const mt of list) {
        let cursor = mt.lastAppliedMonth ? nextYearMonth(mt.lastAppliedMonth) : currentMonth;

        while (cursor <= currentMonth) {
            const [y, m] = cursor.split('-').map(Number);
            const targetDay = Math.min(mt.day, new Date(y, m, 0).getDate());

            // On s'arrête si c'est le mois en cours et que le jour n'est pas encore passé
            if (cursor === currentMonth && todayDay < targetDay) break;

            const date = `${cursor}-${String(targetDay).padStart(2, '0')}`;
            const res =
                mt.type === 'expense'
                    ? addExpense({
                        date,
                        label: mt.label,
                        amount: mt.amount,
                        accountId: mt.accountId,
                        envelopeId: mt.envelopeId,
                        monthlyTransactionId: mt.id
                    })
                    : addIncome({
                        date,
                        label: mt.label,
                        amount: mt.amount,
                        accountId: mt.accountId,
                        envelopeId: mt.envelopeId ?? null,
                        monthlyTransactionId: mt.id
                    });

            if (!res.ok) break;

            mt.lastAppliedMonth = cursor;
            changed = true;
            cursor = nextYearMonth(cursor);
        }
    }

    if (changed) saveFinances();
}

// supprimer une opération (dépense ou gain)
export function deleteTransaction(id) {
    const target = finances.data.transactions.find((tx) => tx.id === id);
    if (!target) return { ok: false, error: 'Opération introuvable.' };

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
export async function exportJson() {
    if (!browser) return;

    const snapshot = $state.snapshot(finances.data);
    const payload = {
        ...snapshot,
        monthlyTransactions: snapshot.monthlyTransactions ?? []
    };
    const jsonString = JSON.stringify(payload, null, 2);
    const fileName = `okanri-${new Date().toISOString().slice(0, 10)}.json`;

    // Sur Android / iOS (app Capacitor)
    if (Capacitor.isNativePlatform()) {
        try {
            const saved = await Filesystem.writeFile({
                path: fileName,
                data: jsonString,
                directory: Directory.Cache,
                encoding: Encoding.UTF8
            });

            await Share.share({
                title: 'Export Okanri',
                text: 'Sauvegarde JSON de mes données Okanri',
                url: saved.uri,
                dialogTitle: 'Exporter les données Okanri'
            });
            return { ok: true };
        } catch (err) {
            return { ok: false, error: "Impossible d'exporter le fichier sur l'appareil." };
        }
    }

    // Sur PC (navigateur web classique)
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    return { ok: true };
}

export function resetFinances() {
    finances.data = structuredClone(defaultData);
    return saveFinances();
}
