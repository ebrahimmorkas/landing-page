const fs = require('fs');
const path = require('path');
const { DEFAULT_THEME, NAVIGATION_MENUS } = require('../../constants/layoutConstants');

// Reads a layout file (Backend/layouts/) and merges it with the template it
// extends, so the result is one complete layout for utils/layoutValidator.js.
//
// File format (every part optional in a file that "extends" a template):
//   {
//     "extends": "layout1",                       -> layouts/templates/layout1.json
//     "theme": { "colors": { ... }, "fonts": { "heading": "...", "body": "..." },
//                "animation": { "entrance": "fadeUp", "hover": "lift", "speed": "normal", "pageTransition": "fade" } },
//     "designs": {                                 -> the layout inside components
//       "cardSide": { "component": "Card", "default": false, "props": { ... }, "tree": { ... } },
//       "heroOld": null                            -> removes the template's design
//     },
//     "shell": { ...tree with one "outlet" node... },
//     "pages": {                                   -> in menu order
//       "home":  { "path": "/", "title": "...", "description": "...", "hideShell": [], "tree": { ... } },
//       "about": null                              -> removes the template's page
//     },
//     "navigation": { "navbar": [ { "label": "...", "href": "...", "newTab": false } ], "sidebar": [], "footer": [] }
//   }
//
// Merge rules (the file wins over its template):
//   theme.colors / .fonts / .animation - per colour / font / animation setting
//   designs                    - per design: null removes it, an object replaces it
//   shell                      - replaced as a whole
//   pages                      - per page: null removes it, an object is merged
//                                field by field (a given "tree" replaces the template's)
//   navigation                 - per menu (a given menu replaces the template's)
// Colours, fonts or animation settings nobody sets come from DEFAULT_THEME.

const TEMPLATES_DIR = path.join(__dirname, '../../layouts/templates');
const MAX_EXTENDS_DEPTH = 3;
const TEMPLATE_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,49}$/;

const readJson = (filePath) => {
    try {
        let text;
        try {
            text = fs.readFileSync(filePath, 'utf8');
        } catch (readError) {
            throw new Error(`Cannot read ${filePath}: ${readError.message}`);
        }
        try {
            return JSON.parse(text.replace(/^﻿/, ''));
        } catch (parseError) {
            throw new Error(`${filePath} is not valid JSON: ${parseError.message}`);
        }
    } catch (error) {
        throw error;
    }
};

const isPlainObject = (value) => {
    try {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    } catch (error) {
        throw error;
    }
};

// Named designs: a design given in the file replaces the template's one of
// that name; null removes it.
const mergeDesigns = (base = {}, override = {}) => {
    try {
        const result = { ...base };
        for (const [name, design] of Object.entries(override)) {
            if (design === null) delete result[name];
            else result[name] = design;
        }
        return result;
    } catch (error) {
        throw error;
    }
};

const mergePages = (base = {}, override = {}) => {
    try {
        const result = { ...base };
        for (const [key, page] of Object.entries(override)) {
            if (page === null) {
                delete result[key];
            } else {
                result[key] = { ...(result[key] || {}), ...page };
            }
        }
        return result;
    } catch (error) {
        throw error;
    }
};

const mergeLayoutFiles = (base, file) => {
    try {
        return {
            template: base.template ?? null,
            theme: {
                colors: { ...(base.theme?.colors || {}), ...(file.theme?.colors || {}) },
                fonts: { ...(base.theme?.fonts || {}), ...(file.theme?.fonts || {}) },
                animation: { ...(base.theme?.animation || {}), ...(file.theme?.animation || {}) }
            },
            designs: mergeDesigns(base.designs, file.designs),
            shell: file.shell !== undefined ? file.shell : base.shell,
            pages: mergePages(base.pages, file.pages),
            navigation: Object.fromEntries(NAVIGATION_MENUS.map((menu) => [
                menu,
                file.navigation?.[menu] !== undefined ? file.navigation[menu] : (base.navigation?.[menu] || [])
            ]))
        };
    } catch (error) {
        throw error;
    }
};

// The file merged with its template chain, still in file format.
const resolveFile = (filePath, seen = []) => {
    try {
        const file = readJson(filePath);
        if (!isPlainObject(file)) throw new Error(`${filePath} must contain a JSON object.`);
        if (file.pages !== undefined && !isPlainObject(file.pages)) {
            throw new Error(`${filePath}: "pages" must be an object keyed by page name.`);
        }
        if (file.designs !== undefined && !isPlainObject(file.designs)) {
            throw new Error(`${filePath}: "designs" must be an object keyed by design name.`);
        }
        if (!file.extends) return { ...mergeLayoutFiles({}, file), template: null };

        if (typeof file.extends !== 'string' || !TEMPLATE_NAME_PATTERN.test(file.extends)) {
            throw new Error(`${filePath}: "extends" must be a template name such as "layout1".`);
        }
        const templatePath = path.join(TEMPLATES_DIR, `${file.extends}.json`);
        if (seen.includes(templatePath)) throw new Error(`Templates extend each other in a loop: ${[...seen, templatePath].join(' -> ')}`);
        if (seen.length >= MAX_EXTENDS_DEPTH) throw new Error(`Templates may extend each other at most ${MAX_EXTENDS_DEPTH} levels deep.`);

        const base = resolveFile(templatePath, [...seen, templatePath]);
        // The template named in the vendor's own file is the one recorded.
        return { ...mergeLayoutFiles(base, file), template: seen.length === 0 ? file.extends : base.template };
    } catch (error) {
        throw error;
    }
};

// The complete layout to validate: pages as an array (with their key), and
// default theme values filled in.
const loadLayoutFile = (filePath) => {
    try {
        const resolved = resolveFile(path.resolve(filePath));
        return {
            template: resolved.template,
            theme: {
                colors: { ...DEFAULT_THEME.colors, ...resolved.theme.colors },
                fonts: { ...DEFAULT_THEME.fonts, ...resolved.theme.fonts },
                animation: { ...DEFAULT_THEME.animation, ...resolved.theme.animation }
            },
            designs: resolved.designs,
            shell: resolved.shell,
            pages: Object.entries(resolved.pages).map(([key, page]) => ({ ...page, key })),
            navigation: resolved.navigation
        };
    } catch (error) {
        throw error;
    }
};

module.exports = {
    loadLayoutFile
};
