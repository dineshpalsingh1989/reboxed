<p align="center">
  <img src="docs/hero.svg" alt="Reboxed: a cheerful cardboard box on a conveyor, with returned items popping out of it" width="100%">
</p>

<h1 align="center">Reboxed</h1>

<p align="center">
  <b>A returns and packing desk for online stores.</b><br>
  Pack and photograph what goes out. When it comes back, scan it, open it, sort every item into a tote, and settle the refund.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-0f766e"></a>
  <a href="https://github.com/dineshpalsingh1989/reboxed/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/dineshpalsingh1989/reboxed?color=0f766e"></a>
  <a href="https://github.com/dineshpalsingh1989/reboxed/actions/workflows/pages.yml"><img alt="Deploy status" src="https://github.com/dineshpalsingh1989/reboxed/actions/workflows/pages.yml/badge.svg"></a>
</p>

<p align="center">
  <a href="https://dineshpalsingh1989.github.io/reboxed/"><b>▶ Live demo</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#use-it-for-real-shared-desk">Use it for real</a> ·
  <a href="#make-it-yours">Make it yours</a>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="Demo: a parcel is scanned on the conveyor, opened on the bench with its flaps folding out, an item is sorted into the restock tote, and a refund receipt prints" width="100%">
</p>

> **Two modes.** Out of the box it runs on made-up demo data saved in your browser. Connect a free [Supabase](https://supabase.com) project and it becomes a shared desk: staff sign in, everyone sees the same returns live, and photos are stored privately. Nothing connects to a carrier, a payment provider or email.

## What's inside

| View | What you do there |
| --- | --- |
| **Inbound** | Parcels ride the dock conveyor. **Scan next** slides one under the scanner and sends it to the bench. **Scan a label** uses the phone or laptop camera on a real return label (or the original shipping label) and logs the arrival. A parcel without a number gets matched to its sender by hand. |
| **Bench** | Press <kbd>Enter</kbd> to open the parcel: the tape is cut, the flaps fold out in 3D, the items are laid out as cards. Answer three checks per item, attach a photo, and the rules suggest a tote. |
| **Shelves** | Held items get a second look, grouped by product. Defects pile onto a return-to-maker pallet per maker. Items missing from a parcel are marked found or lost. |
| **Refunds** | The policy breakdown for each case, then a refund, store credit (+10%) or exchange. Manual adjustments need a reason. A receipt prints and a customer message is ready to copy. An exchange queues the replacement at Packing. |
| **Packing** | Scan each item of an outgoing order into the box (the wrong item is refused), photograph the contents, seal it. The box closes, gets a tracking number and a real, printable barcode label. |
| **Dashboard** | Open returns, value on hold, money paid back, returns per day, why customers return, the most-returned products, and where inspected items went. Every chart has a table view. |

**The packing record is the point.** When a parcel comes back, the bench shows *what we sent* next to *what came back*. If the customer says an item was never in the box, you can see it was scanned in and sealed, with the photo.

Also: undo for every action (<kbd>Ctrl</kbd>+<kbd>Z</kbd>), keys <kbd>1</kbd>–<kbd>6</kbd> to switch views, a phone layout with a bottom tab bar, a **Data** panel to add returns, orders and products, JSON export and import, reduced-motion support, and keyboard-reachable controls throughout.

<table>
  <tr>
    <td><img src="docs/screens/inbound.png" alt="Inbound view with the conveyor and scanner"></td>
    <td><img src="docs/screens/bench.png" alt="Bench view with the opened box, item cards and tote bins"></td>
  </tr>
  <tr>
    <td><img src="docs/screens/shelves.png" alt="Shelves view with held items, pallets and missing items"></td>
    <td><img src="docs/screens/refunds.png" alt="Refunds view with the policy breakdown and printed receipt"></td>
  </tr>
  <tr>
    <td><img src="docs/screens/packing.png" alt="Packing view: items scanned into an open box, with the order checklist"></td>
    <td><img src="docs/screens/dashboard.png" alt="Dashboard with stat tiles and four charts"></td>
  </tr>
</table>

<p align="center"><img src="docs/screens/phone-inbound.png" alt="Inbound view on a phone, with the bottom tab bar" width="280"></p>

## Quick start

Needs Node.js 20.9 or later.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # policy, packing and data-upgrade tests
npm run build    # static site in out/
```

## Install it as an app

Reboxed installs like a normal app on a phone, tablet or computer. It opens in its own window and keeps working offline.

- **Chrome or Edge (Windows, Mac, Android):** click **Install app** in the header, or the install icon in the address bar.
- **iPhone or iPad (Safari):** tap Share, then **Add to Home Screen**.

Offline, the desk still loads and saves to the device. In shared mode, changes sync once you're back online.

## How it works

### A parcel's journey

<p align="center"><img src="docs/diagrams/journey.png" alt="Flowchart: an order is packed and sealed; when it comes back it is scanned, opened on the bench against the packing record, sorted into totes, and settled; an exchange queues a replacement at Packing" width="520"></p>

### How the rules suggest a tote

<p align="center"><img src="docs/diagrams/tote-rules.png" alt="Decision tree: unanswered checks give no suggestion; damage means Hold; defective means To maker; missing tags or packaging means Refurbish; otherwise Restock" width="420"></p>

### What the example policy pays

| Item condition | Paid back |
| --- | --- |
| Defective, or we sent the wrong item | 100% |
| Lost in transit on our label | 100% |
| As new | 100% |
| Tags or packaging missing | 85% |
| Damaged by the customer | 50% |
| Return fee when the customer changed their mind | −£4.95 per case |
| Store credit bonus | +10% |

### Code map

<p align="center"><img src="docs/diagrams/code-map.png" alt="Code map: App and views in components; store, settle, model and supabase in lib; the store saves to Supabase when signed in, or to browser storage in demo mode"></p>

Every change goes through `commit(text, fn)` in `lib/store.tsx`: it copies the state, applies the change, pushes the old state onto the undo stack and writes the action to the log. In shared mode the same change is sent to the server with the version it was based on. If a teammate saved first, the server refuses, the app loads their version and **replays your change on top**, so two people working at once never overwrite each other.

<sub>Diagram sources are in <code>docs/diagrams/*.mmd</code> (Mermaid).</sub>

## Use it for real (shared desk)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, paste and run [`supabase/schema.sql`](supabase/schema.sql). It creates the `desks` table, the version-checked `save_desk` function, live updates, and a private `photos` bucket.
3. In **Authentication → Sign In / Providers**, turn off *Allow new users to sign up*. Then in **Authentication → Users**, **invite** each staff member by email. Only invited people can sign in.
4. In **Authentication → URL Configuration**, add your site address (for example `http://localhost:3000` and `https://<you>.github.io/reboxed/`) to the redirect URLs.
5. Copy `.env.example` to `.env.local` and fill in the project URL and the *anon public* key from **Project Settings → API**. Run `npm run dev`.
6. To publish the shared desk on GitHub Pages, add repository **variables** `SUPABASE_URL` and `SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions → Variables) and push.

Staff sign in with an emailed link. A new desk starts empty: add products, returns and orders from the **Data** panel, or load the demo data to try it out. The anon key is safe in the browser; access is controlled by the sign-in and the database policies.

**Camera scanning** works in any modern browser over `https://` or `localhost`. Chrome on Android and macOS use the built-in barcode reader; other browsers fall back to a WebAssembly reader. Codes: Code 128, QR, EAN-13, UPC-A, Code 39.

## Make it yours

| To change | Edit |
| --- | --- |
| Demo shops, customers, products | `lib/model.ts` → `seed()` |
| Refund percentages, fees, credit bonus | `lib/settle.ts` → `POLICY` |
| Which tote the rules suggest | `lib/settle.ts` → `suggestTote()` |
| Customer message wording | `lib/messages.ts` |
| Tote colours | `components/views/Bench.tsx` → `TOTE_PAINT` |
| Colours and fonts | `app/globals.css` (`@theme`) and `app/layout.tsx` |
| Currency | `lib/settle.ts` → `money()` |

To use a different backend, implement the `Remote` interface in `lib/supabase.ts` (load, save with a version check, subscribe, upload a photo). The views only talk to `useStore()`.

## Built with

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · framer-motion · Supabase · JsBarcode · barcode-detector · lucide-react. Fonts: Manrope and Barlow Condensed.

## Deploying

Every push to `main` builds the static site and publishes it to GitHub Pages (`.github/workflows/pages.yml`). To host elsewhere, run `npm run build` and upload the `out/` folder; set `PAGES_BASE` if the site lives under a sub-path.

## License

[MIT](LICENSE) © 2026 Dineshpal Singh. Use it, change it, ship it in your own projects, commercial or not; keep the copyright notice.
