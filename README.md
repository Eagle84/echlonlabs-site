# Echlon Labs

Homepage for https://echlonlabs.com/ — static site, served by GitHub Pages.

## Free trial form

`trial-form/` is a Cloudflare Worker at `forms.echlonlabs.com`. It emails the form on the homepage to the inbox behind `hello@echlonlabs.com`; it stores nothing.

- Test: `node --test trial-form/`
- Deploy: `npx wrangler@4 deploy -c trial-form/wrangler.jsonc`
- The secret `TO` is the inbox, a verified destination address in Cloudflare Email Routing. If `hello@` is ever forwarded elsewhere, change it too: `npx wrangler@4 secret put TO -c trial-form/wrangler.jsonc`
