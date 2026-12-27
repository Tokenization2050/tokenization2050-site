/* Tokenization 2050 — localized pages (it, de, es, fr, hi, zh, ja)
   Called from build.js. English stays at "/", other languages at "/xx/".
   Pages: home, "What is tokenization", every article that has a translation. */
const fs = require('fs');
const path = require('path');

module.exports = function buildI18n(ctx) {
  const { CONTENT_DIR, OUTPUT_DIR, config, langs, articles, social, whatsapp, contactEmail, buildDate, nunjucks, writeOutput, readJSON, marked, sitemapUrls } = ctx;
  const ui = readJSON(path.join(CONTENT_DIR, 'i18n', 'ui.json'));
  const what = readJSON(path.join(CONTENT_DIR, 'i18n', 'what.json'));
  const secAll = readJSON(path.join(CONTENT_DIR, 'i18n', 'sections.json'));
  const site = config.site.url;
  const others = langs.filter((l) => l.code !== 'en');
  console.log('  → Building localized pages (' + others.map((l) => l.code).join(', ') + ')...');

  const fmt = (iso, l, monthOnly) => new Intl.DateTimeFormat(l.locale.replace('_', '-'), monthOnly ? { timeZone: 'UTC', year: 'numeric', month: 'long' } : { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso));

  // Articles that have this language
  const hasTr = (a, code) => a.translations && a.translations[code];
  const altFor = (code, suffixFn) => {}; // (placeholder to keep structure simple)

  for (const l of others) {
    const t = ui[l.code];
    const items = articles.filter((a) => hasTr(a, l.code)).map((a) => {
      const tr = a.translations[l.code];
      return {
        id: a.id, section: a.section, image: a.image, imageAlt: a.imageAlt, sources: a.sources || [],
        title: tr.title, summary: tr.summary, bodyHtml: marked(tr.body, { gfm: true }),
        date: fmt(a.publishedAt, l, a.monthOnly), publishedAt: a.publishedAt,
        url: l.path + a.section + '/' + a.id + '/',
      };
    });
    const base = {
      config, social, whatsapp, contactEmail, langs, t, lang: l, buildDate,
      siteUrl: site, sec: secAll[l.code].sections, s: secAll[l.code].ui,
      headerDate: fmt(new Date().toISOString(), l), headlines: items.slice(0, 5),
    };
    const altAllFn = (suffix) => Object.fromEntries(langs.map((x) => [x.code, x.path + suffix]));

    // Home (same structure as the English home: max 3 articles per section)
    const bySection = {};
    for (const it of items) { const g = (bySection[it.section] = bySection[it.section] || []); if (g.length < 3) g.push(it); }
    writeOutput(path.join(OUTPUT_DIR, l.code, 'index.html'), nunjucks.render('i18n-home.njk', {
      ...base, pageTitle: t.hero, canonicalPath: l.path, altUrls: altAllFn(''),
      lead: items[0], latest: items.slice(0, 8), bySection,
    }));
    sitemapUrls.push({ loc: site + l.path, priority: '0.9', changefreq: 'daily' });

    // What is tokenization
    const w = what[l.code];
    writeOutput(path.join(OUTPUT_DIR, l.code, 'what-is-tokenization', 'index.html'), nunjucks.render('i18n-what.njk', {
      ...base, currentSection: 'what', pageTitle: w.title, description: w.description, bodyHtml: marked(w.body, { gfm: true }),
      canonicalPath: l.path + 'what-is-tokenization/', altUrls: altAllFn('what-is-tokenization/'),
    }));
    sitemapUrls.push({ loc: site + l.path + 'what-is-tokenization/', priority: '0.8', changefreq: 'monthly' });

    // Section pages (Data and Glossary stay in English)
    for (const sc of config.sections) {
      if (sc.slug === 'data' || sc.slug === 'glossary') continue;
      const d = base.sec[sc.slug];
      writeOutput(path.join(OUTPUT_DIR, l.code, sc.slug, 'index.html'), nunjucks.render('i18n-section.njk', {
        ...base, pageTitle: d.name, description: d.description, currentSection: sc.slug,
        list: items.filter((x) => x.section === sc.slug),
        canonicalPath: l.path + sc.slug + '/', altUrls: altAllFn(sc.slug + '/'),
      }));
      sitemapUrls.push({ loc: site + l.path + sc.slug + '/', priority: '0.6', changefreq: 'daily' });
    }

    // Articles
    for (const it of items) {
      const a = articles.find((x) => x.id === it.id);
      const alt = Object.fromEntries(langs.filter((x) => x.code === 'en' || hasTr(a, x.code)).map((x) => [x.code, x.code === 'en' ? '/' + a.section + '/' + a.id + '/' : x.path + a.section + '/' + a.id + '/']));
      writeOutput(path.join(OUTPUT_DIR, l.code, it.section, it.id, 'index.html'), nunjucks.render('i18n-article.njk', {
        ...base, pageTitle: it.title, description: it.summary, currentSection: it.section, article: it, byline: config.site.byline,
        canonicalPath: it.url, altUrls: alt, image: it.image,
      }));
      sitemapUrls.push({ loc: site + it.url, priority: '0.7', changefreq: 'monthly', lastmod: a.publishedAt });
    }
  }
  // Same hreflang for the English "what is" page is handled in build.js
  console.log('  ✓ localized pages written');
};
