// Calculs principaux : uniquement maths & formats


// Formatteur de monnaie afin d'obtenir un format "classique" d'argent
const euroFormatter = new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR'
})

const signedEuroFormatter = new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
    signDisplay: 'exceptZero'
});

// Les données étant en centimes, on passe en euros
export function formatEuros(cents) {
    return euroFormatter.format(cents / 100);
}

// Valeurs signées
export function formatSignedEuros(cents) {
    return signedEuroFormatter.format(cents / 100);
}

// Format dates
export function formatDate(isoDate) {
    return new Intl.DateTimeFormat('fr-FR').format(new Date(`${isoDate}T00:00:00`));
}

// Récupérer la date
export function getCurrentYearMonth() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${now.getFullYear()}-${month}`;
}

// Euros -> centimes
export function eurosToCents(input) {
    const cleaned = String(input ?? '')
        .trim()
        .replace(/\s+/g, '')
        .replace(',', '.');

    if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) {
        return null;
    }

    const negative = cleaned.startsWith('-');
    const unsigned = negative ? cleaned.slice(1) : cleaned;
    const [euros, decimals = ''] = unsigned.split('.');
    const cents = Number(euros) * 100 + Number(decimals.padEnd(2, '0'));

    if (cents === 0) return 0;
    return negative ? -cents : cents;
}

// Répartitions

/**
 * Retourne les pourcentages pour un mois donné.
 * Si ceux-ci n'existent pas, on renvoie vide
 */
export function getMonthlyAllocations(data, yearMonth){
    const months = Object.keys(data.allocations).sort();
    let effectiveMonth = null;

    for (const month of months){
        if (month <= yearMonth) effectiveMonth = month;
        else break;
    }

    return effectiveMonth ? {... data.allocations[effectiveMonth]} : {};
}

// Séparer les gains par les pourcentages

export function splitAmountByPercentages(amount, allocation) {
    const entries = Object.entries(allocation).filter(([, percent]) => Number(percent) > 0);
    const totalPercent = entries.reduce((sum, [, p]) => sum + Number(p), 0);

    if (entries.length === 0 || Math.abs(totalPercent - 100) > 0.01) {
        throw new Error('La somme des pourcentages des bourses doit être égale à 100 %.');
    }

    const raw = entries.map(([id, percent]) => {
        const pct = Number(percent);
        const exact = Number(((amount * pct) / 100).toFixed(6));
        const floored = Math.floor(exact);
        return {
            envelopeId: Number(id),
            percent: pct,
            amount: floored,
            remainder: exact - floored
        };
    });

    let delta = amount - raw.reduce((sum, item) => sum + item.amount, 0);
    const byRemainder = raw.slice().sort((a, b) =>
        delta >= 0 ? b.remainder - a.remainder : a.remainder - b.remainder
    );

    let idx = 0;
    while (delta !== 0 && byRemainder.length > 0) {
        const target = byRemainder[idx % byRemainder.length];
        if (delta > 0) {
            target.amount += 1;
            delta -= 1;
        } else if (target.amount > 0) {
            target.amount -= 1;
            delta += 1;
        }
        idx += 1;
    }

    return raw.map(({ envelopeId, percent, amount: cents }) => ({
        envelopeId,
        percent,
        amount: cents
    }));
}

// transformer un montant en pourcentage
export function montantToPercent(amount, total, decimals=2) {
    if (!Number.isFinite(amount) || !Number.isFinite(total) || total <= 0) {
        return 0;
    }

    const factor = 10 ** decimals; //ceci permet d'arronger à la décimale près
    return Math.round(((amount / total) * 100) * factor) / factor;
}

// la date est-elle de la bonne période ? (année/ année-mois)
function matchesPeriod(date, period) {
    if (period == null || period === '') return true;
    return date.startsWith(String(period));
}

// Récupérer la balance d'une envelope
export function getEnvelopeBalance(data, envelopeId) {
    const envelope = data.envelopes.find((env) => env.id === envelopeId);
    if (!envelope) return 0;

    let balance = envelope.initialAmount ?? 0;

    for (const trans of data.transactions) {
        if (trans.type === 'expense' && tx.envelopeId === envelopeId) {
            balance -= trans.amount;
        } else if (trans.type === 'income') {
            if (Array.isArray(trans.splits)) {
                for (const split of trans.splits) {
                    if (split.envelopeId === envelopeId) balance += split.amount;
                }
            } else if (trans.envelopeId === envelopeId) {
                balance += trans.amount;
            }
        }
    }

    return balance;
}
// Récupérer les dépenses dune envelope
export function getEnvelopeExpenses(data, envelopeId, period = null) {
    let total = 0;

    for (const trans of data.transactions) {
        if (
            trans.type === 'expense' &&
            trans.envelopeId === envelopeId &&
            matchesPeriod(trans.date, period)
        ) {
            total += trans.amount;
        }
    }

    return total;
}
// Récupérer la balance d'un compte
export function getAccountBalance(data, accountId) {
    const account = data.accounts.find((acc) => acc.id === accountId);
    if (!account) return 0;

    let balance = account.initialAmount ?? 0;

    for (const trans of data.transactions) {
        if (trans.accountId !== accountId) continue;

        if (trans.type === 'income') balance += trans.amount;
        else if (trans.type === 'expense') balance -= trans.amount;
    }

    return balance;
}


// Récupérer la balance totale
export function getTotalBalance(data) {
    return data.accounts.reduce(
        (sum, account) => sum + getAccountBalance(data, account.id),
        0
    );
}
// Récupérer les gains totaux
export function getTotalIncome(data, period = null) {
    let total = 0;

    for (const tx of data.transactions) {
        if (tx.type === 'income' && matchesPeriod(tx.date, period)) {
            total += tx.amount;
        }
    }

    return total;
}

// Récupérer les dépenses totales
export function getTotalExpenses(data, period = null) {
    let total = 0;

    for (const tx of data.transactions) {
        if (tx.type === 'expense' && matchesPeriod(tx.date, period)) {
            total += tx.amount;
        }
    }

    return total;
}

// Récupérer les épargnes
export function getTotalSavings(data, period = null) {
    // Une bourse avec targetAmount défini est considérée comme une épargne
    const savingsIds = new Set(
        data.envelopes.filter((e) => e.targetAmount != null).map((e) => e.id)
    );

    let total = 0;

    for (const tx of data.transactions) {
        if (tx.type !== 'income' || !matchesPeriod(tx.date, period)) continue;

        if (Array.isArray(tx.splits)) {
            for (const split of tx.splits) {
                if (savingsIds.has(split.envelopeId)) total += split.amount;
            }
        } else if (savingsIds.has(tx.envelopeId)) {
            total += tx.amount;
        }
    }

    return total;
}

// récupérer le progrès d'une enveloppe
export function getEnvelopesProgress(data, yearMonth = null){
    const progress = {};

    for (const env of data.envelopes){
        let before = env.initialAmount ?? 0;
        let gains = 0;
        let depenses = 0;

        for (const trans of data.transactions){
            const transactionYearMonth = trans.date.slive(0,7);
            // on ignore les mois d'après
            if (yearMonth && transactionYearMonth > yearMonth) continue;

            if (trans.type === 'expense' && trans.envelopeId === env.id){
                //on ajoute au solde initial "before" si c'est avant sinon on met en depenses
                if (yearMonth && transactionYearMonth < yearMonth) {
                    before -= trans.amount;
                } else {
                    depenses += trans.amount;
                }
            } else if (trans.type === 'income'){
                let gain = 0;
                if (Array.isArray(trans.splits)) {
                    for (const split of trans.splits) {
                        if (split.envelopeId === env.id) gain += split.amount;
                    }
                } else if (trans.envelopeId === env.id) {
                    gain = trans.amount;
                }

                if (gain > 0) {
                    if (yearMonth && transactionYearMonth < yearMonth) {
                        before += gain;
                    } else {
                        gains += gain;
                    }
                }
            }
            const disponible = before + gains - depenses;
            const isSavings = env.targetAmount != null && env.targetAmount > 0;
            // si c'est une épargne on met la progress bar sur le targetAmount
            const total = isSavings
                ? env.targetAmount
                : Math.max(0, before) + gains;
            const pourcentage = Math.min(100, Math.max(0, montantToPercent(disponible, total)));

            progress[env.id] = { disponible, total, pourcentage };
        }
        return progress;
    }
}
