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

// Répartitions

// Séparer les gains en pourcentages

// Récupérer la balance d'une envelope

// Récupérer les dépenses dune envelope

// Récupérer la balance d'un compte

// Récupérer la balance totale

// Récupérer les gains totaux

// Récupérer les dépenses totales

// Récupérer les épargnes

