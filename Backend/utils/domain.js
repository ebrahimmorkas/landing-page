// One canonical form for a domain, used both when a vendor's domains are
// saved and when a request's hostname is looked up, so the two always match:
//   "https://WWW.Acme.com:443/path" -> "acme.com"
// "www." is dropped, so acme.com and www.acme.com belong to the same vendor.
const normalizeDomain = (value) => {
    try {
        if (typeof value !== 'string') return null;

        let domain = value.trim().toLowerCase();
        domain = domain.replace(/^[a-z][a-z0-9+.-]*:\/\//, ''); // scheme
        domain = domain.split(/[/?#]/)[0]; // path, query, hash
        domain = domain.replace(/:\d+$/, ''); // port
        domain = domain.replace(/\.$/, ''); // trailing dot (FQDN form)
        domain = domain.replace(/^www\./, '');

        return domain || null;
    } catch (error) {
        throw error;
    }
};

// Normalizes a list and drops empties/duplicates.
const normalizeDomains = (values = []) => {
    try {
        return [...new Set(values.map(normalizeDomain).filter(Boolean))];
    } catch (error) {
        throw error;
    }
};

module.exports = {
    normalizeDomain,
    normalizeDomains
};
