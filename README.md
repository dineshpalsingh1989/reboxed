<p align="center">
  <img src="docs/hero.svg" alt="Reboxed: a cheerful cardboard box on a conveyor, with returned items popping out of it" width="100%">
</p>

<h1 align="center">Reboxed</h1>

<p align="center">
  <b>A returns and inspection desk for online stores.</b><br>
  Scan parcels off the dock, open them on the bench, sort every item into a tote, and settle the refund.
</p>

<p align="center">
  <a href="https://dineshpalsingh1989.github.io/reboxed/"><b>▶ Live demo</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#make-it-yours">Make it yours</a>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="Demo: a parcel is scanned on the conveyor, opened on the bench with its flaps folding out, an item is sorted into the restock tote, and a refund receipt prints" width="100%">
</p>

> **Front end only.** All shops, customers and products are made up. Nothing connects to a carrier, a payment provider or email. Data lives in your browser.

## What's inside

| View | What you do there |
| --- | --- |
| **Inbound** | Parcels ride the dock conveyor. **Scan next** slides one under the scanner, reads its return number and sends it to the bench. A parcel without a number gets matched to its sender by hand. |
| **Bench** | Press <kbd>Enter</kbd> to open the parcel: the tape is cut, the flaps fold out in 3D, the items are laid out as cards. Answer three checks per item, attach a photo, and the rules suggest a tote. |
| **Shelves** | Held items get a second look, grouped by product. Defects pile onto a return-to-maker pallet per maker. Items missing from a parcel are marked found or lost. |
| **Refunds** | The policy breakdown for each case, then a refund, store credit (+10%) or exchange. Manual adjustments need a reason. A receipt prints and a customer message is ready to copy. |

Also: undo for every action (<kbd>Ctrl</kbd>+<kbd>Z</kbd>), keys <kbd>1</kbd>–<kbd>4</kbd> to switch views, JSON export and import, reduced-motion support, and keyboard-reachable controls throughout.

<table>
  <tr>
    <td><img src="docs/screens/inbound.png" alt="Inbound view with the conveyor and scanner"></td>
    <td><img src="docs/screens/bench.png" alt="Bench view with the opened box, item cards and tote bins"></td>
  </tr>
  <tr>
    <td><img src="docs/screens/shelves.png" alt="Shelves view with held items, pallets and missing items"></td>
    <td><img src="docs/screens/refunds.png" alt="Refunds view with the policy breakdown and printed receipt"></td>
  </tr>
</table>

## Quick start

Needs Node.js 20.9 or later.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # refund policy tests
npm run build    # static site in out/
```

## How it works

### A parcel's journey

```mermaid
flowchart LR
    A([Parcel arrives<br>on the dock]) --> B{Has a return<br>number?}
    B -- yes --> D[Scanner reads it]
    B -- no --> C[Match to sender<br>by hand] --> D
    D --> E[Bench:<br>open the box]
    E --> F{Each item}
    F -- in the box --> G[Three checks<br>+ photo + note]
    F -- not in the box --> M[Missing list] -- found --> H
    M -- lost --> R
    G --> T[Choose a tote]
    T -- Restock / Refurbish / Dispose --> R[Refunds]
    T -- Hold --> H[Shelves:<br>second look] --> T
    T -- To maker --> P[Maker pallet] --> R
    R --> S([Refund, store credit<br>or exchange + receipt])
```

### How the rules suggest a tote

```mermaid
flowchart TD
    Q{All three checks<br>answered?} -- no --> N[No suggestion yet]
    Q -- yes --> D{Damaged?}
    D -- yes --> HOLD[Hold<br>for a second look]
    D -- no --> X{Reason is<br>'defective'?}
    X -- yes --> MAKER[To maker]
    X -- no --> W{Tags or packaging<br>missing?}
    W -- yes --> REF[Refurbish]
    W -- no --> RES[Restock]
```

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

```mermaid
flowchart LR
    subgraph lib
      model[model.ts<br>types + demo data]
      settle[settle.ts<br>policy + tote rules]
      store[store.tsx<br>state, undo, localStorage]
      msg[messages.ts<br>customer text]
    end
    subgraph components
      app[App.tsx<br>shell, keys, import/export]
      box[Box.tsx<br>3D cardboard box]
      views[views/<br>Inbound · Bench · Shelves · Refunds]
    end
    app --> views --> box
    views --> store --> model
    views --> settle --> model
    views --> msg
```

Every change goes through `commit(text, fn)` in `lib/store.tsx`: it copies the state, applies the change, pushes the old state onto the undo stack and writes the action to the log. That one function gives you undo, the toast messages and persistence.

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

To plug in a real backend, replace the `localStorage` read and write in `lib/store.tsx` with calls to your API. The views only talk to `useStore()`.

## Built with

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · framer-motion · lucide-react. Fonts: Manrope and Barlow Condensed.

## Deploying

Every push to `main` builds the static site and publishes it to GitHub Pages (`.github/workflows/pages.yml`). To host elsewhere, run `npm run build` and upload the `out/` folder; set `PAGES_BASE` if the site lives under a sub-path.
