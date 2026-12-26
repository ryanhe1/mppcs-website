# MPPCs storefront

Responsive homepage, shop, product pages, contact form, inquiry cart and password-protected owner dashboard. CAD pricing. Example listings and vector illustrations are not real offers.

## Start locally
1. Install Node.js 20+ from https://nodejs.org/.
2. Extract the ZIP and open a terminal in the `mppcs-site` folder.
3. Run `npm start` (no dependencies or npm install needed).
4. Open http://localhost:3000 and the dashboard at http://localhost:3000/#admin. The server prints a randomly generated password on startup unless ADMIN_PASSWORD is configured. The generated password is stored in `data/admin-password`.

On Windows PowerShell you can set a password before starting:
```powershell
$env:ADMIN_PASSWORD='replace-with-a-long-unique-password'
npm start
```

## Marketplace importer
1. Copy an individual listing's full HTTPS URL, e.g. `https://www.facebook.com/marketplace/item/123456789/` (not a shortened /share/ redirect).
2. Open the owner dashboard, paste the URL and click Import. It validates the link, strips tracking, deduplicates by item ID and creates a draft.
3. Enter title, CAD price and specs, or paste listing text and click Extract likely specs from text. Review all suggested values; upload a photo you own or use an HTTPS image URL.
4. Click Publish to shop. Click Copy shop link to share a product page, e.g. `https://your-domain.ca/#product/fb-123456789` after deployment. Customers can also view the original listing.
5. Mark products Sold out, Draft or delete them when inventory changes. Stock is not synchronized with Facebook.

The importer does not scrape Facebook, download its photos or bypass login. A link-only page can be published with a placeholder and a price inquiry; actual product details must be entered or pasted and verified. Use only listings/photos you have permission to republish.

## Contact and orders
Inquiries are stored privately in `data/store.json` and shown in the owner dashboard. The cart sends a purchase inquiry only; it does not collect payments, reserve inventory, send email notifications or calculate taxes or shipping. Reply manually using the customer's email address. Configure a real payment processor and notification service if needed.

## Deploy
Deploy the Node app to a host supporting a persistent disk, connect your own domain and configure HTTPS. Set `ADMIN_PASSWORD` to a long unique password, `SECURE_COOKIE=1` for HTTPS, and `DATA_DIR` to an absolute persistent disk directory. Set `DEMO_PRODUCTS=0` before the first startup for an empty store, or delete examples via the dashboard. Keep data private and backed up. Use a single server instance (JSON file storage is not intended for horizontally scaled deployment). Before launch, review privacy, shipping, returns, warranty, taxes and checkout policies; add production spam/rate limiting and monitoring. No domain or hosting has been configured.

The standalone HTML preview can run without Node.js; inventory and test inquiries are local to the browser and links are not publicly shareable. Preview admin accepts any password only in file:// mode. The server requires authentication for admin APIs.

## Brand update
The header/footer use the supplied MP Custom PCs & Builds logo, with light/dark variants. Homepage hero and custom-build banner use supplied real build photos with transparent case cutouts. Example and published product listings are unchanged. Assets are in `public/assets/`.
